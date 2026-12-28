import { dbToGain } from "@/engine/analysis/level";
import type { ParameterDescriptor, ParameterValue } from "@/engine/device";
import {
  arrangementFrame,
  PAGE_FRAMES,
  type PlaybackState,
  type PlayedClip,
  pagesAhead,
  panGains,
  partsAt,
  playbackRuns,
  playedClip,
  routedCompensation,
  STOPPED,
  toFrames,
} from "@/engine/playback";
import type { Automation } from "@/models/automation";
import { numberAt, valueOfNumber } from "@/models/automation/line";
import { type MovedParameter, movedIn } from "@/models/automation/played";
import { ofDevice, withValues } from "@/models/chain/parameters";
import {
  DRUM_RACK_DEVICE,
  INSTRUMENT_RACK_DEVICE,
  type Rack,
  type TrackDevice,
} from "@/models/chain/rack";
import type { Meter } from "@/models/meter";
import type { ModelChange } from "@/models/model";
import type { Parameter } from "@/models/parameter";
import {
  audioClipsOf,
  clicksInRun,
  countInClicks,
  endOfNote,
  type HeardNote,
  heardOnce,
  mixAt,
  notesHeldAt,
  notesInRun,
  notesOfTrack,
  type Run,
  startOf,
  type TimeMap,
  timeMapOf,
} from "@/models/player/playback";
import type { NoteEvent } from "@/models/recording";
import type { Sequence } from "@/models/sequence";
import type { Levels } from "@/models/signal/levels";
import { type AudioSource, playsNotes, type Sources } from "@/models/sources";
import { notesIn } from "@/models/sources/played";
import {
  MAIN_TRACK,
  playedLane,
  type Track,
  type Tracks,
} from "@/models/tracks";
import type { Transport } from "@/models/transport";
import { drumSynthDevice } from "@/registry/bases/devices/drum-synth/device";
import {
  type ClipPlayer,
  createClipPlayer,
  forgetRecording,
  loadClipPlayer,
  type RecordingSource,
  type StreamedSource,
  streamedRecording,
  wantPages,
} from "@/registry/lib/arrangement/clip-player";
import { createInstrumentRackEngine } from "@/registry/lib/devices/instrument-rack";
import {
  createKeysPlayer,
  DEFAULT_KEYS_INSTRUMENT,
  type KeysInstrumentId,
  type KeysPlayer,
} from "@/registry/lib/devices/keys-instrument";
import {
  createMasterBus,
  type MasterBus,
} from "@/registry/lib/devices/master-bus";
import {
  type AnyDeviceState,
  createRackEngine,
  deviceLatency,
  type FindDevice,
} from "@/registry/lib/devices/rack";
import {
  createVoicePool,
  type NotePlayer,
} from "@/registry/lib/devices/voice-pool";
import {
  createDrumRackEngine,
  type PadRecording,
} from "@/registry/lib/drums/drum-rack";
import { triggerClick } from "@/registry/lib/drums/drum-synthesis";
import { sectionsOf } from "@/registry/primitives/timeline/meter";

/** How far ahead a play starts, so every player has heard of it before its first frame, in seconds. */
const LEAD = 0.02;
/** The most the first play waits for the page's audio, in seconds: what is ready plays then. */
const PATIENCE = 1;
/**
 * How far ahead the notes are scheduled, and how often the scheduler wakes, in
 * seconds and milliseconds. The page wakes it, so a task that keeps the page
 * busy longer than `AHEAD` less a tick makes the notes after it late: 200 ms
 * rides out what a page does on a slow machine (tasks of 80 to 190 ms at a
 * quarter of the speed), and a note put just ahead of the playhead is heard
 * from the next time round.
 */
const AHEAD = 0.2;
const TICK = 25;
/** How far ahead the pages of streamed recordings are loaded, and how often that is asked, in seconds. */
const STREAM_AHEAD = 4;
const STREAM_EVERY = 0.25;
/** How many of a render's steps go by between two waits for its pages: a second of 25 ms steps. */
const PAGED_EVERY = 40;
/**
 * How the player keeps time with its audio: how far ahead of the audio's
 * time a play starts, and what wakes its scheduler while it plays. The page's
 * clock starts a play 20 ms ahead, so every player has heard of it before its
 * first frame, and wakes it every 25 ms; a render drives it by the audio's
 * own time, from the first frame (`renderArrangement`).
 */
export interface PlayerClock {
  /** In seconds. */
  lead: number;
  /** Wakes `tick` while it plays, until the function it returns runs. */
  wake: (tick: () => void) => () => void;
}

const PAGE_CLOCK: PlayerClock = {
  lead: LEAD,
  wake: (tick) => {
    const timer = setInterval(tick, TICK);
    return () => clearInterval(timer);
  },
};

/** Whether a context plays as it goes, to the speakers, and not as fast as it can, as a render does. */
const realtime = (ctx: BaseAudioContext): ctx is AudioContext =>
  "baseLatency" in ctx;

/** How late the speakers play what a context makes, in seconds: none for a render. */
const latencyOf = (ctx: BaseAudioContext) =>
  realtime(ctx) ? ctx.outputLatency || ctx.baseLatency || 0 : 0;

/** Starts a context's audio in the gesture that plays, when it waits for one: a render is started by its own. */
const wake = (ctx: BaseAudioContext | undefined) => {
  if (ctx && realtime(ctx)) {
    ctx.resume().catch(() => undefined);
  }
};

/** What the player follows of the transport: its switches (the metronome, the count-in, the punch, the automation arm) leave what plays as it is. */
const FOLLOWED = ["bpm", "counting", "loop", "playing"] as const;
/** How fast a level follows the mix: a time constant, in seconds. */
const GLIDE = 0.015;
/** How long the room rings, in seconds, and how much of a track it gets when it is on. */
const ROOM_SECONDS = 1.6;
const ROOM_SEND = 0.45;
/**
 * Whether the player can be heard: `none` before the first play or key makes
 * its audio, `starting` until the page's audio runs with all that plays in it
 * (`PATIENCE` at most), `ready` from then on, and `disposed` for good.
 */
type PlayerReadiness = "none" | "starting" | "ready" | "disposed";

/**
 * What the player does as the transport goes. A play or a count-in that
 * begins while its audio starts waits for it. A count-in leads to a play
 * `due` on the context's clock, `foretold` to its players, who start it by
 * themselves there, unless it is too close to be told ahead.
 */
type PlayerPhase =
  | { kind: "stopped" }
  | { kind: "waiting" }
  | { due: number; foretold: boolean; kind: "counting" }
  | { kind: "playing" };

/** A track's way to the output: what plays into it, its low-pass, gain and pan, and its send to the room. */
interface Strip {
  /** The values its devices' automation gave them last, by parameter: what they play in place of their own. */
  automated: ReadonlyMap<string, ParameterValue>;
  /** Its pan, a gain for each channel, into `pan`, where the strip comes out. */
  balance: readonly [left: GainNode, right: GainNode];
  /** Its sound after its devices, before its fader, pan and switch: what a pre-fader send takes. */
  beforeFader: AudioNode;
  /** Its chain as it was made: the devices that play, in order. A change makes the strip again. */
  chain: string;
  cutoff?: BiquadFilterNode;
  /** Its devices' engines, by their id on the track, each with the device it was given last. */
  engines: Map<string, PlacedDevice>;
  gain: GainNode;
  input: GainNode;
  /** A MIDI track's instrument. */
  keys?: KeysPlayer;
  kind: Track["kind"];
  /** What it waits on its way to where it plays into, so it meets the slower paths there (MIX-012). */
  out: DelayNode;
  /** Whether its notes play through an instrument of its own chain, and not the keys' instrument. */
  ownInstrument: boolean;
  pan: ChannelMergerNode;
  /** The clips its player was given last: what the pages of streamed recordings are loaded for. */
  played?: readonly PlayedClip[];
  player?: ClipPlayer;
  room?: GainNode;
  /** What it sends to each return track, by its id, after its fader or before it (`from`), each after a wait of its own. */
  sends: Map<string, { from?: AudioNode; gain: GainNode; wait: DelayNode }>;
}

/** A device placed on a strip: what it was made with last, how it hears a change, and how it is let go. */
interface PlacedDevice {
  device: TrackDevice;
  dispose: () => void;
  /** Resolves once its engines are in the graph. */
  ready: () => Promise<unknown>;
  /** Hears again what it plays from outside its device, a drum rack's recordings, once the sounds change. */
  refresh?: () => void;
  /** Where the key it listens to goes in, on a device that takes a sidechain. */
  sidechain?: AudioNode;
  update: (device: TrackDevice) => void;
}

