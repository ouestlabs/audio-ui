import {
  detectSilences,
  detectTransients,
  findNotes,
  measureLoudness,
  rmsDb,
  stereoCorrelation,
} from "@/lib/engine/analysis";
import { createScrub, type ScrubMethod } from "@/lib/engine/scrub";
import { renderScript, ScriptSound, type SoundSamples } from "@/lib/engine/sound";
import { loadWorklet } from "@/lib/engine/worklet";
import { type Player, playerOf } from "@/lib/models/player";
import {
  type AskedEdit,
  type Audio,
  clipOf,
  createEdits,
  createGuides,
  cuesWith,
  type Edits,
  edited,
  type Guides,
  gainLineOf,
  type MadeEdit,
  tracksIn,
} from "@/lib/audio-editor";
import type {
  ScrubDetails,
  WaveformAudition,
} from "@/components/audio-ui/waveform/audition";
import type { WaveformClip } from "@/components/audio-ui/waveform/clip";
import type { WaveformEdit } from "@/components/audio-ui/waveform/edits";
import type { WaveformViewKind } from "@/components/audio-ui/waveform/look";
import type { WaveformMarker } from "@/components/audio-ui/waveform/markers";
import type { WaveformNote } from "@/components/audio-ui/waveform/notes";
import type { WaveformRecording } from "@/components/audio-ui/waveform/paint-take";
import type { WaveformTracksSettings } from "@/components/audio-ui/waveform/track-settings";
import type { WaveformTrack } from "@/components/audio-ui/waveform/tracks";

/** The most that is heard of an edit at once, in seconds: audio.js's. */
const HEARD = 2;

/** What is heard before the moment held, in seconds, so it comes in its place. */
const LEAD = 0.5;

/** The stretch heard, `[from, to]` in seconds of the sound edited. */
export type Heard = readonly [number, number];

/** The stretch to hear of an edit: the one heard until now while the moment held is in it, so a drag goes on sounding in one place. */
export function stretchOf(
  { range: [start, end], time }: Pick<WaveformAudition, "range" | "time">,
  now: Heard | null
): Heard {
  if (now && time >= now[0] && time < now[1]) {
    return now;
  }
  const from = Math.max(start, time - LEAD);
  return [from, Math.min(end, from + HEARD)];
}

/** What an audition plays through: a sound of its own, as `ScriptSound` is. */
interface AuditionSound {
  pause: () => void;
  play: () => unknown;
  readonly playing: boolean;
  run: () => Promise<unknown>;
  script: string;
  time: number;
}

/**
 * Plays an edit while it is being made, as it will sound, by a sound of its
 * own beside the one edited. One made while another plays takes over where it
 * is, so a level is heard as it moves; one asked while another is being made
 * waits, and only the last of them is.
 */
export function createAudition(
  engine: AuditionSound,
  /** The script of a track with one more edit; `null` for as it is. */
  scriptOf: (edit: WaveformEdit | null, track: string | null) => string
) {
  let stretch: Heard | null = null;
  let asked: { from: number; script: string } | null = null;
  let making = false;
  /** Where the stretch playing begins, for another to begin again. */
  let playing: number | null = null;

  const make = async () => {
    making = true;
    let made: typeof asked = null;
    while (asked && asked !== made) {
      made = asked;
      engine.script = made.script;
      // One at a time: a newer one would drop it, and a drag would stay silent.
      // biome-ignore lint/performance/noAwaitInLoops: see above
      const output = await engine.run();
      if (asked && output && (playing !== made.from || !engine.playing)) {
        playing = made.from;
        engine.time = 0;
        Promise.resolve(engine.play()).catch(() => undefined);
      }
    }
    making = false;
  };
  return {
    play: ({ edit, range, time, track }: WaveformAudition) => {
      stretch = stretchOf({ range, time }, stretch);
      const [from, to] = stretch;
      const at = Number(from.toFixed(6));
      const length = Number((to - from).toFixed(6));
      if (length <= 0) {
        return;
      }
      asked = {
        from,
        script: `${scriptOf(edit, track)}.crop({ at: ${at}, d: ${length} })`,
      };
      if (!making) {
        make().catch(() => {
          making = false;
        });
      }
    },
    stop: () => {
      asked = null;
      playing = null;
      stretch = null;
      engine.pause();
    },
  };
}