/** A note begun and not told its end yet: the note, its id and player, and its end, in beats and on the context's clock. */
interface BegunNote {
  at: number;
  end: number;
  id: string;
  keys: KeysPlayer;
  note: HeardNote;
}

/** A note left out, as nobody hears its track: the note, its track, where it begins and its end, as a note begun has them. */
interface LeftNote extends Pick<BegunNote, "at" | "end" | "note"> {
  from: number;
  track: string;
}

/** Clicks told, each with when it comes on the context's clock. */
type Clicks = Map<AudioScheduledSourceNode, number>;

/** The instruments that are struck: a drum rings by itself, so one struck before a play starts is not struck again. */
const STRUCK: ReadonlySet<string> = new Set([
  DRUM_RACK_DEVICE,
  drumSynthDevice.id,
]);

/** No automation of a device. */
const NOTHING: ReadonlyMap<string, ParameterValue> = new Map();

/** Whether two sets of automated values say the same. */
const sameValues = (
  a: ReadonlyMap<string, ParameterValue>,
  b: ReadonlyMap<string, ParameterValue>
) => a.size === b.size && [...a].every(([id, value]) => b.get(id) === value);

/** A track's parameters as its strip plays them: its own, and the ones of its devices a line or a hand moves, each with its lane and its points. */
interface PlayedParameters {
  devices: readonly MovedParameter[];
  own: readonly ParameterDescriptor[];
}

/** A rack with nothing in it, for a rack device that holds none. */
const EMPTY_RACK: Rack = { chains: [], macros: [] };

/** How many notes a track's instrument plays at once: a voice each. */
const VOICES = 8;

/** A note player of the library's as the keys play it: note off and note on take their time last. */
const asKeys = (player: NotePlayer): KeysPlayer => ({
  dispose: () => player.dispose(),
  noteOff: (id, at) => player.noteOff(at, id),
  noteOn: (note, id, at) => player.noteOn(note, at, id),
  ready: () => player.ready(),
  release: (at, kept) => player.release(at, kept),
  update: () => undefined,
});

/**
 * An effect of a track's chain, its sound from `input` on: a rack of the
 * chain's own, its chains in parallel, or an effect `find` finds. None for
 * a device it does not find or that takes no sound in.
 */
function placeEffect(
  audio: BaseAudioContext,
  device: TrackDevice,
  find: FindDevice
): (PlacedDevice & { input: AudioNode; output: AudioNode }) | undefined {
  if (device.rack) {
    const rack = createRackEngine(audio, find);
    rack.update(device.rack);
    return {
      device,
      dispose: () => {
        rack.output.disconnect();
        rack.dispose();
      },
      input: rack.input,
      output: rack.output,
      ready: () => rack.ready(),
      update: (next) => rack.update(next.rack ?? EMPTY_RACK),
    };
  }
  const found = find(device.device);
  if (!found) {
    return;
  }
  const engine = found.create(
    audio,
    found.device.sanitize(device.state) as AnyDeviceState
  );
  if (!engine.input) {
    engine.dispose();
    return;
  }
  return {
    device,
    dispose: () => {
      engine.output.disconnect();
      engine.dispose();
    },
    input: engine.input,
    output: engine.output,
    ready: () => engine.ready ?? Promise.resolve(true),
    sidechain: engine.sidechain,
    update: (next) =>
      engine.update(found.device.sanitize(next.state) as AnyDeviceState),
  };
}

/**
 * A MIDI track's instrument, from the head of its chain, its sound into
 * `input`: a drum rack, its pads each a note; an instrument rack, its chains
 * in layers by their zones; or an instrument `find` finds, a voice per
 * note. None for a device it does not find as an instrument.
 */
function placeInstrument(
  audio: BaseAudioContext,
  device: TrackDevice,
  input: AudioNode,
  recordingOf: (id: string) => PadRecording | undefined,
  find: FindDevice
): { keys: KeysPlayer; placed: PlacedDevice } | undefined {
  if (device.device === DRUM_RACK_DEVICE) {
    const drums = createDrumRackEngine(audio, find);
    drums.output.connect(input);
    // The recordings its pads play, by the sound each names (DEV-013).
    const recordingsOf = (pads: Rack) =>
      new Map(
        pads.chains.flatMap((chain) => {
          const sound = chain.pad?.sound;
          const found =
            sound?.kind === "sample" ? recordingOf(sound.recording) : undefined;
          return sound?.kind === "sample" && found
            ? [[sound.recording, found] as const]
            : [];
        })
      );
    let rack = device.rack ?? EMPTY_RACK;
    let heard = recordingsOf(rack);
    drums.update(rack, undefined, heard);
    return {
      keys: asKeys(drums),
      placed: {
        device,
        dispose: () => drums.output.disconnect(),
        ready: () => drums.ready(),
        refresh: () => {
          const now = recordingsOf(rack);
          if (
            now.size !== heard.size ||
            [...now].some(([id, found]) => heard.get(id) !== found)
          ) {
            heard = now;
            drums.update(rack, undefined, heard);
          }
        },
        update: (next) => {
          rack = next.rack ?? EMPTY_RACK;
          heard = recordingsOf(rack);
          drums.update(rack, undefined, heard);
        },
      },
    };
  }
  if (device.device === INSTRUMENT_RACK_DEVICE) {
    const layers = createInstrumentRackEngine(audio, find, VOICES);
    layers.output.connect(input);
    layers.update(device.rack ?? EMPTY_RACK);
    return {
      keys: asKeys(layers),
      placed: {
        device,
        dispose: () => layers.output.disconnect(),
        ready: () => layers.ready(),
        update: (next) => layers.update(next.rack ?? EMPTY_RACK),
      },
    };
  }
  const entry = find(device.device);
  if (entry?.device.kind !== "instrument") {
    return;
  }
  const values = (state: TrackDevice["state"]) =>
    entry.device.sanitize(state) as AnyDeviceState;
  const pool = createVoicePool(
    audio,
    entry,
    values(device.state),
    undefined,
    VOICES,
    input
  );
  return {
    keys: asKeys(pool),
    placed: {
      device,
      dispose: () => undefined,
      ready: () => pool.ready(),
      update: (next) => pool.update(values(next.state)),
    },
  };
}

/** The value each of a strip's params was last sent to: the scheduler sends the levels every 25 ms, and most stand still. */
const aimed = new WeakMap<AudioParam, number>();

/** How a strip's levels move at `now`: at once the `first` time, so nothing leaks before it glides there, else gliding, and not sent again while they stay where they were sent. */
const glider =
  (now: number, first: boolean) => (param: AudioParam, value: number) => {
    if (first) {
      param.setValueAtTime(value, now);
    } else if (aimed.get(param) !== value) {
      param.setTargetAtTime(value, now, GLIDE);
    }
    aimed.set(param, value);
  };

/** The longest a path waits to line up with the others, in seconds. */
const MAX_WAIT = 1;

/** How long a track's effects delay its sound, in seconds, those switched off too: a device passed by waits as long as it would take (MIX-012). */
const chainLatency = (
  devices: readonly TrackDevice[],
  rate: number,
  find: FindDevice
) =>
  devices
    .filter((each) => !each.instrument)
    .reduce((sum, each) => sum + deviceLatency(each, find, rate), 0);

/** A track's effects in series from `input`, each placed into `engines`: a device switched off is passed by, waiting as long as it would delay the sound, and the instrument plays into the input. Returns where the sound comes out. */
function placeEffects(
  audio: BaseAudioContext,
  devices: readonly TrackDevice[],
  input: AudioNode,
  engines: Map<string, PlacedDevice>,
  find: FindDevice
): AudioNode {
  let last: AudioNode = input;
  for (const each of devices) {
    if (each.on === false && !each.instrument) {
      const waits = deviceLatency(each, find, audio.sampleRate);
      if (waits > 0) {
        const wait = audio.createDelay(MAX_WAIT);
        wait.delayTime.value = Math.min(MAX_WAIT, waits);
        last = last.connect(wait);
      }
      continue;
    }
    const placed = each.instrument ? undefined : placeEffect(audio, each, find);
    if (placed) {
      last.connect(placed.input);
      last = placed.output;
      engines.set(each.id, placed);
    }
  }
  return last;
}

/** A track's chain as a strip is made with it: the devices that play, in order. */
const chainOf = (track: Pick<Track, "devices">) =>
  (track.devices ?? [])
    .filter((each) => each.on !== false)
    .map((each) => `${each.id}:${each.device}`)
    .join(",");

/** A room made of decaying noise, the same each time. */
function roomOf(ctx: BaseAudioContext) {
  const length = Math.round(ROOM_SECONDS * ctx.sampleRate);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  let seed = 11;
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let index = 0; index < length; index += 1) {
      seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;
      const noise = seed / 2_147_483_648 - 1;
      data[index] = noise * (1 - index / length) ** 3;
    }
  }
  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;
  return convolver;
}

/**
 * Plays the arrangement as the transport goes: each audio track's clips
 * through the registry's clip player, each MIDI track's notes on an
 * instrument of the registry (the electric piano unless told), every track through its low-pass, gain, pan and room as its
 * automation, mute and solo say, into one output with a limiter, at the main
 * volume; with the transport's metronome on, a click a beat, and the
 * count-in's clicks before a recording, the metronome on or off. Its audio
 * is made on the `context` the first play asks for, in the gesture that
 * plays; with no context (a test) it hears nothing and nothing fails.
 */
export type ArrangementPlayer = ReturnType<typeof createArrangementPlayer>;

export function createArrangementPlayer(models: {
  automation: Pick<Automation, "held" | "points" | "subscribe">;
  /** How it keeps time with its audio. @default the page's: a play 20 ms ahead, the scheduler woken every 25 ms */
  clock?: PlayerClock;
  /** The audio context it plays on, asked for on the first play or key, in the gesture that starts it: `() => webAudio.getContext()` for the page's own. Disposed, the player leaves it running. */
  context: () => BaseAudioContext | null;
  /** The devices its tracks' chains can play, by the id a track's device stores: `libraryDevice` for the whole library, or a few with `deviceFinder`, so a host installs only those. A device it does not find is passed by. */
  devices: FindDevice;
  /** What the MIDI tracks with no instrument of their own play through; with `null`, they play nothing (MIX-024). @default "electric-piano" */
  instrument?: KeysInstrumentId | null;
  meter: Pick<Meter, "get" | "subscribe">;
  sequence: Pick<Sequence, "get" | "subscribe">;
  sources: Pick<Sources, "notesOf" | "source" | "subscribe">;
  /** A sound kept in a file to read in pages as it plays, in place of its samples in memory: its file, or nothing to play it from memory. Decided the first time the sound plays. */
  streamed?: (source: AudioSource) => StreamedSource | undefined;
  tracks: Pick<Tracks, "get" | "heard" | "parameters" | "subscribe">;
  transport: Pick<Transport, "beat" | "countdown" | "state" | "subscribe"> &
    Partial<Pick<Transport, "hold" | "playedFrom">>;
  /** The whole mix's volume, in dB: at its bottom, silence. */
  volume?: Pick<Parameter, "descriptor" | "get" | "subscribe">;
}) {
  const { automation, meter, sequence, sources, tracks, transport, volume } =
    models;
  const clock = models.clock ?? PAGE_CLOCK;
  let ctx: BaseAudioContext | undefined;
  let bus: MasterBus | undefined;
  /** What the clicks go through to the output: they wait there as the mix does, so a click falls with the beat it counts. */
  let clicking: DelayNode | undefined;
  let room: ConvolverNode | undefined;
  let players = false;
  let readiness: PlayerReadiness = "none";
  let phase: PlayerPhase = { kind: "stopped" };
  let state: PlaybackState = STOPPED;
  let scheduled = 0;
  /** Puts the scheduler to sleep, while it is woken. */
  let sleep: (() => void) | undefined;
  /** The clip players loading, from the first play on. */
  let loading: Promise<unknown> | undefined;
  let time: TimeMap = timeMapOf(transport.state().bpm, meter.get().tempi);
  const strips = new Map<string, Strip>();
  const notes = new Map<string, HeardNote[]>();
  let instrument =
    models.instrument === undefined
      ? DEFAULT_KEYS_INSTRUMENT
      : models.instrument;
  // The notes begun whose end is not told yet: told once it comes within the scheduler's reach.
  let offs: BegunNote[] = [];
  // The notes left out and not over: those of a track heard again begin then.
  let unheard: LeftNote[] = [];
  // The clicks scheduled and not over, the metronome's and the count-in's: a stop takes back those not heard yet.
  const clicks: Clicks = new Map();
  const counts: Clicks = new Map();
  /** Takes back the clicks that come from `from` on, all of them unless told. */
  const takeBack = (ahead: Clicks, from = Number.NEGATIVE_INFINITY) => {
    for (const [each, at] of ahead) {
      if (at >= from) {
        each.disconnect();
        ahead.delete(each);
      }
    }
  };
  const click = (into: Clicks, at: number, accent: boolean) => {
    if (!clicking) {
      return;
    }
    const made = triggerClick(clicking, at, accent);
    into.set(made, at);
    made.onended = () => into.delete(made);
  };
  /** The output's gain for the main volume. */
  const levelOf = () => {
    const db = Number(volume?.get() ?? 0);
    const floor =
      volume && "min" in volume.descriptor
        ? volume.descriptor.min
        : Number.NEGATIVE_INFINITY;
    return db <= floor ? 0 : dbToGain(db);
  };
  let told = 0;
  // A recording's id for each sound's samples: an edit makes new samples, so a new recording.
  const recordingIds = new WeakMap<object, string>();
  const posted = new Set<string>();
  let made = 0;
  /** Whether a recording is streamed, and when its pages were last asked for, on the context's clock. */
  let streaming = false;
  let paged = Number.NEGATIVE_INFINITY;
  /**
   * Has the pages of streamed recordings loaded that the next seconds read,
   * soonest first: playing, from the playhead on; stopped, from where a play
   * would start.
   */
  const loadPages = (): Promise<void> => {
    if (!(ctx && streaming)) {
      return Promise.resolve();
    }
    const rate = ctx.sampleRate;
    const now = toFrames(ctx.currentTime, rate);
    paged = ctx.currentTime;
    const requests = [...strips.values()].flatMap((strip) =>
      strip.played
        ? pagesAhead(
            state,
            strip.played,
            now,
            toFrames(STREAM_AHEAD, rate),
            streamedRecording,
            rate,
            PAGE_FRAMES
          )
        : []
    );
    return wantPages(requests).catch(() => undefined);
  };

  /** A sound of the project as a drum rack's pad plays it, the same each time it is asked for. */
  const padRecordings = new WeakMap<AudioSource, PadRecording>();
  const padRecording = (id: string) => {
    const source = sources.source(id);
    // A pad plays from memory: a sound kept in a file is silent there.
    if (!(source?.kind === "audio" && source.channels)) {
      return;
    }
    let found = padRecordings.get(source);
    if (!found) {
      found = { channels: source.channels, sampleRate: source.rate };
      padRecordings.set(source, found);
    }
    return found;
  };

  const recordingOf = (source: AudioSource) => {
    const key = source.channels?.[0] ?? source.kept ?? source;
    let id = recordingIds.get(key);
    if (!id) {
      made += 1;
      id = `${source.id}#${made}`;
      recordingIds.set(key, id);
    }
    return id;
  };

  /** What plays into a strip's input: a MIDI track's instrument, the head of its chain's (silent while it is off) or else the keys', or an audio track's clip player. */
  const soundOf = (
    audio: BaseAudioContext,
    track: Track,
    input: AudioNode,
    engines: Map<string, PlacedDevice>
  ): { keys?: KeysPlayer; own: boolean; player?: ClipPlayer } => {
    const head = playsNotes(track.kind)
      ? track.devices?.find((each) => each.instrument)
      : undefined;
    if (head) {
      const held =
        head.on === false
          ? undefined
          : placeInstrument(audio, head, input, padRecording, models.devices);
      if (held) {
        engines.set(head.id, held.placed);
      }
      return { keys: held?.keys, own: true };
    }
    if (playsNotes(track.kind)) {
      return {
        keys: instrument
          ? createKeysPlayer(audio, instrument, input)
          : undefined,
        own: false,
      };
    }
    if (players && (track.kind ?? "audio") === "audio") {
      const player = createClipPlayer(audio);
      player.output.connect(input);
      player.schedule(state);
      return { own: false, player };
    }
    return { own: false };
  };

  const makeStrip = (audio: BaseAudioContext, track: Track): Strip => {
    // The main track plays its devices alone: no level of its own, no send.
    const parameters = track.kind === "main" ? [] : tracks.parameters(track);
    const has = (id: string) =>
      parameters.some((parameter) => parameter.id === id);
    const input = audio.createGain();
    const gain = audio.createGain();
    // A mono sound comes out on both sides; each side is then set by its own gain (MIX-003).
    gain.channelCount = 2;
    gain.channelCountMode = "explicit";
    const sides = audio.createChannelSplitter(2);
    const balance = [audio.createGain(), audio.createGain()] as const;
    const pan = audio.createChannelMerger(2);
    const out = audio.createDelay(MAX_WAIT);
    for (const [side, each] of balance.entries()) {
      sides.connect(each, side).connect(pan, 0, side);
    }
    const engines = new Map<string, PlacedDevice>();
    let last = placeEffects(
      audio,
      track.devices ?? [],
      input,
      engines,
      models.devices
    );
    let cutoff: BiquadFilterNode | undefined;
    if (has("cutoff")) {
      cutoff = audio.createBiquadFilter();
      cutoff.type = "lowpass";
      cutoff.Q.value = 0.7;
      last = last.connect(cutoff);
    }
    // Where it plays into is wired once every strip is made: the main output, its group or nowhere yet.
    last.connect(gain).connect(sides);
    let send: GainNode | undefined;
    if (room && has("room")) {
      send = audio.createGain();
      send.gain.value = 0;
    }
    const sound = soundOf(audio, track, input, engines);
    return {
      automated: NOTHING,
      balance,
      beforeFader: last,
      cutoff,
      gain,
      input,
      keys: sound.keys,
      kind: track.kind,
      pan,
      player: sound.player,
      room: send,
      sends: new Map(),
      engines,
      out,
      ownInstrument: sound.own,
      chain: chainOf(track),
    };
  };

  const dropStrip = (strip: Strip) => {
    // The levels listening to it stop first, while their analysers are still connected.
    for (const each of metered.values()) {
      if (each.node === strip.pan) {
        each.stop?.();
        each.stop = undefined;
        each.node = undefined;
      }
    }
    strip.player?.dispose();
    strip.keys?.dispose();
    for (const node of [
      strip.input,
      strip.cutoff,
      strip.gain,
      ...strip.balance,
      strip.pan,
      strip.out,
    ]) {
      node?.disconnect();
    }
    strip.room?.disconnect();
    for (const send of strip.sends.values()) {
      send.gain.disconnect();
      send.wait.disconnect();
    }
    for (const placed of strip.engines.values()) {
      placed.dispose();
    }
  };

  /** The levels measured, by track, the main output's under `null`: what each listens to, and how to stop. */
  const metered = new Map<
    string | null,
    { levels: Pick<Levels, "listen">; node?: AudioNode; stop?: () => void }
  >();
  /** Each levels listening to its track's strip after its fader and pan, or to the main output: again when a strip is made anew. */
  const remeter = () => {
    for (const [track, each] of metered) {
      const node = track === null ? bus?.input : strips.get(track)?.pan;
      if (node !== each.node) {
        each.stop?.();
        each.stop = node ? each.levels.listen(node) : undefined;
        each.node = node;
      }
    }
  };

  // How the strips were wired last: a track's group and the returns there are.
  let wired = "";
  /** The levels on the strips stop while their outputs are still where they were: they listen again once the strips are wired. */
  const unmeter = () => {
    for (const each of metered.values()) {
      if (each.node && each.node !== bus?.input) {
        each.stop?.();
        each.stop = undefined;
        each.node = undefined;
      }
    }
  };
  /** Where a strip plays into: its group's, else the main track's, which plays into `out`. */
  const destinationOf = (track: Track, strip: Strip, out: AudioNode) => {
    const group = track.group ? strips.get(track.group) : undefined;
    if (group && group !== strip) {
      return group.input;
    }
    const main = strips.get(MAIN_TRACK);
    return main && main !== strip ? main.input : out;
  };
  /** A strip into where it plays, its group's strip, the main track's or `out`; its room send into the room; and, unless it is a return, a send into each return's strip, after its fader or before it as the return says, silent until the mix raises it. */
  const wireStrip = (
    audio: BaseAudioContext,
    track: Track,
    strip: Strip,
    returns: readonly Track[],
    out: AudioNode
  ) => {
    strip.pan.disconnect();
    strip.out.disconnect();
    strip.pan.connect(strip.out).connect(destinationOf(track, strip, out));
    if (strip.room && room) {
      strip.pan.connect(strip.room);
      strip.room.connect(room);
    }
    const wanted =
      track.kind === "return" || track.kind === "main"
        ? []
        : returns.flatMap((each) => {
            const into = strips.get(each.id);
            return into
              ? [
                  {
                    from: each.preFader ? strip.beforeFader : strip.pan,
                    id: each.id,
                    into,
                  },
                ]
              : [];
          });
    // The pan's connections went above; one before the fader goes on its own.
    const untap = (send: { from?: AudioNode; wait: DelayNode }) => {
      if (send.from === strip.beforeFader) {
        strip.beforeFader.disconnect(send.wait);
      }
      send.from = undefined;
    };
    for (const [to, send] of strip.sends) {
      if (!wanted.some((each) => each.id === to)) {
        untap(send);
        send.gain.disconnect();
        send.wait.disconnect();
        strip.sends.delete(to);
      }
    }
    for (const { from, id, into } of wanted) {
      let send = strip.sends.get(id);
      if (!send) {
        send = { gain: audio.createGain(), wait: audio.createDelay(MAX_WAIT) };
        send.gain.gain.value = 0;
        strip.sends.set(id, send);
      }
      untap(send);
      send.gain.disconnect();
      send.wait.disconnect();
      send.from = from;
      from.connect(send.wait).connect(send.gain).connect(into.input);
    }
  };

  /** How late the whole mix comes out for its paths to line up, in seconds. */
  let late = 0;
  /** Every path waits for the slowest it meets, at a group, a return or the main track (MIX-012, MIX-021). */
  const compensate = (audio: BaseAudioContext) => {
    const rate = audio.sampleRate;
    const list = tracks.get();
    const framesOf = (track: Track) =>
      Math.round(
        chainLatency(track.devices ?? [], rate, models.devices) * rate
      );
    const returns = list.filter((track) => track.kind === "return");
    const { out, sends, total } = routedCompensation(
      list
        .filter((track) => track.kind !== "return" && track.kind !== "main")
        .map((track) => ({
          group: track.group ?? null,
          id: track.id,
          latency: framesOf(track),
          sends: returns.map((each) => each.id),
        })),
      returns.map((track) => ({ id: track.id, latency: framesOf(track) }))
    );
    const main = list.find((track) => track.kind === "main");
    late = (total + (main ? framesOf(main) : 0)) / rate;
    const wait = (param: AudioParam, frames = 0) => {
      const seconds = Math.min(MAX_WAIT, frames / rate);
      if (param.value !== seconds) {
        param.value = seconds;
      }
    };
    if (clicking) {
      wait(clicking.delayTime, late * rate);
    }
    for (const [id, strip] of strips) {
      wait(strip.out.delayTime, out.get(id));
      for (const [to, send] of strip.sends) {
        wait(send.wait.delayTime, sends.get(id)?.get(to));
      }
    }
  };
  /** Every strip wired, again only when a group or the returns change. */
  const wire = (audio: BaseAudioContext) => {
    const list = tracks.get();
    const returns = list.filter((track) => track.kind === "return");
    const routing = JSON.stringify([
      list.map((track) => [track.id, track.group ?? ""]),
      returns.map((track) => [track.id, track.preFader === true]),
    ]);
    if (routing === wired) {
      return;
    }
    wired = routing;
    unmeter();
    const out = bus?.input ?? audio.destination;
    for (const track of list) {
      const strip = strips.get(track.id);
      if (strip) {
        wireStrip(audio, track, strip, returns, out);
      }
    }
  };

  /** A device changed is heard on its engine, the chain kept: a state, a rack's chains or macros, under what its automation says. */
  const retune = (list: readonly Track[]) => {
    for (const track of list) {
      const strip = strips.get(track.id);
      for (const each of track.devices ?? []) {
        const placed = strip?.engines.get(each.id);
        if (strip && placed && placed.device !== each) {
          placed.update(withValues(each, strip.automated));
          placed.device = each;
        }
      }
    }
    if (ctx) {
      compensate(ctx);
    }
  };

  /** The keys connected: the sound of a strip before its fader into a device's sidechain. */
  let keyed: { from: Strip; to: AudioNode }[] = [];
  /** Each device that listens to another track hears that track's sound after its devices, before its volume and switch (MIX-026): again when a strip is made anew. */
  const rekey = () => {
    const wanted = tracks.get().flatMap((track) =>
      (track.devices ?? []).flatMap((each) => {
        const from = each.key === undefined ? undefined : strips.get(each.key);
        const to = strips.get(track.id)?.engines.get(each.id)?.sidechain;
        return from && to && each.key !== track.id ? [{ from, to }] : [];
      })
    );
    const same = (one: (typeof keyed)[number], other: (typeof keyed)[number]) =>
      one.from === other.from && one.to === other.to;
    // A strip dropped took its connections with it.
    const live = new Set(strips.values());
    for (const old of keyed) {
      if (live.has(old.from) && !wanted.some((each) => same(each, old))) {
        old.from.beforeFader.disconnect(old.to);
      }
    }
    for (const each of wanted) {
      if (!keyed.some((old) => same(old, each))) {
        each.from.beforeFader.connect(each.to);
      }
    }
    keyed = wanted;
  };

  // What each track's automation can move, read again when its points, its hands or the tracks change.
  let moved = new Map<string, PlayedParameters>();
  const playedOf = (track: Track): PlayedParameters => {
    const kept = moved.get(track.id);
    if (kept) {
      return kept;
    }
    const played: PlayedParameters = {
      devices: movedIn(track, { automation, tracks }).filter(({ parameter }) =>
        ofDevice(parameter.id)
      ),
      own: tracks
        .parameters(track)
        .filter((parameter) => !ofDevice(parameter.id)),
    };
    moved.set(track.id, played);
    return played;
  };

  /** A strip's devices where their automation stands at `beat`, each engine told only of what changed. */
  const automate = (strip: Strip, played: PlayedParameters, beat: number) => {
    if (played.devices.length === 0 && strip.automated.size === 0) {
      return;
    }
    const values = new Map(
      played.devices.map(({ lane, parameter, points }) => [
        parameter.id,
        valueOfNumber(
          parameter,
          automation.held(lane) ?? numberAt(points, beat, parameter)
        ),
      ])
    );
    if (sameValues(values, strip.automated)) {
      return;
    }
    for (const placed of strip.engines.values()) {
      const before = withValues(placed.device, strip.automated);
      const now = withValues(placed.device, values);
      if (now !== before) {
        placed.update(now);
      }
    }
    strip.automated = values;
  };

  /** Whether a strip is no longer its track's: the track gone, or of another kind, or its chain changed. */
  const stale = (track: Track | undefined, strip: Strip) =>
    !track || track.kind !== strip.kind || chainOf(track) !== strip.chain;

  /** The input heard live, and the tracks it plays on. */
  let monitored: { into: readonly string[]; node: AudioNode } | undefined;
  /** The strips' inputs it is connected to. */
  let patched: readonly AudioNode[] = [];
  /** The input heard live into the strips of its tracks as they are now: a strip made again is connected again. */
  const patch = () => {
    const { into = [], node } = monitored ?? {};
    const wanted = into.flatMap<AudioNode>(
      (track) => strips.get(track)?.input ?? []
    );
    for (const each of patched) {
      if (!wanted.includes(each)) {
        node?.disconnect(each);
      }
    }
    for (const each of wanted) {
      if (!patched.includes(each)) {
        node?.connect(each);
      }
    }
    patched = wanted;
  };

  /** The strips as the tracks are: one each, made again when a track changes kind or chain. */
  const build = () => {
    if (!ctx) {
      return;
    }
    const list = tracks.get();
    const before = new Set(strips.values());
    for (const [id, strip] of strips) {
      if (
        stale(
          list.find((each) => each.id === id),
          strip
        )
      ) {
        dropStrip(strip);
        strips.delete(id);
      }
    }
    for (const track of list) {
      if (!strips.has(track.id)) {
        strips.set(track.id, makeStrip(ctx, track));
      }
    }
    // A strip made or dropped is wired again, even under the same id.
    if (
      strips.size !== before.size ||
      [...strips.values()].some((strip) => !before.has(strip))
    ) {
      wired = "";
    }
    wire(ctx);
    remeter();
    retune(list);
    rekey();
    for (const strip of strips.values()) {
      for (const placed of strip.engines.values()) {
        placed.refresh?.();
      }
    }
    patch();
    compensate(ctx);
  };

  /** What each track plays: its clips to its player, its notes to the scheduler. */
  const arrange = () => {
    const items = sequence.get();
    const used = new Set<string>();
    for (const track of tracks.get()) {
      if (playsNotes(track.kind)) {
        notes.set(track.id, notesOfTrack(items, playedLane(track), sources));
        continue;
      }
      const strip = strips.get(track.id);
      if (!(ctx && strip?.player)) {
        continue;
      }
      const recordings = new Map<string, RecordingSource>();
      // A take auditioned plays in place of the track's lane.
      const played = audioClipsOf(
        items,
        playedLane(track),
        sources.source,
        time
      )
        .flatMap(({ clip, source }) => {
          const id = recordingOf(source);
          const file = models.streamed?.(source);
          streaming ||= file !== undefined;
          // A sound kept in a file and not streamed has nothing to play.
          const recording =
            file ??
            (source.channels
              ? { channels: source.channels, sampleRate: source.rate }
              : undefined);
          if (!recording) {
            return [];
          }
          recordings.set(id, recording);
          used.add(id);
          return [playedClip(clip, id, ctx?.sampleRate ?? 48_000)];
        })
        .sort((a, b) => a.start - b.start);
      strip.player.setClips(played, recordings);
      strip.played = played;
      for (const id of recordings.keys()) {
        posted.add(id);
      }
    }
    // Sounds no clip plays any more are let go.
    const any = [...strips.values()].find((strip) => strip.player)?.player;
    for (const id of posted) {
      if (!used.has(id) && ctx && any) {
        forgetRecording(any, ctx, id);
        posted.delete(id);
      }
    }
    loadPages();
  };

  /** The beat the speakers play now. */
  const heardBeat = () =>
    ctx && state.playing
      ? time.beat(
          arrangementFrame(state, toFrames(ctx.currentTime, ctx.sampleRate)) /
            ctx.sampleRate
        )
      : transport.beat();

  /** Every track's levels where the speakers are, gliding there. */
  const mix = () => {
    if (!ctx) {
      return;
    }
    const beat = heardBeat();
    const now = ctx.currentTime;
    for (const track of tracks.get()) {
      const strip = strips.get(track.id);
      if (!strip) {
        continue;
      }
      const played = playedOf(track);
      automate(strip, played, beat);
      // The main track has no level of its own.
      if (track.kind !== "main") {
        level(strip, track, played, beat, now);
      }
    }
    takeIn(now);
  };
  /** The strips leveled once: the others start where their levels are. */
  const leveled = new WeakSet<Strip>();
  /** A strip's gain, pan, low-pass, room and sends where its parameters stand at `beat`. */
  const level = (
    strip: Strip,
    track: Track,
    played: PlayedParameters,
    beat: number,
    now: number
  ) => {
    const levels = mixAt(
      track,
      played.own,
      automation.points,
      tracks.heard(track.id),
      beat,
      automation.held
    );
    const glide = glider(now, !leveled.has(strip));
    leveled.add(strip);
    glide(strip.gain.gain, levels.gain);
    for (const [side, value] of panGains(levels.pan).entries()) {
      const balance = strip.balance[side];
      if (balance) {
        glide(balance.gain, value);
      }
    }
    if (strip.cutoff && levels.cutoff !== undefined) {
      glide(strip.cutoff.frequency, levels.cutoff);
    }
    if (strip.room && levels.room !== undefined) {
      glide(strip.room.gain, levels.room * ROOM_SEND);
    }
    // A send before the fader hears what the fader's switch silences, a mute, but not what a solo elsewhere does.
    const early = tracks.heard(track.id, true) ? 1 : 0;
    for (const [to, send] of strip.sends) {
      const sent = levels.sends?.[to] ?? 0;
      glide(
        send.gain.gain,
        send.from === strip.beforeFader ? sent * early : sent
      );
    }
  };

  /** The keys played live, by pitch: the tracks each sounds on, let go there. */
  const live = new Map<number, readonly string[]>();
  /** The id a key played live is held by. */
  const liveId = (pitch: number) => `live-${pitch}`;

  /** Lets go of every note the arrangement plays, those not begun yet too, and takes back the clicks: now, or from `from` on, on the context's clock. A key held by hand is let go by the hand alone. */
  const silence = (from = ctx?.currentTime) => {
    if (from === undefined) {
      return;
    }
    takeBack(clicks, from);
    takeBack(counts, from);
    const held = new Set([...live.keys()].map(liveId));
    for (const strip of strips.values()) {
      strip.keys?.release(from, held);
    }
    offs = [];
    unheard = [];
  };

  /** Tells the ends that come before `until`, before the notes that begin there. */
  const tellOffs = (until: number) => {
    for (const off of offs) {
      if (off.at <= until) {
        off.keys.noteOff(off.id, off.at);
      }
    }
    offs = offs.filter((off) => off.at > until);
  };

  /** Whether what a track plays gets anywhere: it is heard, or what it sounds like before its fader is, in a device it keys or a return that takes it there. */
  const reaches = (track: string) => {
    const strip = strips.get(track);
    return (
      strip !== undefined &&
      (tracks.heard(track) ||
        keyed.some((each) => each.from === strip) ||
        (tracks.heard(track, true) &&
          [...strip.sends.values()].some(
            (send) => send.from === strip.beforeFader
          )))
    );
  };

  /** Begins a note at `start`, its chance met or not and its velocity strayed each time round, its end told later. */
  const begin = (
    keys: KeysPlayer,
    { at, end, from, note }: Omit<LeftNote, "track">
  ) => {
    const heard = heardOnce(note, Math.random);
    if (!heard) {
      return;
    }
    told += 1;
    const id = String(told);
    keys.noteOn(heard, id, from);
    offs.push({ at, end, id, keys, note });
  };

  /** Begins the notes of a track, or leaves them out while what it plays gets nowhere: its instrument then has nothing to do. */
  const beginAll = (
    track: string,
    keys: KeysPlayer,
    list: ReturnType<typeof notesInRun>,
    loopEnd: number | undefined
  ) => {
    const plays = list.length > 0 && reaches(track);
    for (const { note, start, stop } of list) {
      const each = {
        at: stop,
        end: endOfNote(note, loopEnd),
        from: start,
        note,
      };
      if (plays) {
        begin(keys, each);
      } else {
        unheard.push({ ...each, track });
      }
    }
  };

  /** Whether a track's instrument is struck. */
  const struck = (track: string) => {
    const head = tracks
      .get()
      .find((each) => each.id === track)
      ?.devices?.find((each) => each.instrument);
    return head !== undefined && STRUCK.has(head.device);
  };

  /** Begins the notes left out of the tracks heard again: those to come on time, the rest of those held from `now`, not the drums struck before. */
  const takeIn = (now: number) => {
    unheard = unheard.filter(({ at }) => at > now);
    const back = new Set(
      [...new Set(unheard.map(({ track }) => track))].filter(reaches)
    );
    if (back.size === 0) {
      return;
    }
    for (const each of unheard) {
      const keys = back.has(each.track) && strips.get(each.track)?.keys;
      if (keys && (each.from >= now || !struck(each.track))) {
        begin(keys, { ...each, from: Math.max(each.from, now) });
      }
    }
    unheard = unheard.filter(({ track }) => !back.has(track));
  };

  /** Plays the rest of the notes held at `from`, in seconds of the arrangement, as the context's clock comes to `when`; not the drums struck before. */
  const chase = (from: number, when: number, loopEnd: number | undefined) => {
    for (const track of tracks.get()) {
      const keys = strips.get(track.id)?.keys;
      if (!keys || struck(track.id)) {
        continue;
      }
      const held = notesHeldAt(notes.get(track.id) ?? [], time.beat(from)).map(
        (note) => ({
          note,
          start: when,
          stop: when + time.seconds(endOfNote(note, loopEnd)) - from,
        })
      );
      beginAll(track.id, keys, held, loopEnd);
    }
  };

  /** Begins the notes of each MIDI track that start in `run`, none before `floor`, their ends told later. */
  const playRun = (run: Run, loopEnd: number | undefined, floor?: number) => {
    for (const [track, list] of notes) {
      const keys = strips.get(track)?.keys;
      if (keys) {
        const starting = notesInRun(list, run, time, loopEnd, floor);
        beginAll(track, keys, starting, loopEnd);
      }
    }
  };

  /** Clicks the beats of `run` with the metronome on, through the output, none before `floor`. */
  const playClicks = (run: Run, floor?: number) => {
    if (!(clicking && transport.state().metronome)) {
      return;
    }
    const { signatures } = meter.get();
    const first = signatures[0] ?? { beatUnit: 4, beatsPerBar: 4 };
    for (const { accent, at } of clicksInRun(
      sectionsOf(first, signatures),
      run,
      time,
      floor
    )) {
      click(clicks, at, accent);
    }
  };

  /** Schedules the notes and clicks the next stretch of time plays, round the loop. */
  const tick = () => {
    if (!ctx) {
      return;
    }
    mix();
    if (ctx.currentTime - paged >= STREAM_EVERY) {
      loadPages();
    }
    const rate = ctx.sampleRate;
    const until = ctx.currentTime + AHEAD;
    if (until <= scheduled) {
      return;
    }
    const from = toFrames(scheduled, rate);
    const runs = playbackRuns(state, from, toFrames(until, rate) - from);
    scheduled = until;
    tellOffs(until);
    const loopEnd = state.loop ? time.beat(state.loop[1] / rate) : undefined;
    for (const run of runs) {
      const stretch = {
        at: run.position / rate,
        length: run.length / rate,
        when: (from + run.offset) / rate,
      };
      playRun(stretch, loopEnd);
      playClicks(stretch);
    }
  };

  /**
   * What a play that did not wait steps over before its first frame, a note
   * struck where it plays from first of all: the lead (`ahead` seconds), and
   * the moment it took this player to hear of a play that began, if it began
   * within the scheduler's reach. Begun at the first frame, that late, each ended where
   * it would have; inside a loop ending at `loopEnd`, up to its end only.
   */
  const playSteppedOver = (ahead: number, loopEnd: number | undefined) => {
    const beat = transport.beat();
    const began = transport.playedFrom?.() ?? beat;
    const from =
      began <= beat && time.seconds(beat) - time.seconds(began) <= AHEAD
        ? began
        : beat;
    const at = time.seconds(from);
    const length = time.seconds(beat) + ahead - at;
    const left =
      loopEnd !== undefined && from < loopEnd
        ? time.seconds(loopEnd) - at
        : length;
    const run = {
      at,
      length: Math.min(length, left),
      when: scheduled - length,
    };
    chase(at, run.when, loopEnd);
    playRun(run, loopEnd, scheduled);
    playClicks(run, scheduled);
  };

  /** The transport's loop in frames of the arrangement, while it is on. */
  const loopIn = (rate: number): PlaybackState["loop"] => {
    const { loop } = transport.state();
    return loop.on && loop.end > loop.start
      ? [
          toFrames(time.seconds(loop.start), rate),
          toFrames(time.seconds(loop.end), rate),
        ]
      : null;
  };

  /** Has the players play from `position`, in seconds, as the context's clock comes to `when`, or stand there, in place of what they were told. */
  const place = (
    on: BaseAudioContext,
    playing: boolean,
    position: number,
    when: number
  ) => {
    const rate = on.sampleRate;
    state = {
      at: toFrames(when, rate),
      loop: loopIn(rate),
      playing,
      position: toFrames(position, rate),
    };
    scheduled = when;
    // A play told ahead that is not to be: stopped at its frame too.
    const foretold =
      phase.kind === "counting" && phase.foretold
        ? toFrames(phase.due, rate)
        : state.at;
    for (const strip of strips.values()) {
      strip.player?.schedule(state);
      if (foretold > state.at) {
        strip.player?.schedule({ ...state, at: foretold });
      }
    }
    loadPages();
    if (playing) {
      sleep ??= clock.wake(tick);
    } else {
      sleep?.();
      sleep = undefined;
    }
  };

  /** Takes the transport's state over: where it plays from, whether it does and its loop. */
  const sync = () => {
    if (!ctx) {
      return;
    }
    const { loop, playing } = transport.state();
    const lag = clock.lead + latencyOf(ctx) + late;
    // A play that begins waits there for the speakers to play it, and is heard whole. One on its way is played a little ahead, so what the speakers play lines up with the playhead.
    const waits = playing && transport.hold?.(lag) === true;
    const ahead = playing && !waits ? lag : 0;
    const from = startOf(time, transport.beat(), loop, ahead);
    silence();
    place(ctx, playing, from, ctx.currentTime + clock.lead);
    phase = { kind: playing ? "playing" : "stopped" };
    mix();
    if (!playing) {
      return;
    }
    const loopEnd = state.loop ? loop.end : undefined;
    if (waits) {
      chase(from, state.at / ctx.sampleRate, loopEnd);
      tick();
    } else {
      playSteppedOver(ahead, loopEnd);
    }
  };

  /**
   * Takes a new loop over while it plays: the sound goes on from the frame it
   * is at, with no fade, and the notes held stay held. Only what was told
   * ahead past the place where the new loop leads elsewhere is told again.
   */
  const reloop = () => {
    if (!(ctx && phase.kind === "playing")) {
      return;
    }
    const rate = ctx.sampleRate;
    const { loop } = transport.state();
    const at = Math.max(toFrames(ctx.currentTime + clock.lead, rate), state.at);
    const next: PlaybackState = {
      at,
      loop: loopIn(rate),
      playing: true,
      position: arrangementFrame(state, at),
    };
    const [, end = Number.POSITIVE_INFINITY] = next.loop ?? [];
    if (next.position >= end && transport.beat() < loop.end) {
      // The loop's end now comes within the lead: round it at once.
      sync();
      return;
    }
    const parts = partsAt(state, next);
    state = next;
    for (const strip of strips.values()) {
      strip.player?.schedule(state);
    }
    const loopEnd = next.position < end && next.loop ? loop.end : undefined;
    if (parts / rate >= scheduled) {
      const ending = <T extends BegunNote | LeftNote>(each: T): T => {
        const ends = endOfNote(each.note, loopEnd);
        const later = time.seconds(ends) - time.seconds(each.end);
        return { ...each, at: each.at + later, end: ends };
      };
      offs = offs.map(ending);
      unheard = unheard.map(ending);
      return;
    }
    silence(parts / rate);
    scheduled = parts / rate;
    const from = arrangementFrame(state, parts);
    if (from === next.position + parts - at) {
      // It goes on past the end it had: so do the notes held there.
      chase(from / rate, scheduled, loopEnd);
    }
    tick();
  };

  /** Tells the play a count-in leads to ahead, from where the transport is now, to start by itself on the beat it counts: it cannot wait as another does. */
  const foretell = () => {
    if (!(ctx && phase.kind === "counting")) {
      return;
    }
    const { due } = phase;
    if (phase.foretold) {
      silence(due);
    }
    // Not on a clock that stands still, the audio starting.
    const foretold =
      readiness === "ready" && due > ctx.currentTime + clock.lead;
    const from = time.seconds(transport.beat());
    place(ctx, foretold, from, due);
    phase = { due, foretold, kind: "counting" };
    if (foretold) {
      chase(from, due, state.loop ? transport.state().loop.end : undefined);
      tick();
    }
  };

  /**
   * Clicks the count-in that begins, the metronome on or off, each on the
   * context's clock as the speakers play it, and tells the play it leads to
   * ahead. The count-in waits where it begins for its first click to be heard
   * whole; one on its way clicks its beats left, one due a little before at
   * once.
   */
  const countIn = () => {
    if (!ctx) {
      return;
    }
    // The clicks, and the play they lead to, come out as late as the mix does.
    const later = latencyOf(ctx) + late;
    const lag = clock.lead + later;
    const wait = transport.hold?.(lag) ? lag : 0;
    const count = transport.countdown();
    if (!count) {
      return;
    }
    const beats = countInClicks(count, transport.beat(), time);
    const left = (beats[0]?.before ?? 0) * (count.left / count.beats);
    const due = ctx.currentTime + wait + left - later;
    for (const { accent, before } of beats) {
      const at = due - before;
      if (at >= ctx.currentTime - lag) {
        click(counts, Math.max(at, ctx.currentTime), accent);
      }
    }
    phase = { due, foretold: false, kind: "counting" };
    foretell();
  };

  /** Follows the transport as it is now, `retimed` once the song's tempi have changed. */
  const follow = (retimed: boolean) => {
    const { counting, playing } = transport.state();
    const begins = counting || playing;
    if (begins && readiness === "starting" && transport.hold?.(PATIENCE)) {
      phase = { kind: "waiting" };
    } else if (counting && phase.kind === "counting") {
      foretell();
    } else if (counting) {
      countIn();
    } else if (
      playing &&
      phase.kind === "counting" &&
      phase.foretold &&
      !retimed
    ) {
      // Told ahead, it plays already, on its beat.
      phase = { kind: "playing" };
    } else {
      sync();
    }
  };

  /** The song's tempo as it is now: when it changed, what plays is placed again. */
  const timingOf = () =>
    `${transport.state().bpm} ${JSON.stringify(meter.get().tempi)}`;
  let timing = timingOf();
  const retime = () => {
    const next = timingOf();
    if (next === timing) {
      return false;
    }
    timing = next;
    time = timeMapOf(transport.state().bpm, meter.get().tempi);
    return true;
  };

  const start = () => {
    const audio = readiness === "none" ? models.context() : null;
    if (!audio) {
      return;
    }
    readiness = "starting";
    ctx = audio;
    // Nothing limits the main output: a mix over full scale shows on the meters (MIX-009).
    bus = createMasterBus(audio, levelOf(), { limit: false });
    clicking = audio.createDelay(MAX_WAIT);
    clicking.connect(bus.input);
    room = roomOf(audio);
    room.connect(bus.input);
    build();
    arrange();
    mix();
    follow(false);
    loading = loadClipPlayer(audio)
      .then((ok) => {
        if (!ok || readiness === "disposed") {
          return;
        }
        players = true;
        // The audio tracks' strips are made again, each with its player, which joins what plays: the notes and the clicks go on.
        for (const [id, strip] of strips) {
          if (!playsNotes(strip.kind)) {
            dropStrip(strip);
            strips.delete(id);
          }
        }
        build();
        arrange();
        mix();
      })
      .catch(() => undefined);
    // What a play waits for, once: its audio running, and all that plays in it.
    const everything = Promise.all([
      ready(),
      realtime(audio) ? audio.resume() : undefined,
    ]).catch(() => undefined);
    const patience = new Promise((resolve) =>
      setTimeout(resolve, PATIENCE * 1000)
    );
    Promise.race([everything, patience]).then(() => {
      if (readiness === "disposed") {
        return;
      }
      readiness = "ready";
      if (phase.kind === "waiting") {
        follow(false);
      }
    });
  };

  let pending = false;
  const soon = () => {
    if (pending) {
      return;
    }
    pending = true;
    queueMicrotask(() => {
      pending = false;
      if (readiness === "disposed") {
        return;
      }
      const retimed = retime();
      build();
      arrange();
      if (retimed) {
        follow(true);
      }
    });
  };

  // Each change is told twice, as it is made and committed, with the same state. A seek changes nothing in it: the state it leaves is the one before it, and its commit is followed.
  let heard = transport.state();
  const stops = [
    transport.subscribe(({ previous, type, value }) => {
      const now = transport.state();
      const before = heard;
      heard = now;
      if (before.metronome && !now.metronome) {
        takeBack(clicks);
      }
      const sought = type === "commit" && value === previous;
      if (!sought && FOLLOWED.every((each) => now[each] === before[each])) {
        return;
      }
      const goesOn = before.playing && now.playing && now.bpm === before.bpm;
      if (goesOn && now.loop !== before.loop) {
        reloop();
        return;
      }
      if (now.counting || now.playing) {
        // In the gesture that plays, or records: the page's audio may start only now.
        start();
        wake(ctx);
      }
      const retimed = retime();
      if (retimed) {
        arrange();
      }
      follow(retimed);
    }),
    meter.subscribe(soon),
    sequence.subscribe(soon),
    sources.subscribe(soon),
    tracks.subscribe(() => {
      moved = new Map();
      soon();
      queueMicrotask(mix);
    }),
    automation.subscribe(() => {
      moved = new Map();
      queueMicrotask(mix);
    }),
    volume?.subscribe(() => bus?.setVolume(levelOf())) ?? (() => undefined),
  ];

  /**
   * Plays a key pressed or let go on the MIDI tracks `into`, now, as an
   * instrument played live is heard; a key let go is let go where it was
   * pressed. The page's audio starts here if it has not.
   */
  const monitor = (into: readonly string[], event: NoteEvent) => {
    start();
    if (!ctx) {
      return;
    }
    wake(ctx);
    const id = liveId(event.pitch);
    for (const track of live.get(event.pitch) ?? []) {
      strips.get(track)?.keys?.noteOff(id, ctx.currentTime);
    }
    live.delete(event.pitch);
    if (!event.on) {
      return;
    }
    live.set(event.pitch, into);
    for (const track of into) {
      strips
        .get(track)
        ?.keys?.noteOn(
          { pitch: event.pitch, velocity: event.velocity },
          id,
          ctx.currentTime
        );
    }
  };

  /**
   * Plays `node`, a microphone or an instrument plugged in, on the audio
   * tracks `into`, through their devices, fader and sends, the transport
   * stopped or playing, until it is called again: with `null` nothing is
   * heard live. The node is on the player's context. The page's audio starts
   * here if it has not.
   */
  const monitorInput = (node: AudioNode | null, into: readonly string[]) => {
    if (node !== monitored?.node) {
      const last = monitored?.node;
      for (const each of patched) {
        last?.disconnect(each);
      }
      patched = [];
    }
    monitored = node ? { into, node } : undefined;
    if (node) {
      start();
      wake(ctx);
    }
    patch();
  };

  /** Plays the MIDI tracks with no instrument of their own through another instrument, from now on; with `null`, they play nothing. */
  const setInstrument = (next: KeysInstrumentId | null) => {
    if (next === instrument) {
      return;
    }
    instrument = next;
    if (!ctx) {
      return;
    }
    for (const strip of strips.values()) {
      if (!playsNotes(strip.kind) || strip.ownInstrument) {
        continue;
      }
      const old = strip.keys;
      if (old) {
        old.release(ctx.currentTime);
        offs = offs.filter((off) => off.keys !== old);
        old.dispose();
      }
      strip.keys = next ? createKeysPlayer(ctx, next, strip.input) : undefined;
    }
  };

  const dispose = () => {
    readiness = "disposed";
    for (const stop of stops) {
      stop();
    }
    sleep?.();
    sleep = undefined;
    silence();
    monitorInput(null, []);
    for (const strip of strips.values()) {
      dropStrip(strip);
    }
    strips.clear();
    for (const each of metered.values()) {
      each.stop?.();
    }
    metered.clear();
    clicking?.disconnect();
    room?.disconnect();
    bus?.dispose();
  };

  /** Measures a track's output after its fader and pan into `levels`, or the main output's with `null`, from the first play, until the returned function runs. */
  const listen = (track: string | null, levels: Pick<Levels, "listen">) => {
    metered.get(track)?.stop?.();
    metered.set(track, { levels });
    remeter();
    return () => {
      const each = metered.get(track);
      if (each?.levels === levels) {
        each.stop?.();
        metered.delete(track);
      }
    };
  };

  /**
   * Resolves once what plays can sound: the clip players loaded and every
   * clip handed to them, and every instrument's and device's engine in the
   * graph. What a render waits for before it starts.
   */
  const ready = async () => {
    await loading;
    await Promise.all(
      [...strips.values()].flatMap((strip) => [
        ...[...strip.engines.values()].map((placed) => placed.ready()),
        strip.keys?.ready?.(),
        strip.player?.synced(),
      ])
    );
  };

  return {
    dispose,
    listen,
    monitor,
    monitorInput,
    /** Resolves once the pages of streamed recordings the next 4 seconds read are loaded: what a render waits for as it goes. */
    pagesLoaded: loadPages,
    ready,
    setInstrument,
  };
}