/** The processor that hands on each block of the microphone, a copy per channel. */
const TAP_PROCESSOR = "audioui-take-tap";
const TAP = `registerProcessor("${TAP_PROCESSOR}", class extends AudioWorkletProcessor {
  process([input]) {
    if (input?.length) this.port.postMessage(input.map((channel) => channel.slice()));
    return true;
  }
});`;

/** A take as it is once stopped: where it began, its samples at their rate, and the track it goes into. */
export interface Take {
  at: number;
  channels: Float32Array[];
  rate: number;
  track: string | null;
}

/** Room for `more` samples past `length`, twice as much each time it runs out. */
function grown(buffer: Float32Array, length: number, more: number) {
  if (length + more <= buffer.length) {
    return buffer;
  }
  const next = new Float32Array(Math.max(buffer.length * 2, length + more));
  next.set(buffer.subarray(0, length));
  return next;
}

/**
 * Records from the microphone on the page's context, which it never closes:
 * the take as it comes, for the waveform to draw, and its samples once it is
 * stopped.
 */
export function createRecorder({
  context,
}: {
  context: () => AudioContext | null;
}) {
  let recording: WaveformRecording | null = null;
  let stopNow: (() => Take | null) | null = null;
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) {
      listener();
    }
  };
  const start = async (at: number, track: string | null) => {
    const opened = context();
    if (stopNow || !opened) {
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        autoGainControl: false,
        echoCancellation: false,
        noiseSuppression: false,
      },
    });
    const stopStream = () => {
      for (const each of stream.getTracks()) {
        each.stop();
      }
    };
    await opened.resume();
    if (!(await loadWorklet(opened, TAP))) {
      stopStream();
      throw new Error("This page cannot record: it has no audio worklets.");
    }
    const node = new AudioWorkletNode(opened, TAP_PROCESSOR);
    // Pulled by the output, which hears nothing of it.
    const silent = opened.createGain();
    silent.gain.value = 0;
    const input = opened.createMediaStreamSource(stream);
    input.connect(node);
    node.connect(silent).connect(opened.destination);
    let buffers: Float32Array[] = [];
    let length = 0;
    let frame = 0;
    const publish = () => {
      frame = 0;
      recording = {
        at,
        channels: buffers,
        length,
        rate: opened.sampleRate,
        track,
      };
      tell();
    };
    node.port.onmessage = ({ data }: MessageEvent<Float32Array[]>) => {
      const more = data[0]?.length ?? 0;
      buffers = data.map((block, index) => {
        const buffer = grown(
          buffers[index] ?? new Float32Array(opened.sampleRate),
          length,
          more
        );
        buffer.set(block, length);
        return buffer;
      });
      length += more;
      frame ||= requestAnimationFrame(publish);
    };
    publish();
    stopNow = () => {
      cancelAnimationFrame(frame);
      node.port.onmessage = null;
      input.disconnect();
      node.disconnect();
      silent.disconnect();
      stopStream();
      const take = length
        ? {
            at,
            channels: buffers.map((buffer) => buffer.slice(0, length)),
            rate: opened.sampleRate,
            track,
          }
        : null;
      recording = null;
      stopNow = null;
      tell();
      return take;
    };
  };
  return {
    /** The take being recorded, `null` when none is. */
    get: () => recording,
    start,
    /** Stops the take: its samples, or `null` when none came. */
    stop: () => stopNow?.() ?? null,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type Recorder = ReturnType<typeof createRecorder>;

/** What is not a letter or a digit of a name, which a script's names leave out. */
const NOT_A_NAME = /[^a-z0-9]/g;

/** What is set of the tracks, as the page has it: `muted` is told when what is heard changes. */
function createTrackSettings(
  muted: () => void,
  names: () => readonly string[]
) {
  let now: WaveformTracksSettings = {};
  const listeners = new Set<() => void>();
  const heardOf = (settings: WaveformTracksSettings) =>
    names().filter((name) => !settings[name]?.muted);
  return {
    get: () => now,
    set: (next: WaveformTracksSettings) => {
      const other = String(heardOf(next)) !== String(heardOf(now));
      now = next;
      for (const listener of listeners) {
        listener();
      }
      if (other) {
        muted();
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** A track with nothing left in it: it keeps its row. */
const EMPTY = { channels: [new Float32Array(0)], cues: [], pauses: [] };

/** The samples with what the engine finds in them: where its sounds start, and its silences. */
export function listened(
  channels: readonly Float32Array[],
  sampleRate: number,
  length: number
): Audio {
  const pauses = detectSilences(channels, sampleRate);
  const found = [
    ...detectTransients(channels, sampleRate),
    ...pauses.map(([from]) => from),
  ];
  return {
    channels,
    cues: found.sort((a, b) => a - b),
    duration: length / sampleRate,
    pauses,
  };
}

/** The notes of a sound and of each of its tracks, the same while it is. */
const noted = new WeakMap<
  Audio,
  { notes: readonly WaveformNote[]; tracks?: WaveformTrack[] }
>();
/** The notes found in samples, once: a cue put down keeps the samples. */
const heardNotes = new WeakMap<object, readonly WaveformNote[]>();
const notesOfSamples = (
  channels: readonly ArrayLike<number>[],
  rate: number
) => {
  const known = heardNotes.get(channels);
  if (known) {
    return known;
  }
  const found = findNotes(channels, rate);
  heardNotes.set(channels, found);
  return found;
};

/** What a sound reads, as audio.js's status bar says it: its levels, and how its channels sound together. */
export interface SoundReadings {
  /** With two channels, how much louder the left is than the right, in dB (the right louder, under 0); otherwise `null`. */
  balance: number | null;
  /** With two channels, how alike they are, from -1 to 1 (`stereoCorrelation`); otherwise `null`. */
  correlation: number | null;
  /** How far the peak stands over the RMS, in dB. */
  crest: number;
  /** Each channel's RMS level, in dBFS. */
  levels: readonly number[];
  /** Its integrated loudness, in LUFS (BS.1770). */
  loudness: number;
  /** Its loudest sample, in dBFS. */
  peak: number;
  /** Where its loudest sample is, in seconds. */
  peakAt: number;
  /** Its RMS level over every channel, in dBFS. */
  rms: number;
  /** With two channels, how much quieter they are summed to mono, in dB (0 for one sound twice, -3 for two unrelated, -Infinity for one the other inverted); otherwise `null`. */
  summed: number | null;
  /** Its loudest point between the samples too, in dBTP. */
  truePeak: number;
}

/** The level in dB of a mean square. */
const powerDb = (power: number) =>
  power > 0 ? 10 * Math.log10(power) : Number.NEGATIVE_INFINITY;

/** What `channels` at `sampleRate` read: every sample is read, the true peak four times over, so measure it where the page can wait. */
export function readingsOf(
  channels: readonly Float32Array[],
  sampleRate: number
): SoundReadings {
  const { lufs, truePeak } = measureLoudness(channels, sampleRate);
  let loudest = 0;
  let at = 0;
  let power = 0;
  let count = 0;
  for (const channel of channels) {
    for (let index = 0; index < channel.length; index += 1) {
      const sample = channel[index] as number;
      const size = Math.abs(sample);
      if (size > loudest) {
        loudest = size;
        at = index;
      }
      power += sample * sample;
    }
    count += channel.length;
  }
  const peak =
    loudest > 0 ? 20 * Math.log10(loudest) : Number.NEGATIVE_INFINITY;
  const rms = powerDb(power / Math.max(count, 1));
  const levels = channels.map((channel) => rmsDb(channel));
  const [left, right] = channels;
  const stereo =
    channels.length === 2 && left && right ? { left, right } : null;
  let summed: number | null = null;
  if (stereo) {
    let sum = 0;
    let apart = 0;
    for (let index = 0; index < stereo.left.length; index += 1) {
      const l = stereo.left[index] as number;
      const r = (stereo.right[index] ?? 0) as number;
      sum += ((l + r) / 2) ** 2;
      apart += (l * l + r * r) / 2;
    }
    summed = apart > 0 ? powerDb(sum / apart) : 0;
  }
  return {
    balance: stereo ? (levels[0] ?? 0) - (levels[1] ?? 0) : null,
    correlation: stereo ? stereoCorrelation(stereo.left, stereo.right) : null,
    crest: peak - rms,
    levels,
    loudness: lufs,
    peak,
    peakAt: at / sampleRate,
    rms,
    summed,
    truePeak,
  };
}

/** The notes of a sound, the notes view's alone: they are found only once it is shown, a pYIN pass a track. */
export function notesIn(audio: Audio, view: WaveformViewKind) {
  if (view !== "notes") {
    return { notes: undefined, tracks: audio.tracks };
  }
  const known = noted.get(audio);
  if (known) {
    return known;
  }
  // Every track is at the sound's rate.
  const rate =
    (audio.channels[0]?.length ?? 0) / Math.max(audio.duration, 1e-9);
  const found = {
    notes: notesOfSamples(audio.channels, rate),
    tracks: audio.tracks?.map((track) => ({
      ...track,
      notes: notesOfSamples(track.channels, rate),
    })),
  };
  noted.set(audio, found);
  return found;
}

export interface Sound {
  /** Takes an edit made by `source`, an agent or a hand, the waveform's or a process of a stretch: it is made, and marked over the sound. */
  ask: (edit: AskedEdit, source: string) => void;
  /** Plays an edit as it is being made, until `null`: of the track edited alone. What played waits, and goes on after. */
  audition: (heard: WaveformAudition | null) => void;
  /** Whether an edit being made is heard. */
  auditionBy: (on: boolean) => void;
  /**
   * Plays the sound before its edits, at the loudness of the sound after
   * them (BS.1770), as audio.js's Before does: what plays and what is drawn
   * until the next `edit`, which hears them again. Gives it with the gain it
   * took, in dB; `null` with no edit, for a mix of tracks, or when another
   * edit was asked meanwhile.
   */
  compare: () => Promise<{ audio: Audio; gain: number } | null>;
  /** Keeps what was copied as it sounds now, for the pastes to come. */
  copied: (clip: WaveformClip | null) => void;
  /** Lets go of what it plays through; the context stays the page's. */
  dispose: () => void;
  /** Makes the edits given, all of them from the sound as it was: what plays is that from then on. `null` when others were asked since. */
  edit: (edits: readonly MadeEdit[]) => Promise<Audio | null>;
  /** The edits asked of it, which `edit` makes. */
  edits: Edits;
  /** The track the waveform edits, which a take goes into. */
  editTrack: (name: string) => void;
  /** The marks over the sound. */
  guides: Guides;
  /** Takes other markers: those an edit took along are its own already. */
  mark: (
    markers: readonly WaveformMarker[],
    details: { reason: string; source?: string }
  ) => void;
  /** What plays: audio.js's sound of the script, as a player. */
  player: Player;
  /** Marks what the step at `index` of the edits sets, over the sound as it is; `null`, or a step not there, takes the marks off. */
  point: (index: number | null) => boolean;
  /** The sound's samples, once audio.js has made it: what the waveform draws. */
  ready: Promise<Audio | null>;
  /** Records a take from the microphone at the playhead, into the track edited, the others playing; again, stops it and makes it an edit. */
  record: () => Promise<void>;
  /** The take being recorded, for the waveform to draw. */
  recorder: Recorder;
  /** Plays the moment at `time` for as long as it is held, until `null`: of the track named alone, its band alone. What played waits, and goes on after. */
  scrub: (time: number | null, heard: ScrubDetails) => void;
  /** How a moment is heard; `null` for not at all. */
  scrubBy: (method: ScrubMethod | null) => void;
  /** What is set of each track: its height, its colour, whether it is heard. */
  settings: ReturnType<typeof createTrackSettings>;
}

/**
 * A sound to edit, as audio.js makes it from a script: `alone`, or with
 * `several` the mix of `tracks`, a row each, the files they open taken from
 * `sources` (made when the sound is first made). Each edit asked rewrites the
 * script and audio.js makes it again; it plays on the page's context, which
 * it never closes, with what a held caret plays, an edit heard as it is made,
 * and takes from the microphone.
 */
export function createSound({
  alone,
  context,
  several = false,
  sources: sourcesOf,
  tracks: given = {},
}: {
  /** The sound's script with no tracks: `audio('chime.wav')`. */
  alone: string;
  /** The page's context, which it plays, scrubs and records on. */
  context: () => AudioContext | null;
  /** Whether it is the mix of `tracks`, a row each. */
  several?: boolean;
  /** The files its scripts open by name, made once the sound is first made. */
  sources: () => Record<string, SoundSamples>;
  /** The sounds of the mix, by name, and the script of each; none for a sound alone. */
  tracks?: Readonly<Record<string, string>>;
}): Sound {
  const edits = createEdits();
  const guides = createGuides(edits);
  const mark: Sound["mark"] = (markers, { reason, source }) => {
    if (reason !== "edit") {
      edits.mark(markers, source);
    }
  };
  /** The files the scripts open: the given ones, then each take. */
  const sources: Record<string, SoundSamples> = {};
  /** The script of a track with its edits made, or of the sound alone. */
  const scriptOf = (made: readonly MadeEdit[], track: string | null) =>
    edited(tracksIn(given, made)[track ?? ""] ?? alone, made, track);
  /** A script of audio.js that plays each of the tracks beside the others, but for those muted. */
  const mixOf = (made: readonly MadeEdit[], set: WaveformTracksSettings) =>
    Object.entries(tracksIn(given, made))
      .map(
        ([name, code]) =>
          `const ${name.toLowerCase().replace(NOT_A_NAME, "")} = ${edited(code, made, name)}${set[name]?.muted ? ".gain(-200)" : ""}`
      )
      .join("\n");
  const sound = new ScriptSound({ context, sources });
  const player = playerOf(sound);
  const known = new Map<string, WaveformTrack>();
  /** Each sound of the mix as a track: made alone, since the mix gives one sound; one whose script is in `known` is not made again. */
  const tracksOf = async (made: readonly MadeEdit[]) => {
    const rows: WaveformTrack[] = [];
    for (const [name, code] of Object.entries(tracksIn(given, made))) {
      const script = edited(code, made, name);
      const same = known.get(script);
      const gainLine = gainLineOf(made, name);
      if (same) {
        rows.push({ ...same, gainLine });
        continue;
      }
      // One at a time: each is a whole render.
      // biome-ignore lint/performance/noAwaitInLoops: see above
      const output = await renderScript(script, sources).catch(() => null);
      let audio: Omit<Audio, "duration"> | null = null;
      if (output?.length) {
        audio = listened(output.channels, output.sampleRate, output.length);
      } else if (output) {
        audio = EMPTY;
      }
      if (audio) {
        const cues = cuesWith(audio.cues, made, name);
        const track = { ...audio, cues, name };
        known.set(script, track);
        rows.push({ ...track, gainLine });
      }
    }
    return rows;
  };
  let asked: readonly MadeEdit[] = [];
  /** The sound as it was last made: what a moment is heard of. */
  let now: Audio | null = null;
  const settings = createTrackSettings(
    () => {
      sound.script = mixOf(asked, settings.get());
    },
    () => Object.keys(tracksIn(given, asked))
  );
  const edit = async (all: readonly MadeEdit[]) => {
    asked = all;
    sound.script = several ? mixOf(all, settings.get()) : scriptOf(all, null);
    const output = await sound.run();
    const audio =
      output && listened(output.channels, output.sampleRate, output.length);
    const made =
      audio && several
        ? { ...audio, tracks: await tracksOf(all) }
        : audio && {
            ...audio,
            cues: cuesWith(audio.cues, all, null),
            gainLine: gainLineOf(all, null),
          };
    if (asked === all) {
      now = made;
      return made;
    }
    return null;
  };
  const voice = createScrub({ context });
  let method: ScrubMethod | null = "hybrid";
  let resumes = false;
  /** What plays waits for what is heard by hand. */
  const hold = () => {
    if (player.playing) {
      resumes = true;
      player.pause();
    }
  };
  const letGo = () => {
    if (resumes) {
      resumes = false;
      player.play();
    }
  };
  const scrub = (time: number | null, { band, track }: ScrubDetails) => {
    if (time === null) {
      voice.stop();
      letGo();
      return;
    }
    const channels =
      now?.tracks?.find(({ name }) => name === track)?.channels ??
      now?.channels;
    if (!(method && now && channels)) {
      return;
    }
    hold();
    const sampleRate = (now.channels[0]?.length ?? 0) / now.duration;
    voice
      .play({ channels, sampleRate }, time, method, band)
      .catch(() => undefined);
  };
  const drafted = new ScriptSound({ context, sources });
  const draft = createAudition(drafted, (next, track) =>
    scriptOf(next ? [...asked, next] : asked, track)
  );
  let auditions = true;
  /** Where a track ends, in seconds. */
  const endOf = (name: string) => {
    const track = now?.tracks?.find((each) => each.name === name);
    const whole = now?.channels[0]?.length;
    return now && track && whole
      ? ((track.channels[0]?.length ?? 0) * now.duration) / whole
      : 0;
  };
  /** How far `time` is past the end of a track shorter than the others. */
  const silenceTo = (time: number, name: string | null) => {
    const track = now?.tracks?.find((each) => each.name === name);
    const whole = now?.channels[0]?.length;
    return now && track && whole
      ? Math.max(
          0,
          time - ((track.channels[0]?.length ?? 0) * now.duration) / whole
        )
      : 0;
  };
  /** A stretch carried into another track, or a new one under the last, with what it takes of the sound as it is now. */
  const carriedOf = (
    next: Extract<WaveformEdit, { type: "move" }>
  ): MadeEdit => {
    const all = edits.get();
    const name =
      next.into ?? `Track ${Object.keys(tracksIn(given, all)).length + 1}`;
    const length = next.range[1] - next.range[0];
    const made = next.into === null;
    return {
      ...next,
      into: name,
      made,
      silence: made ? 0 : silenceTo(next.to, name),
      sound: clipOf(
        { ranges: [next.range], track: next.track },
        scriptOf(all, next.track)
      ),
      under: made ? 0 : Math.max(0, Math.min(length, endOf(name) - next.to)),
    };
  };
  const recorder = createRecorder({ context });
  let takes = 0;
  /** A take stopped, as an edit: a file of its own the script opens, over what was there, and past the end of a shorter track or sound. */
  const recorded = ({ at, channels, rate, track }: Take) => {
    const length = (channels[0]?.length ?? 0) / rate;
    const end = track === null ? (now?.duration ?? 0) : endOf(track);
    takes += 1;
    const file = `take-${takes}.wav`;
    sources[file] = { channels, sampleRate: rate };
    edits.add(
      {
        range: [at, at + length],
        silence: Math.max(0, at - end),
        sound: `audio('${file}')`,
        track,
        type: "record",
        under: Math.max(0, Math.min(length, end - at)),
      },
      now?.duration
    );
  };
  let editedTrack: string | null = null;
  const record = async () => {
    const track = several
      ? (editedTrack ?? Object.keys(given)[0] ?? null)
      : null;
    if (recorder.get()) {
      player.pause();
      const take = recorder.stop();
      if (take) {
        recorded(take);
      }
      return;
    }
    await recorder.start(player.time, track);
    player.play();
  };
  /** What was copied, as a script. */
  let clip = "";
  const audition = (next: WaveformAudition | null) => {
    if (!next) {
      draft.stop();
      letGo();
    } else if (auditions) {
      hold();
      draft.play(next);
    }
  };
  const ready = (async () => {
    // The page paints first: making the files and the sound takes a moment.
    await new Promise((resolve) => setTimeout(resolve, 0));
    Object.assign(sources, sourcesOf());
    return await edit(asked);
  })();
  return {
    ask: (next, source) => {
      const before = now;
      const carried = next.type === "move" && next.into !== undefined;
      const pasted =
        next.type === "paste"
          ? {
              ...next,
              silence: silenceTo(next.range[1], next.track),
              sound: clip,
            }
          : next;
      edits.add(
        carried && next.type === "move" ? carriedOf(next) : pasted,
        before?.duration,
        source
      );
      guides.mark(next, source, before);
    },
    audition,
    auditionBy: (on) => {
      auditions = on;
    },
    compare: async () => {
      const all = asked;
      const after = now;
      if (several || !after?.duration || all.length === 0) {
        return null;
      }
      const output = await renderScript(scriptOf([], null), sources).catch(
        () => null
      );
      if (!output?.length || asked !== all) {
        return null;
      }
      const rate = (after.channels[0]?.length ?? 0) / after.duration;
      const heard = measureLoudness(after.channels, rate).lufs;
      const was = measureLoudness(output.channels, output.sampleRate).lufs;
      const gain =
        Number.isFinite(heard) && Number.isFinite(was)
          ? Math.round((heard - was) * 10) / 10
          : 0;
      const range = [0, output.length / output.sampleRate] as const;
      const audio = await edit(
        gain ? [{ db: gain, range, track: null, type: "gain" }] : []
      );
      return audio && { audio, gain };
    },
    copied: (next) => {
      clip = next ? clipOf(next, scriptOf(edits.get(), next.track)) : "";
    },
    dispose: () => {
      voice.remove();
      audition(null);
      recorder.stop();
      drafted.dispose();
      sound.dispose();
    },
    edit,
    edits,
    editTrack: (name) => {
      editedTrack = name;
    },
    guides,
    mark,
    player,
    point: (index) => {
      const step = index === null ? undefined : edits.get()[index];
      if (!step) {
        guides.clear();
        return false;
      }
      guides.show(step, now);
      return true;
    },
    ready,
    record,
    recorder,
    scrub,
    scrubBy: (next) => {
      method = next;
    },
    settings,
  };
}