/** What renders an arrangement: the player's models, a transport whose state alone is read, and no context or clock, which the render makes. */
export type RenderModels = Omit<
  Parameters<typeof createArrangementPlayer>[0],
  "clock" | "context" | "transport"
> & { transport: Pick<Transport, "state"> };

/**
 * Renders the arrangement from the beat `from` to the beat `to` faster than
 * it plays, through what the player plays it with: each track's clips and
 * notes, its devices, automation, sends, return and group, and the main
 * volume; the loop and the metronome are left out. An OfflineAudioContext of
 * `channels` at `rate` makes it, the scheduler woken every 25 ms of its own
 * time, as the page wakes it while it plays. `onProgress` hears how far it
 * is, 0 to 1; `signal` stops it, the promise rejected with its reason.
 * Resolves to the samples, a channel each.
 */
export async function renderArrangement(
  models: RenderModels,
  options: {
    /** @default 2 */
    channels?: number;
    from: number;
    onProgress?: (done: number) => void;
    rate: number;
    signal?: AbortSignal;
    to: number;
  }
): Promise<Float32Array[]> {
  const { channels = 2, from, onProgress, rate, signal, to } = options;
  const time = timeMapOf(
    models.transport.state().bpm,
    models.meter.get().tempi
  );
  const seconds = Math.max(0, time.seconds(to) - time.seconds(from));
  const offline = new OfflineAudioContext({
    length: Math.max(1, Math.ceil(seconds * rate)),
    numberOfChannels: channels,
    sampleRate: rate,
  });
  // A transport that plays from `from`, as long as the render lasts.
  let playing = false;
  const heard = new Set<(change: ModelChange) => void>();
  const transport: Pick<
    Transport,
    "beat" | "countdown" | "state" | "subscribe"
  > = {
    beat: () => from,
    countdown: () => undefined,
    state: () => {
      const live = models.transport.state();
      return {
        ...live,
        counting: false,
        loop: { ...live.loop, on: false },
        metronome: false,
        playing,
      };
    },
    subscribe: (listener) => {
      heard.add(listener);
      return () => heard.delete(listener);
    },
  };
  let tick: (() => void) | undefined;
  const player = createArrangementPlayer({
    ...models,
    // Faster than a disk fills pages: a sound in memory is read from there, one kept in a file streamed, waited for as the render goes.
    streamed: (source) =>
      source.channels ? undefined : models.streamed?.(source),
    // From the first frame, woken by the render itself.
    clock: {
      lead: 0,
      wake: (each) => {
        tick = each;
        return () => {
          tick = undefined;
        };
      },
    },
    context: () => offline,
    transport,
  });
  try {
    playing = true;
    const value = transport.state();
    for (const listener of heard) {
      listener({
        previous: value,
        reason: "render",
        source: "programmatic",
        type: "commit",
        value,
      });
    }
    await player.ready();
    await player.pagesLoaded();
    signal?.throwIfAborted();
    const step = TICK / 1000;
    for (let at = step, count = 1; at < seconds; at += step, count += 1) {
      const done = at / seconds;
      // Each second, the pages of the seconds after it: those of the second to come are in.
      const paging = count % PAGED_EVERY === 0;
      offline
        .suspend(at)
        .then(async () => {
          // Stopped, it stays suspended: nothing more is made.
          if (signal?.aborted) {
            return;
          }
          tick?.();
          if (paging) {
            await player.pagesLoaded();
          }
          onProgress?.(done);
          return offline.resume();
        })
        .catch(() => undefined);
    }
    tick?.();
    const stopped = new Promise<never>((_, reject) =>
      signal?.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      })
    );
    const rendered = await Promise.race([offline.startRendering(), stopped]);
    onProgress?.(1);
    return Array.from({ length: rendered.numberOfChannels }, (_, channel) =>
      rendered.getChannelData(channel)
    );
  } finally {
    player.dispose();
  }
}

const unchanging = () => () => undefined;

/**
 * A melody heard as a transport plays it: the arrangement's player, given
 * `notes` as one MIDI track holding one clip as long as the meter, so they
 * play through the electric piano on the audio clock, round the loop, with
 * the metronome's clicks and the count-in's, and an edit is heard on the
 * next pass. `play` sounds a key played live through the same instrument.
 * Its audio is made on the `context` the first play asks for.
 */
export function createMelodyPlayer({
  context,
  meter,
  notes,
  transport,
}: {
  context: () => AudioContext | null;
  meter: Pick<Meter, "get" | "length" | "subscribe">;
  notes: Pick<Sequence, "get" | "id" | "label" | "subscribe">;
  transport: Pick<Transport, "beat" | "countdown" | "state" | "subscribe"> &
    Partial<Pick<Transport, "playedFrom">>;
}) {
  const track: Track = { id: notes.id, kind: "midi", name: notes.label };
  const player = createArrangementPlayer({
    automation: {
      held: () => undefined,
      points: () => [],
      subscribe: unchanging,
    },
    context,
    devices: () => undefined,
    meter,
    sequence: {
      get: () => [
        {
          id: `${notes.id}-clip`,
          lane: track.id,
          length: meter.length(),
          source: notes.id,
          start: 0,
        },
      ],
      subscribe: meter.subscribe,
    },
    sources: {
      notesOf: () =>
        notesIn(notes.get(), {
          at: 0,
          length: meter.length(),
          offset: 0,
          reversed: false,
          source: notes.id,
        }),
      source: () => undefined,
      subscribe: notes.subscribe,
    },
    tracks: {
      get: () => [track],
      heard: () => true,
      parameters: () => [],
      subscribe: unchanging,
    },
    transport,
  });
  return {
    dispose: player.dispose,
    play: (event: NoteEvent) => player.monitor([track.id], event),
  };
}
