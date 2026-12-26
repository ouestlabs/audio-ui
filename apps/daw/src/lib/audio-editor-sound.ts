import {
  detectTransients,
  detectTransientsPaced,
} from "@/lib/engine/analysis/beat";
import { rmsDb } from "@/lib/engine/analysis/level";
import { measureLoudness } from "@/lib/engine/analysis/loudness";
import { findNotes } from "@/lib/engine/analysis/notes";
import { detectSilences } from "@/lib/engine/analysis/silence";
import { stereoCorrelation } from "@/lib/engine/analysis/stereo";
import { decodeAudioChannels } from "@/lib/engine/files";
import { createScrub, type ScrubMethod } from "@/lib/engine/scrub";
import {
  adoptStep,
  differenceOf,
  isChain,
  loadAudio,
  plannedOf,
  readScript,
  renderScript,
  ScriptSound,
  type SlowStep,
  type SoundChain,
  type SoundLevels,
  type SoundOutput,
  type SoundSamples,
  type SoundStatement,
  type SoundStep,
} from "@/lib/engine/sound";
import { loadWorklet } from "@/lib/engine/worklet";
import type { ModelCallResult, ModelChange, Source } from "@/lib/models/model";
import { type Player, playerOf } from "@/lib/models/player";
import {
  type AskedEdit,
  type Audio,
  type Cues,
  clipOf,
  createCues,
  createGuides,
  cuesWarped,
  type Guides,
  gainLineIn,
  LISTED_EDITS,
  linePointsOf,
  type MadeEdit,
  markedBy,
  markersOf,
  PLANNED_CALLS,
  retimingOf,
  soundSource,
  stepEditOf,
  stepGuides,
  stepOf,
  takeAt,
  wordsOfEdit,
} from "@/lib/audio-editor";
import {
  createScriptDocument,
  type PageSelection,
  type ScriptDocument,
  type StepOrigin,
  type TextChange,
  writeChain,
  writeValue,
} from "@/lib/script-document";
import type {
  ScrubDetails,
  WaveformAudition,
} from "@/components/audio-ui/waveform/audition";
import type { WaveformClip } from "@/components/audio-ui/waveform/clip";
import type { WaveformEdit } from "@/components/audio-ui/waveform/edits";
import { peakIn } from "@/components/audio-ui/waveform/guides";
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

/** The processor that hands on each block of the microphone, a copy per channel, after the context's time its first one came at. Told anything, it ends, so its node can go. */
const TAP_PROCESSOR = "audioui-take-tap";
const TAP = `registerProcessor("${TAP_PROCESSOR}", class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.open = true;
    this.port.onmessage = () => {
      this.open = false;
    };
  }
  process([input]) {
    if (this.open && input?.length) {
      if (!this.began) {
        this.began = true;
        this.port.postMessage(currentTime);
      }
      this.port.postMessage(input.map((channel) => channel.slice()));
    }
    return this.open;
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

/** The context's time of what its speakers play now, as audio.js reads it for the time of a sound. */
function spokenAt(context: AudioContext) {
  const { contextTime = 0, performanceTime = 0 } =
    context.getOutputTimestamp?.() ?? {};
  return contextTime > 0 && performanceTime > 0
    ? contextTime + (performance.now() - performanceTime) / 1000
    : context.currentTime - outputLatencyOf(context);
}
/** How long what a context plays takes to be heard, in seconds, where the browser says. */
const outputLatencyOf = (context: AudioContext) =>
  context.outputLatency || context.baseLatency || 0;

/** Opens the microphone on `opened`, each block of it handed to `port`, as late as its `latency` says, in seconds. Refused with why it cannot be, nothing left open. */
async function openMicrophone(opened: AudioContext) {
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
  try {
    await opened.resume();
    if (!(await loadWorklet(opened, TAP))) {
      throw new Error("This page cannot record: it has no audio worklets.");
    }
  } catch (error) {
    stopStream();
    throw error;
  }
  const node = new AudioWorkletNode(opened, TAP_PROCESSOR);
  // Pulled by the output, which hears nothing of it.
  const silent = opened.createGain();
  silent.gain.value = 0;
  const input = opened.createMediaStreamSource(stream);
  input.connect(node);
  node.connect(silent).connect(opened.destination);
  const { latency = 0 } = (stream.getTracks()[0]?.getSettings() ?? {}) as {
    latency?: number;
  };
  return {
    close: () => {
      node.port.onmessage = null;
      // A processor that runs on keeps its node, however disconnected.
      node.port.postMessage("close");
      input.disconnect();
      node.disconnect();
      silent.disconnect();
      stopStream();
    },
    latency,
    port: node.port,
  };
}

/** What a recorder is doing, from the microphone asked for to the take stopped. */
type RecorderRun =
  /** The browser asks for the microphone: one that comes once the run is over closes at once. */
  | { kind: "starting" }
  | {
      kind: "recording";
      /** Closes the microphone and gives the take, `null` when no sample came. */
      stop: () => Take | null;
      /** The take so far, as the waveform draws it. */
      take: WaveformRecording;
    };

/**
 * Records from the microphone on the page's context, which it never closes:
 * the take as it comes, for the waveform to draw, and its samples once it is
 * stopped. Made beside a sound that plays from its place, the take begins with
 * what was heard there: what came before, while the sound started and by the
 * latencies of the speakers and of the microphone, is left out. One
 * microphone at a time: stopped while the browser still asks for it, the one
 * that comes closes at once.
 */
export function createRecorder({
  context,
  heard,
}: {
  context: () => AudioContext | null;
  /** The second of the sound heard now, `null` while none plays. */
  heard: () => number | null;
}) {
  /** What it is doing, nothing while it does not record. */
  let run: RecorderRun | undefined;
  const listeners = new Set<() => void>();
  const turn = (next: RecorderRun | undefined) => {
    run = next;
    for (const listener of listeners) {
      listener();
    }
  };
  const start = async (
    place: () => { at: number; track: string | null }
  ): Promise<boolean> => {
    const opened = context();
    if (run || !opened) {
      return false;
    }
    const starting: RecorderRun = { kind: "starting" };
    turn(starting);
    const microphone = await openMicrophone(opened).catch((error) => {
      if (run === starting) {
        turn(undefined);
        throw error;
      }
      // Stopped meanwhile: no one waits for it.
      return null;
    });
    if (!microphone || run !== starting) {
      microphone?.close();
      return false;
    }
    const where = { ...place(), rate: opened.sampleRate };
    let buffers: Float32Array[] = [];
    let length = 0;
    let frame = 0;
    /** The context's time its first sample came at. */
    let began: number | undefined;
    /** The samples that came before what was heard at its place, still to leave out: none known until the sound plays. */
    let early: number | undefined;
    const align = () => {
      const now = heard();
      if (
        early === undefined &&
        began !== undefined &&
        now !== null &&
        now > where.at
      ) {
        // When its place left for the speakers, then what it took to be heard and to come back.
        const left = spokenAt(opened) - (now - where.at);
        const came = left + outputLatencyOf(opened) + microphone.latency;
        early = Math.max(0, Math.round((came - began) * where.rate));
      }
      const gone = Math.min(early ?? 0, length);
      if (early && gone > 0) {
        for (const buffer of buffers) {
          buffer.copyWithin(0, gone, length);
        }
        length -= gone;
        early -= gone;
      }
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      microphone.close();
      return length
        ? {
            ...where,
            channels: buffers.map((buffer) => buffer.slice(0, length)),
          }
        : null;
    };
    const publish = () => {
      frame = 0;
      align();
      turn({
        kind: "recording",
        stop,
        take: { ...where, channels: buffers, length },
      });
    };
    microphone.port.onmessage = ({
      data,
    }: MessageEvent<Float32Array[] | number>) => {
      if (typeof data === "number") {
        began = data;
        return;
      }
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
    return true;
  };
  return {
    /** The take being recorded, `null` when none is. */
    get: () => (run?.kind === "recording" ? run.take : null),
    /** What it is doing: idle, starting while the browser asks for the microphone, or recording. */
    phase: () => run?.kind ?? "idle",
    /** Asks for the microphone and records from it, at the `place` it gives as the microphone opens. Whether it does: not where it already records, or was stopped meanwhile. Refused with why the microphone cannot be opened. */
    start,
    /** Stops the take: its samples, or `null` when none came. The browser still asking, the microphone is given up. */
    stop: () => {
      if (!run) {
        return null;
      }
      const take = run.kind === "recording" ? run.stop() : null;
      turn(undefined);
      return take;
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type Recorder = ReturnType<typeof createRecorder>;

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

/** The samples with what the engine finds in them, `transients` the moments its sounds start: its silences, found in the blocks `levels` measured where they cover it. */
function heardIn(
  channels: readonly Float32Array[],
  sampleRate: number,
  length: number,
  levels: SoundLevels | undefined,
  transients: readonly number[]
): Audio {
  const blocks = levels?.blocks;
  const pauses = detectSilences(channels, sampleRate, {
    blocks:
      blocks && blocks.peaks.length * blocks.size >= length
        ? blocks
        : undefined,
  });
  return {
    channels,
    cues: [...transients, ...pauses.map(([from]) => from)].sort(
      (a, b) => a - b
    ),
    duration: length / sampleRate,
    ...(levels && { levels }),
    pauses,
  };
}

/** The samples with what the engine finds in them: where its sounds start, and its silences. */
export function listened(
  channels: readonly Float32Array[],
  sampleRate: number,
  length: number,
  levels?: SoundLevels
): Audio {
  return heardIn(
    channels,
    sampleRate,
    length,
    levels,
    detectTransients(channels, sampleRate)
  );
}

/** What `listened` finds in a script's output, its transients read a part at a time, the page taking its turns: `null` once `going()` says to stop. */
async function listenedPaced(
  { channels, length, levels, sampleRate }: SoundOutput,
  going: () => boolean
) {
  const transients = await detectTransientsPaced(channels, sampleRate, going);
  return (
    transients && heardIn(channels, sampleRate, length, levels, transients)
  );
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
  /** Its loudest point between the samples too, in dBTP; `null` while it is read. */
  truePeak: number | null;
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

/** The power of a level in dB. */
const powerOf = (db: number) => 10 ** (db / 10);

/** What a sound reads from its `levels`, as the engine measured them as it made it, with its `truePeak` where it has been read: none of its samples is read again. */
export function readingsFromLevels(
  levels: SoundLevels,
  truePeak: number | null
): SoundReadings {
  const [left, right] = levels.levels;
  const stereo =
    levels.levels.length === 2 && left !== undefined && right !== undefined
      ? { left, right }
      : null;
  let summed: number | null = null;
  if (stereo) {
    // Summed to mono, the mean square is that of the channels apart and half what they share.
    const apart = (powerOf(stereo.left) + powerOf(stereo.right)) / 2;
    const shared =
      (levels.correlation ?? 0) *
      Math.sqrt(powerOf(stereo.left) * powerOf(stereo.right));
    summed = apart > 0 ? powerDb((apart + shared) / 2 / apart) : 0;
  }
  return {
    balance: stereo ? stereo.left - stereo.right : null,
    correlation: stereo
      ? Math.max(-1, Math.min(1, levels.correlation ?? 0))
      : null,
    crest: levels.peak - levels.rms,
    levels: levels.levels,
    loudness: levels.loudness,
    peak: levels.peak,
    peakAt: levels.peakAt,
    rms: levels.rms,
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

/** What a sound plays and shows: what its script makes; or in its place, raised by `gain` dB to be heard, the sound before its edits, or what the step at `index` changes, alone, `level` dB at its peak. */
export type Hearing =
  | { kind: "script" }
  | { audio: Audio; gain: number; kind: "before" }
  | {
      audio: Audio;
      gain: number;
      index: number;
      kind: "difference";
      level: number;
    };

/** What a sound is asked to play: what its script makes, the sound before its edits, or what a step changes, by its index. */
export type HearingAsked = "before" | "script" | number;

export interface Sound {
  /** Writes an edit asked by `source`, an agent or a hand, the waveform's or a process of a stretch, into the script, one step: the markers carried along in it, and the edit marked over the sound. Refused, with why, where its times are not the script's: at a moment of the sound before its edits, once an edit moved it in time. */
  ask: (edit: AskedEdit, source: string) => ModelCallResult;
  /** Plays an edit as it is being made, until `null`: of the track edited alone. What played waits, and goes on after. */
  audition: (heard: WaveformAudition | null) => void;
  /** Whether an edit being made is heard. */
  auditionBy: (on: boolean) => void;
  /**
   * Plays the sound before its edits, at the loudness of the sound after
   * them (BS.1770), as audio.js's Before does: the script it was opened from,
   * in what plays and what is drawn until the next `run`, which hears the
   * script again. Gives it with the gain it took, in dB; `null` with no edit,
   * for a mix of tracks, or when the script changed or something else was
   * asked meanwhile.
   */
  compare: () => Promise<{ audio: Audio; gain: number } | null>;
  /** Keeps what was copied as it sounds now, for the pastes to come. */
  copied: (clip: WaveformClip | null) => void;
  /** The cues put and taken off by hand, each change a step of the script's history. They change no sound. */
  cues: Cues;
  /**
   * Plays what the step at `index` of the chain edited changes, alone: the
   * sound after it less the sound before it, from what was kept of each, in
   * what plays and what is drawn until the next `run`, raised to be heard
   * where it is quiet, the script unchanged. Gives its peak, in dB, and the
   * gain it is heard with; or why there is none: a step bypassed, one that
   * moves the sound in time or pitch, one that changes its length or its
   * channels, a mix of tracks; `""` when something else was asked meanwhile.
   */
  difference: (
    index: number
  ) => Promise<{ audio: Audio; gain: number; level: number } | { why: string }>;
  /** Lets go of what it plays through; the context stays the page's. */
  dispose: () => void;
  /** The script, all there is of the sound's edits: each edit asked is written into it, and the sound is what it makes. */
  document: ScriptDocument;
  /** The track the waveform edits, which a take goes into and the script writes. */
  editTrack: (name: string) => void;
  /** What went wrong the last time the script was made, audio.js's error; `""` when it was made. */
  error: () => string;
  /** The names of the files the script may open, those given and each kept since. */
  files: () => readonly string[];
  /** Plays the script as it is now where it plays, at once, as audio.js renders it just ahead of it, before it is made: a setting dragged is heard as it moves, a little after each change and always its last (`ScriptSound.follow`). Nothing for several sounds, or where a step ahead needs the whole sound: that is heard once it is made. */
  follow: () => void;
  /** Whether the page froze at the last visit as it was making the sound, a step too long for it: the sound opens as it was before that change, which redo makes again. */
  readonly frozen: boolean;
  /** The marks over the sound. */
  guides: Guides;
  /** What plays and is drawn: the script's sound, or in its place the one `compare` or `difference` made, until `run` makes the script again. */
  hearing: {
    /** What was asked last, which plays once it is made: what the buttons that ask for it show. */
    asked: () => HearingAsked;
    get: () => Hearing;
    /** The sound as the script last made it, whatever plays: what a file saved holds. `null` until it is made. */
    made: () => Audio | null;
    subscribe: (listener: () => void) => () => void;
  };
  /**
   * Shows what the step at `index` of the chain edited does, as audio.js's
   * editor shows a step whose settings are open: the sound before it,
   * drawn and read (`inspection`), and the marks of what it does over it
   * (`stepGuides`), made again as its settings change. What plays stays
   * the script's. The step is followed as the script changes around it, and
   * gone, it is inspected no more. `null` shows the sound as it is again.
   */
  inspect: (index: number | null) => void;
  /** The sound before the step inspected, to draw and read in place of the sound: `null` while none is, before it is made, or for several sounds. */
  inspection: {
    get: () => Audio | null;
    /** The step inspected, by its place among the steps as they are now: `null` for none. */
    step: () => number | null;
    subscribe: (listener: () => void) => () => void;
  };
  /** A link that opens the script as it is now: its `hash`, for the end of the page's address, and the files of the person's own the script opens, which a link does not carry. */
  link: () => Promise<{ hash: string; leftOut: readonly string[] }>;
  /** How much of the script is made, from 0 to 1, while `run` makes it: `null` while none does. */
  making: {
    get: () => number | null;
    subscribe: (listener: () => void) => () => void;
  };
  /** Takes the markers as the waveform gives them, a step of the script: one put is a `mark()` step at the end, one taken away its step gone, one moved or named its step written again, or at the end where an edit comes after it. Those an edit took along are audio.js's already. Refused as an edit is, where their times are not the script's. */
  mark: (
    markers: readonly WaveformMarker[],
    details: { reason: string; source?: string }
  ) => ModelCallResult;
  /** The markers shown: where audio.js placed the `mark()` steps at the last run, or as the waveform just gave them, till the script is made again. */
  markers: {
    get: () => readonly WaveformMarker[];
    subscribe: (listener: () => void) => () => void;
  };
  /** Opens another sound, one step of the script's history, `source`'s: a file by its samples, kept by name for the session, or a script (an empty sound, a generator). Undo brings back the sound before, its edits and its cues. */
  open: (
    sound: { file?: OpenedFile; name: string; script?: string },
    source?: Source
  ) => void;
  /** The sound opened: its name, shown and saved under, and the script it was opened from, which Before plays. A step of the history. */
  opened: {
    get: () => OpenedSound;
    subscribe: (listener: () => void) => () => void;
  };
  /** Opens the script a link's `hash` carries (`link`), one step of the history, as `open` opens one: the files it opens that the page has not, or `null` where the hash carries no script that reads. */
  openLink: (
    hash: string,
    source?: Source
  ) => Promise<readonly string[] | null>;
  /** What plays: audio.js's sound of the script, as a player. */
  player: Player;
  /** Marks what the step at `index` of the script sets, over the sound as it is; `null`, or a step not there, takes the marks off. */
  point: (index: number | null) => boolean;
  /** The sound's samples, once audio.js has made it: what the waveform draws. */
  ready: Promise<Audio | null>;
  /** Records a take from the microphone at the playhead, into the track edited, the others playing; again, stops it and writes it into the script (`take`), or gives the microphone up where the browser still asks for it. */
  record: () => Promise<void>;
  /** The take being recorded, for the waveform to draw, and its `phase`, for the record button. */
  recorder: Recorder;
  /** Makes the script as it is now: what plays is that from then on. `null` while it does not read, or when it changed again meanwhile. */
  run: () => Promise<Audio | null>;
  /** Plays the moment at `time` for as long as it is held, until `null`: of the track named alone, its band alone. What played waits, and goes on after. */
  scrub: (time: number | null, heard: ScrubDetails) => void;
  /** How a moment is heard; `null` for not at all. */
  scrubBy: (method: ScrubMethod | null) => void;
  /** What is set of each track: its height, its colour, whether it is heard, kept by its name. */
  settings: ReturnType<typeof createTrackSettings>;
  /** Writes a take into the script, one step: its file kept for the session, written over its place in its track (`write(audio('take-1.wav'), { at })`), the sound longer where it runs past its end. The takes of one place stand side by side, the last heard, the others turned off. */
  take: (take: Take) => void;
  /** The files that could not be kept for the next visit, where it is kept between visits (`keepAs`): the browser's storage full, or refused. */
  unkept: {
    get: () => readonly string[];
    subscribe: (listener: () => void) => () => void;
  };
}

/** A sound an editor opened: its name, shown and saved under, and the script it was opened from. */
export interface OpenedSound {
  name: string;
  script: string;
}

/** A file opened: its name and its samples, which the editor keeps for the session. */
export interface OpenedFile {
  name: string;
  samples: SoundSamples;
}

/** The sound opened, a model the script's history tracks beside it: undo brings back the one before. */
function createOpened(first: OpenedSound) {
  let value = first;
  const listeners = new Set<(change: ModelChange) => void>();
  return {
    get: () => value,
    id: "opened",
    label: "Sound",
    set: (next: unknown, origin: { reason: string; source: Source }) => {
      const previous = value;
      value = next as OpenedSound;
      for (const listener of listeners) {
        listener({
          ...origin,
          gesture: false,
          previous,
          type: "change",
          value,
        });
        listener({ ...origin, previous, type: "commit", value });
      }
      return { ok: true };
    },
    subscribe: (listener: (change: ModelChange) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** What a link's hash starts with, before the script it carries. */
const LINK = "#script=";
/** The most a link's script holds, in bytes: someone else's link is read within it. */
const LINK_MOST = 2 ** 16;
/** The characters of base64 an address writes otherwise, and those it writes them as. */
const BASE64_ONLY = /[+/=]/g;
const BASE64URL_ONLY = /[-_]/g;

/** `bytes` in base64url, as an address carries them. */
function base64urlOf(bytes: Uint8Array) {
  let binary = "";
  for (let at = 0; at < bytes.length; at += 2 ** 15) {
    binary += String.fromCharCode(...bytes.subarray(at, at + 2 ** 15));
  }
  return btoa(binary).replace(BASE64_ONLY, (character) => {
    if (character === "+") {
      return "-";
    }
    return character === "/" ? "_" : "";
  });
}

/** The bytes base64url `text` carries. */
const bytesOfBase64url = (text: string) =>
  Uint8Array.from(
    atob(
      text.replace(BASE64URL_ONLY, (character) =>
        character === "-" ? "+" : "/"
      )
    ),
    (character) => character.charCodeAt(0)
  );

/** `bytes` through `stream`, read to its end: `null` past `most` bytes, the rest let go. */
async function through(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
  most = Number.POSITIVE_INFINITY
) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  const readOn = async (): Promise<Uint8Array | null> => {
    const { done, value } = await reader.read();
    if (done) {
      const whole = new Uint8Array(size);
      let at = 0;
      for (const part of parts) {
        whole.set(part, at);
        at += part.length;
      }
      return whole;
    }
    size += value.length;
    if (size > most) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
    return readOn();
  };
  return await readOn();
}

/** The hash of a link that carries `script`, for the end of a page's address: the script compressed (deflate), in base64url, as `scriptOfLink` reads it back. */
export async function linkOfScript(script: string) {
  const packed = await through(
    new TextEncoder().encode(script),
    new CompressionStream("deflate-raw")
  );
  return `${LINK}${base64urlOf(packed ?? new Uint8Array())}`;
}

/**
 * The script a link's `hash` carries, as `linkOfScript` writes it: `null`
 * where it carries none, more than 64 KiB of one, or one that does not
 * read. It is read, never run: what it opens and calls goes through the
 * script's reader, as what is typed does.
 */
export async function scriptOfLink(hash: string) {
  if (!hash.startsWith(LINK)) {
    return null;
  }
  try {
    const bytes = await through(
      bytesOfBase64url(hash.slice(LINK.length)),
      new DecompressionStream("deflate-raw"),
      LINK_MOST
    );
    if (!bytes) {
      return null;
    }
    const script = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    readScript(script);
    return script;
  } catch {
    return null;
  }
}

/** The names of the files `value` opens: a chain's, and those of the chains its calls take. */
function namesIn(value: unknown, into = new Set<string>()): Set<string> {
  if (isChain(value)) {
    if (typeof value.source === "string") {
      into.add(value.source);
    }
    for (const { args } of value.calls) {
      namesIn(args, into);
    }
  } else if (typeof value === "object" && value !== null) {
    for (const each of Object.values(value)) {
      namesIn(each, into);
    }
  }
  return into;
}

/** Where sounds are kept between visits: the page's storage holds each one's script, audio.js's store of sounds its files. */
const VISITS = "audio-ui-audio-editor";

/** How often a page says it is still making its sound, in milliseconds. */
const BEAT = 1000;
/** How long after it last said so a page that was making its sound is taken to have frozen, in milliseconds: till then another page of the site may be making it. */
const SILENT = 3000;

/** A sound as a visit keeps it: what it was opened from, which Before plays, and its script. */
interface KeptSound {
  opened: OpenedSound;
  script: string;
}

/** What a sound kept between visits leaves for the next one, as the visit left it. */
interface Visit extends KeptSound {
  /** The files kept, by name, each with its sample rate. */
  files: Record<string, number>;
  /** The sound as it was last made to its end. */
  made?: KeptSound;
  /** The script the page was making, and when it last said so, by its clock: left there by a page that froze as it did. */
  making?: { at: number; script: string };
  /** The steps of that sound that took long, by the file that keeps what each came to: it is made again from there. */
  steps?: Record<string, SlowStep & { sampleRate: number }>;
}

const isKept = <Kept extends Partial<KeptSound>>(
  kept: Kept | null | undefined
): kept is Kept & KeptSound =>
  typeof kept?.script === "string" &&
  typeof kept.opened?.name === "string" &&
  typeof kept.opened.script === "string";

/** Each name's store of files, one for the page: the sounds kept under one name share it. */
const visitFiles = new Map<
  string,
  Promise<ReturnType<Awaited<ReturnType<typeof loadAudio>>["store"]>>
>();

/** The files a visit keeps under `name`, in audio.js's store of sounds: one store a name, opened once. */
function filesOf(name: string) {
  let files = visitFiles.get(name);
  if (!files) {
    files = loadAudio().then((audio) => audio.store(`${VISITS}-${name}`));
    visitFiles.set(name, files);
  }
  return files;
}

/** Lets go of what a sound kept between visits under `name` (`keepAs`): its script, and its files. */
export async function forgetKept(name: string) {
  const files = filesOf(name);
  // What is still being kept under it finds the store gone, and keeps nothing.
  visitFiles.delete(name);
  try {
    localStorage.removeItem(`${VISITS}:${name}`);
  } catch {
    // A page that keeps nothing has nothing to let go.
  }
  const store = await files;
  await Promise.all((await store.keys()).map((file) => store.delete(file)));
}

/** Where the tabs of an editor kept under `name` keep their list between visits. */
export const keptTabsKey = (name: string) => `${VISITS}:${name}:tabs`;

/** The visit kept under `key` in the page's storage, where there is one that reads. */
function lastVisit(key: string): Visit | null {
  try {
    const kept = JSON.parse(
      localStorage.getItem(key) ?? "null"
    ) as Partial<Visit> | null;
    return isKept(kept)
      ? {
          files: kept.files ?? {},
          made: isKept(kept.made) ? kept.made : undefined,
          making: kept.making,
          opened: kept.opened,
          script: kept.script,
          steps: kept.steps,
        }
      : null;
  } catch {
    return null;
  }
}

/** What a visit opens, from what the one before kept. */
interface Opening {
  /** Whether the page froze as it made the sound. */
  frozen: boolean;
  /** The sound to open: `null` for the page's own. */
  resumed: KeptSound | null;
  /** The sound as it was left, never made to its end, where another is opened before it. */
  unmade: KeptSound | null;
}

/** The sound as the last visit left it; where that was never made to its end, the page left or frozen as it made it, the one before it: the last made, or the one opened. */
function openingOf(kept: Visit | null): Opening {
  if (!kept) {
    return { frozen: false, resumed: null, unmade: null };
  }
  const { made, making, opened, script } = kept;
  const frozen = making !== undefined && Date.now() - making.at > SILENT;
  if (!frozen && made?.script === script) {
    return { frozen, resumed: kept, unmade: null };
  }
  const avoided = frozen ? making.script : script;
  const before =
    [made, { opened, script: opened.script }].find(
      (each) => each && each.script !== avoided
    ) ?? null;
  if (!(frozen || before)) {
    return { frozen, resumed: kept, unmade: null };
  }
  return {
    frozen,
    resumed: before,
    unmade: before?.script === script ? null : kept,
  };
}

/**
 * What a sound keeps of itself between visits under `name`: its script and
 * the sound it was opened from in the page's storage, and, in audio.js's
 * store of sounds, the browser's own files where there are any, the files it
 * opens by name and what its long steps came to, so that the next visit makes
 * it in a moment. A page that freezes as it makes the sound, a step too long
 * for it, leaves that said: the next visit opens the sound before, and never
 * freezes on the same step by itself.
 */
function visitOf(name: string) {
  const key = `${VISITS}:${name}`;
  const kept = lastVisit(key);
  let visit: Visit | null = kept && { ...kept, making: undefined };
  const store = filesOf(name);
  /** Whether what is kept under the name was let go of (`forgetKept`). */
  const forgotten = () => visitFiles.get(name) !== store;
  const write = () => {
    if (forgotten()) {
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(visit));
    } catch {
      // A page that keeps nothing keeps the sound for the visit alone.
    }
  };
  /** The long steps of the sound as it was last made. */
  let steps: NonNullable<SoundOutput["slow"]> = [];
  let writing: Promise<unknown> = Promise.resolve();
  /** Writes what those steps came to where it is not kept yet, and lets go of the steps the sound has no more. */
  const writeSteps = async () => {
    const files = await store;
    const known = Object.entries(visit?.steps ?? {});
    const now = await Promise.all(
      steps.map(async ({ sound, ...step }) => {
        const same = known.find(
          ([, each]) => each.key === step.key && each.marks === step.marks
        );
        if (same || !sound) {
          return same ?? null;
        }
        const file = crypto.randomUUID();
        const { sampleRate } = sound;
        return await files.set(file, sound).then(
          () => [file, { ...step, sampleRate }] as const,
          () => null
        );
      })
    );
    const next = Object.fromEntries(now.filter((each) => each !== null));
    if (visit) {
      visit = { ...visit, steps: next };
      write();
    }
    const gone = forgotten()
      ? Object.keys(next)
      : known.map(([file]) => file).filter((file) => !(file in next));
    await Promise.all(gone.map((file) => files.delete(file)));
  };
  return {
    ...openingOf(kept),
    /** Keeps the script, and the sound it was opened from. */
    keep: (opened: OpenedSound, script: string) => {
      visit = { ...visit, files: visit?.files ?? {}, opened, script };
      write();
    },
    /** Keeps a file by its name: `false` where the browser would not. */
    keepFile: async (file: string, { channels, sampleRate }: SoundSamples) => {
      const files = await store;
      try {
        await files.set(file, [...channels]);
      } catch {
        return false;
      }
      if (forgotten()) {
        await files.delete(file);
      } else if (visit) {
        visit = { ...visit, files: { ...visit.files, [file]: sampleRate } };
        write();
      }
      return true;
    },
    /** Keeps a sound as it was made to its end, and what its long steps came to. */
    keepMade: (made: KeptSound, slow: typeof steps = []) => {
      if (visit) {
        visit = { ...visit, made };
        write();
      }
      steps = slow;
      writing = writing.then(writeSteps).catch(() => undefined);
    },
    /** The files the last visit kept that `texts` open, or the sound it left, by name, and its long steps, each read whole; the other files are let go. */
    restore: async (texts: readonly string[]) => {
      const files = await store;
      const had = { ...kept?.files, ...kept?.steps };
      const opening = kept
        ? [...texts, kept.script, kept.opened.script]
        : texts;
      const listed = Object.entries(kept?.files ?? {}).filter(([file]) =>
        opening.some((text) => text.includes(writeValue(file)))
      );
      const long = Object.entries(kept?.steps ?? {});
      const named = new Set([...listed, ...long].map(([file]) => file));
      // A file the visit does not list, one it never finished writing, is let go too.
      await Promise.all(
        (await files.keys())
          .filter((file) => !named.has(file))
          .map((file) => files.delete(file))
      );
      const samples = new Map(
        await Promise.all(
          [...named].map(
            async (file) =>
              [file, await files.get(file).catch(() => null)] as const
          )
        )
      );
      const left = <Kept>(each: Record<string, Kept> = {}) =>
        Object.fromEntries(
          Object.entries(each).filter(
            ([file]) => samples.get(file) || !(file in had)
          )
        );
      if (visit) {
        visit = {
          ...visit,
          files: left(visit.files),
          steps: left(visit.steps),
        };
        write();
      }
      return {
        files: Object.fromEntries(
          listed.flatMap(([file, sampleRate]) => {
            const channels = samples.get(file);
            return channels ? [[file, { channels, sampleRate }]] : [];
          })
        ) as Record<string, SoundSamples>,
        steps: long.flatMap(([file, step]) => {
          const channels = samples.get(file);
          return channels ? [{ ...step, channels }] : [];
        }),
      };
    },
    /** Says which script the page is making, `null` for none. */
    tellMaking: (script: string | null) => {
      if (visit) {
        visit = {
          ...visit,
          making: script === null ? undefined : { at: Date.now(), script },
        };
        write();
      }
    },
  };
}

/** Says in a visit that the page is making its sound, as `text` writes it, for as long as a run does, again every second, while the page is seen: one hidden, or left, has not frozen. */
function createWatch(
  { tellMaking }: ReturnType<typeof visitOf>,
  text: () => string
) {
  let runs = 0;
  let beating: ReturnType<typeof setInterval> | undefined;
  let over = false;
  const page = globalThis.document as Document | undefined;
  const tell = () =>
    tellMaking(runs > 0 && page?.visibilityState !== "hidden" ? text() : null);
  const stop = () => {
    clearInterval(beating);
    beating = undefined;
    page?.removeEventListener("visibilitychange", tell);
  };
  return {
    /** A run begins, a turn of the page's loop later: what a page writes just as it freezes may be lost. */
    begin: async () => {
      runs += 1;
      if (!(beating || over)) {
        beating = setInterval(tell, BEAT);
        page?.addEventListener("visibilitychange", tell);
        tell();
      }
      await new Promise((resolve) => setTimeout(resolve));
    },
    /** The sound is let go of: whatever still runs says nothing more. */
    dispose: () => {
      over = true;
      if (beating) {
        stop();
        tellMaking(null);
      }
    },
    end: () => {
      runs -= 1;
      if (runs === 0 && beating) {
        stop();
        tellMaking(null);
      }
    },
  };
}

/** A time as the script writes it, to the microsecond. */
const seconds = (time: number) => Number(time.toFixed(6));

/** Whether a take's place is the moment `at`. */
const takesAt = (place: number | null, at: number) =>
  place !== null && Math.abs(place - at) < 1e-6;

/** What a name a statement declares may be. */
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
/** What is not a letter or a digit of a name. */
const NOT_A_WORD = /[^A-Za-z0-9]+/;

/** A sound's name as a statement declares it: its words run together (`my take.wav`, `myTake`), `sound` where they make no name or audio.js's own. */
function identifierOf(called: string) {
  const [first = "", ...rest] = called
    .replace(EXTENSION, "")
    .split(NOT_A_WORD)
    .filter(Boolean);
  const name =
    first.toLowerCase() +
    rest.map((word) => word[0]?.toUpperCase() + word.slice(1)).join("");
  return IDENTIFIER.test(name) && name !== "audio" ? name : "sound";
}

/** `wanted`, or the next name like it none of `taken` is: `track`, `track2`. */
function unused(wanted: string, taken: ReadonlySet<string>) {
  let name = wanted;
  for (let count = 2; taken.has(name); count += 1) {
    name = `${wanted}${count}`;
  }
  return name;
}

/** A stretch of a chain as a sound of its own at its place, at the chain's rate: its steps that run, cropped to it, and silence before it to `to`, a step a line. */
function pieceOf({ calls, source }: SoundChain, stretch: string, to: number) {
  const lines = [
    ...calls.map(
      ({ args, name }) => `${name}(${args.map(writeValue).join(", ")})`
    ),
    `crop(${stretch})`,
    ...(to > 0 ? [`pad(${seconds(to)}, 0)`] : []),
  ];
  const opens = source === undefined ? "" : writeValue(source);
  return `audio(${opens})${lines.map((line) => `\n  .${line}`).join("")}`;
}

/** A file's extension, which a name kept beside another keeps. */
const EXTENSION = /\.[^./]*$/;

/** A sound of a script as the waveform's tracks name it: its own name, else its place. */
const nameOf = (sound: SoundStatement, index: number) =>
  sound.name ?? `sound${index + 1}`;

/** A script as audio.js runs it, its first sound's steps that run: what is played before the edits, a call added after them. */
function runnable(script: string) {
  try {
    const [first] = readScript(script).sounds;
    return first ? writeChain(first.chain) : script;
  } catch {
    return script;
  }
}

/** Why an edit of the sound before its edits is not made. */
const ELSEWHERE: ModelCallResult = {
  error: "Leave Before to edit: the edits moved the sound",
  ok: false,
};
/** Why an edit is not made where the script takes no step. */
const UNWRITTEN: ModelCallResult = {
  error: "The script could not take the edit",
  ok: false,
};

/** A call that names a moment of the sound, `gate(-40, { at: 1, d: 2 })`. */
const A_MOMENT = /\bat:/;

/** A marker's number among the `mark()` steps of its chain that run, in its id. */
const MARKER_NUMBER = /marker-(\d+)$/;

/** A `mark()` call as the script writes it: a moment, or a stretch from `at`, `length` long; and its name. */
const markCallOf = (at: number, length: number, label = "") => {
  const from = Number(Math.max(0, at).toFixed(6));
  const marked =
    length > 0 ? `{ at: ${from}, d: ${Number(length.toFixed(6))} }` : from;
  return `mark(${marked}${label ? `, ${writeValue(label)}` : ""})`;
};

/** What a change of the markers did, in words: what its step is called. */
function markerWords(counts: Record<string, number>) {
  const done = Object.entries(counts).filter(([, count]) => count > 0);
  const [only] = done;
  if (!only || done.length > 1) {
    return "Markers changed";
  }
  const [what, many] = only;
  return `${many === 1 ? "Marker" : `${many} markers`} ${what}`;
}

/** What changed from the markers shown to those the waveform gives: those put, those taken away, those moved or named with what they were, and what that did, in words. */
function markersChanged(
  before: readonly WaveformMarker[],
  next: readonly WaveformMarker[]
) {
  const was = new Map(before.map((marker) => [marker.id, marker]));
  const kept = new Set(next.map(({ id }) => id));
  const lengthOf = (marker: WaveformMarker) => marker.length ?? 0;
  const movedFrom = (marker: WaveformMarker, old: WaveformMarker) =>
    old.time !== marker.time || lengthOf(old) !== lengthOf(marker);
  const changed = next.flatMap((marker) => {
    const old = was.get(marker.id);
    return old &&
      (movedFrom(marker, old) || (old.label ?? "") !== (marker.label ?? ""))
      ? [{ marker, old }]
      : [];
  });
  const added = next.filter(({ id }) => !was.has(id));
  const removed = before.filter(({ id }) => !kept.has(id));
  const moved = changed.filter(({ marker, old }) =>
    movedFrom(marker, old)
  ).length;
  return {
    added,
    changed,
    name: markerWords({
      added: added.length,
      moved,
      named: changed.length - moved,
      removed: removed.length,
    }),
    removed,
  };
}

/** A marker moved or named, as a change of its step at `index` among `steps`: written again where it is, or, where an edit comes after it, taken away and written at the end, a mark's time being the sound's where it stands. */
function remarked(
  steps: readonly SoundStep[],
  index: number,
  marker: WaveformMarker,
  old: WaveformMarker
): { call?: string; gone?: number; replaced?: TextChange } {
  const step = steps[index];
  const marked = step && markedBy(step);
  if (!(step && marked)) {
    return {};
  }
  const length = marker.length ?? 0;
  if (
    steps.slice(index + 1).some((each) => each.on && each.call.name !== "mark")
  ) {
    return { call: markCallOf(marker.time, length, marker.label), gone: index };
  }
  return {
    replaced: {
      from: step.place.from + 1,
      insert: markCallOf(
        marked.at + marker.time - old.time,
        length > 0 ? marked.length + length - (old.length ?? 0) : 0,
        marker.label
      ),
      to: step.place.to,
    },
  };
}

/**
 * A sound to edit, as audio.js makes it from a script: the script it is
 * opened from, `audio('chime.wav')`, or several sounds, a `const` each,
 * heard together, a row each. The script is a document, all there is of its
 * edits: each edit asked is written into it as audio.js's call, one step of
 * its history, and audio.js makes the sound again from it, the files it
 * opens taken from `sources` (made when the sound is first made). It plays on
 * the page's context, which it never closes, with what a held caret plays,
 * an edit heard as it is made, and takes from the microphone.
 */
/** The least time between two changes of a setting heard as it is dragged, in milliseconds. */
const FOLLOW_EVERY = 100;

/** Why a step has no difference to play, before anything is made: a mix of tracks, no such step, one bypassed, one that moves the sound in time or pitch; `""` where it may have one. */
function noDifference(
  sounds: readonly SoundStatement[],
  step: SoundStep | undefined
) {
  if (sounds.length > 1) {
    return "A step's difference plays for a sound alone, not a mix of tracks";
  }
  if (!step) {
    return "There is no such step";
  }
  if (!step.on) {
    return "It is bypassed: it changes nothing";
  }
  const kind = LISTED_EDITS.find(({ name }) => name === step.call.name)?.kind;
  return kind === "Time & pitch"
    ? "It moves the sound in time or pitch: no difference to hear"
    : "";
}

/** The loudest sample of `channels`, at a full scale of 1. */
function peakOf(channels: readonly Float32Array[]) {
  let peak = 0;
  for (const channel of channels) {
    for (const sample of channel) {
      peak = Math.max(peak, Math.abs(sample));
    }
  }
  return peak;
}

/** What was copied, as a script, with the files it opens by name: what a paste into another sound needs. */
export interface SoundClip {
  readonly files: Readonly<Record<string, SoundSamples>>;
  readonly script: string;
}

/** Where what was copied is kept: one a page's sounds share, so a stretch copied from one is pasted into another. */
export interface SoundClipboard {
  get: () => SoundClip | null;
  set: (clip: SoundClip | null) => void;
}

/** Whether two files are the same samples: the same channels, at the same rate. */
const sameSamples = (a: SoundSamples, b: SoundSamples) =>
  a.sampleRate === b.sampleRate &&
  a.channels.length === b.channels.length &&
  a.channels.every((channel, index) => channel === b.channels[index]);

/** A clipboard of copied sounds, for the sounds that share it (`createSound({ clipboard })`). */
export function createSoundClipboard(): SoundClipboard {
  let clip: SoundClip | null = null;
  return {
    get: () => clip,
    set: (next) => {
      clip = next;
    },
  };
}

export function createSound({
  clipboard = createSoundClipboard(),
  context,
  keepAs,
  name: title = "Untitled",
  script,
  selection,
  sources: sourcesOf,
}: {
  /** Where what is copied is kept: share one between sounds to paste from one into another, the files a copy opens going with it. Left out, its own. */
  clipboard?: SoundClipboard;
  /** The page's context, which it plays, scrubs and records on, and decodes a file pasted on. */
  context: () => AudioContext | null;
  /** The name it is kept under between visits: its script, the sound it was opened from and the files it opens, opened again as they were left. Give each editor of a page its own. Left out, a visit leaves nothing behind. */
  keepAs?: string;
  /** Its name, shown and saved under. */
  name?: string;
  /** The script it is opened from: one sound, or several, a `const` each, heard together. */
  script: string;
  /** What is selected on the page, which each step of the script keeps, and undo and redo give back. */
  selection?: PageSelection;
  /** The files its script opens by name, made once the sound is first made. */
  sources: () => Record<string, SoundSamples>;
}): Sound {
  const visit = keepAs === undefined ? null : visitOf(keepAs);
  const { frozen = false, resumed = null, unmade = null } = visit ?? {};
  const document = createScriptDocument({
    selection,
    text: resumed?.script ?? script,
  });
  const cues = createCues();
  document.history.track(cues);
  const opened = createOpened(resumed?.opened ?? { name: title, script });
  document.history.track(opened);
  if (unmade) {
    // What the last visit left, taken back: redo makes it.
    const origin = { reason: "open", source: "programmatic" as const };
    document.history.batch(() => {
      opened.set(unmade.opened, origin);
      return document.write(unmade.script, {
        name: frozen ? "The change that froze the page" : "The last change",
        source: "programmatic",
      });
    });
    document.history.undo();
  }
  /** Keeps what the visit has come to: the script, and the sound it was opened from. */
  const keepVisit = () => visit?.keep(opened.get(), document.text());
  if (frozen || !unmade) {
    // What was left stays kept till it is made again, but for what froze the page.
    keepVisit();
  }
  const keeping = visit
    ? [document.subscribe(keepVisit), opened.subscribe(keepVisit)]
    : [];
  const watch = visit && createWatch(visit, document.text);
  /** The files that could not be kept for the next visit. */
  let unkept: readonly string[] = [];
  const unkeptListeners = new Set<() => void>();
  const guides = createGuides(document);
  let shown: readonly WaveformMarker[] = [];
  const shownListeners = new Set<() => void>();
  const show = (next: readonly WaveformMarker[]) => {
    shown = next;
    for (const listener of shownListeners) {
      listener();
    }
  };
  /** The files the script opens, kept for the session: the given ones, then each opened, recorded or pasted. */
  const sources: Record<string, SoundSamples> = {};
  /** Keeps `samples` for the session under `wanted`, or the next name like it no file holds: the name the script opens them by. */
  const keep = (wanted: string, samples: SoundSamples) => {
    const extension = EXTENSION.exec(wanted)?.[0] ?? "";
    const base = wanted.slice(0, wanted.length - extension.length) || "sound";
    let kept = `${base}${extension}`;
    for (let count = 2; kept in sources; count += 1) {
      kept = `${base}-${count}${extension}`;
    }
    sources[kept] = samples;
    visit
      ?.keepFile(kept, samples)
      .then((done) => {
        if (!done) {
          unkept = [...unkept, kept];
          for (const listener of unkeptListeners) {
            listener();
          }
        }
      })
      .catch(() => undefined);
    return kept;
  };
  /** The names of the files the page gives, which a link carries by their name. */
  let pageFiles: ReadonlySet<string> = new Set();
  /** The files there are, once there: those the last visit kept, then the page's. */
  const filled = (async () => {
    // The page paints first: making the files and the sound takes a moment.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const restored = await visit
      ?.restore([document.text(), opened.get().script])
      .catch(() => null);
    const fromPage = sourcesOf();
    pageFiles = new Set(Object.keys(fromPage));
    Object.assign(sources, restored?.files, fromPage);
    await Promise.all(
      (restored?.steps ?? []).map((step) =>
        adoptStep(step).catch(() => undefined)
      )
    );
  })();
  /** The sounds of the script as it reads now: none while it does not read. */
  const soundsNow = () => {
    const reading = document.read();
    return reading.ok ? reading.script.sounds : [];
  };
  /** The sounds as they are heard: the chain edited up to the step shown, from the script `heard` gives. */
  const heardSounds = (text = document.heard()) => {
    if (text === document.text()) {
      return soundsNow();
    }
    try {
      return readScript(text).sounds;
    } catch {
      return [];
    }
  };
  /** The script of the track `track` alone, its steps that run, as they are heard; of the sound edited with none. */
  const scriptOf = (track: string | null) => {
    const sounds = heardSounds();
    const found =
      (track === null
        ? undefined
        : sounds.find((each, index) => nameOf(each, index) === track)) ??
      sounds[document.edited()];
    return found ? writeChain(found.chain) : runnable(opened.get().script);
  };
  /** A script of audio.js that plays each of its sounds beside the others, but for those muted. */
  const mixOf = (
    sounds: readonly SoundStatement[],
    set: WaveformTracksSettings
  ) =>
    sounds
      .map((each, index) => {
        const name = nameOf(each, index);
        return `const ${name} = ${writeChain(each.chain)}${set[name]?.muted ? ".gain(-200)" : ""}`;
      })
      .join("\n");
  const sound = new ScriptSound({ context, sources });
  const player = playerOf(sound);
  let followedAt = Number.NEGATIVE_INFINITY;
  let following: ReturnType<typeof setTimeout> | undefined;
  const follow = () => {
    want("script");
    following ??= setTimeout(
      () => {
        following = undefined;
        followedAt = performance.now();
        const heard = document.heard();
        if (heardSounds(heard).length === 1) {
          sound.follow(heard).catch(() => undefined);
        }
      },
      Math.max(0, followedAt + FOLLOW_EVERY - performance.now())
    );
  };
  const known = new Map<
    string,
    { markers: WaveformMarker[]; track: WaveformTrack }
  >();
  /** Each sound of the mix as a track, with the markers of its `mark()` steps: made alone, since the mix gives one sound; one whose script is in `known` is not made again. */
  const tracksOf = async (sounds: readonly SoundStatement[]) => {
    const rows: WaveformTrack[] = [];
    const markers: WaveformMarker[] = [];
    for (const [index, each] of sounds.entries()) {
      const name = nameOf(each, index);
      const alone = writeChain(each.chain);
      const gainLine = gainLineIn(each.chain.steps);
      const same = known.get(alone);
      if (same) {
        rows.push({ ...same.track, gainLine, name });
        markers.push(...same.markers);
        continue;
      }
      // One at a time: each is a whole render.
      // biome-ignore lint/performance/noAwaitInLoops: see above
      const output = await renderScript(alone, sources).catch(() => null);
      let audio: Omit<Audio, "duration"> | null = null;
      if (output?.length) {
        audio = await listenedPaced(output, () => true);
      } else if (output) {
        audio = EMPTY;
      }
      if (audio && output) {
        const track = {
          ...audio,
          cues: cuesWarped(audio.cues, each.chain.steps),
          name,
        };
        const own = markersOf(output, each.chain.steps, name);
        known.set(alone, { markers: own, track });
        rows.push({ ...track, gainLine });
        markers.push(...own);
      }
    }
    return { markers, rows };
  };
  /** The text last asked to be made. */
  let asked = "";
  /** What went wrong the last time it was made. */
  let refused = "";
  /** The sound as the script last made it. */
  let scripted: Audio | null = null;
  /** What plays and is drawn. */
  let hearing: Hearing = { kind: "script" };
  /** What was asked last to play, once it is made. */
  let asking: HearingAsked = "script";
  const hearingListeners = new Set<() => void>();
  const tellHearing = () => {
    for (const listener of hearingListeners) {
      listener();
    }
  };
  const want = (next: HearingAsked) => {
    if (next !== asking) {
      asking = next;
      tellHearing();
    }
  };
  const hear = (next: Hearing) => {
    hearing = next;
    tellHearing();
  };
  /** `what` could not be made: it is asked no more, and what plays goes on. */
  const giveUp = (what: HearingAsked) => {
    if (asking === what) {
      want(hearing.kind === "difference" ? hearing.index : hearing.kind);
    }
  };
  /** The sound that plays and is drawn: what a moment is heard of. */
  const heardNow = () => (hearing.kind === "script" ? scripted : hearing.audio);
  const settings = createTrackSettings(
    () => {
      const sounds = heardSounds();
      if (sounds.length > 1) {
        sound.script = mixOf(sounds, settings.get());
      }
    },
    () => soundsNow().map(nameOf)
  );
  /** What `output`, made of `sounds` as `text` writes them, holds, as the editor shows it: `null` once another run takes its place. */
  const shownOf = async (
    output: SoundOutput,
    sounds: readonly SoundStatement[],
    text: string
  ) => {
    // What the sound is found to hold is read from a turn of its own, a part at a time: the page draws a frame between.
    await new Promise((resolve) => setTimeout(resolve));
    const audio = await listenedPaced(output, () => asked === text);
    const steps = sounds[0]?.chain.steps ?? [];
    const rows = sounds.length > 1 ? await tracksOf(sounds) : null;
    if (!audio || asked !== text) {
      return null;
    }
    scripted = rows
      ? { ...audio, tracks: rows.rows }
      : {
          ...audio,
          cues: cuesWarped(audio.cues, steps),
          gainLine: gainLineIn(steps),
        };
    hear({ kind: "script" });
    show(rows ? rows.markers : markersOf(output, steps));
    return scripted;
  };
  /** Makes the script as it is heard: up to the step shown. */
  const makeHeard = async () => {
    const text = document.heard();
    asked = text;
    const sounds = heardSounds(text);
    if (sounds.length === 0) {
      return null;
    }
    sound.script = sounds.length > 1 ? mixOf(sounds, settings.get()) : text;
    const output = await sound.run();
    if (asked === text) {
      refused = output ? "" : sound.error;
    }
    const made = output && (await shownOf(output, sounds, text));
    if (made && text === document.text()) {
      visit?.keepMade({ opened: opened.get(), script: text }, output.slow);
    }
    return made;
  };
  const run = async () => {
    want("script");
    // A script is made once the files it opens are there.
    await filled;
    await watch?.begin();
    try {
      return await makeHeard();
    } finally {
      watch?.end();
    }
  };
  const voice = createScrub({ context });
  let method: ScrubMethod | null = "hybrid";
  /** Whether what played goes on once the hand lets go. */
  let resumes = false;
  // Played again meanwhile, it is no more ours to resume: paused then, it stays so.
  player.subscribe(() => {
    if (player.playing) {
      resumes = false;
    }
  });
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
    const now = heardNow();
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
  /** The step inspected, by its id, and the sound before it, the script it is made from. */
  let inspected: {
    audio: Audio | null;
    id: number;
    input: string;
  } | null = null;
  /** Its place among the steps as they are now: `null` for none, or for one that is gone. */
  const inspectedAt = () => {
    const at = document.steps().findIndex(({ id }) => id === inspected?.id);
    return at === -1 ? null : at;
  };
  let inspectTurn = 0;
  const inspectionListeners = new Set<() => void>();
  const tellInspection = () => {
    for (const listener of inspectionListeners) {
      listener();
    }
  };
  /** The sound before the step at `index` of the chain edited, as a script, and the step; `null` for several sounds or no such step. */
  const beforeStep = (index: number) => {
    const sounds = soundsNow();
    const chain = sounds.length === 1 ? sounds[0]?.chain : undefined;
    const step = chain?.steps[index];
    if (!(chain && step)) {
      return null;
    }
    const calls = chain.steps
      .slice(0, index)
      .filter(({ on }) => on)
      .map(({ call }) => call);
    return { script: writeChain({ ...chain, calls }), step };
  };
  /** Makes the sound before the step inspected where it changed, then its marks over it. */
  const markInspected = async () => {
    const at = inspected;
    const index = inspectedAt();
    const found = index === null ? null : beforeStep(index);
    if (!(at && found)) {
      return;
    }
    inspectTurn += 1;
    const turn = inspectTurn;
    const current = () => turn === inspectTurn && inspected === at;
    if (found.script !== at.input || !at.audio) {
      const output = await renderScript(found.script, sources).catch(
        () => null
      );
      const made = output?.length ? await listenedPaced(output, current) : null;
      if (!(made && current())) {
        return;
      }
      at.audio = made;
      at.input = found.script;
      tellInspection();
    }
    const planned = PLANNED_CALLS.has(found.step.call.name)
      ? await plannedOf(found.script, found.step.call, sources).catch(
          () => null
        )
      : null;
    const { audio } = at;
    if (!(audio && current())) {
      return;
    }
    guides.set(
      stepGuides(found.step, {
        duration: audio.duration,
        peakOf: (range) => peakIn(audio.channels, range, audio.duration),
        planned,
      })
    );
  };
  const inspect = (index: number | null) => {
    const id = index === null ? undefined : document.steps()[index]?.id;
    inspectTurn += 1;
    inspected = id === undefined ? null : { audio: null, id, input: "" };
    guides.pin(inspected !== null);
    guides.clear();
    tellInspection();
    markInspected().catch(() => undefined);
  };
  document.subscribe(() => {
    if (!inspected) {
      return;
    }
    if (inspectedAt() === null) {
      inspect(null);
      return;
    }
    // Its place may be another.
    tellInspection();
    markInspected().catch(() => undefined);
  });
  const drafted = new ScriptSound({ context, sources });
  const draft = createAudition(
    drafted,
    (next, track) => `${scriptOf(track)}${next ? stepOf(next) : ""}`
  );
  let auditions = true;
  /** How far `time` is past the end of a track shorter than the others. */
  const silenceTo = (time: number, name: string | null) => {
    const track = scripted?.tracks?.find((each) => each.name === name);
    const whole = scripted?.channels[0]?.length;
    return scripted && track && whole
      ? Math.max(
          0,
          time - ((track.channels[0]?.length ?? 0) * scripted.duration) / whole
        )
      : 0;
  };
  /** Writes into the sound named `name`, a track of the waveform, from now on. */
  const editSound = (name: string) => {
    const sounds = soundsNow();
    const index = sounds.findIndex((each, at) => nameOf(each, at) === name);
    const found = sounds[index];
    if (found) {
      document.edit(found.name ?? index);
    }
  };
  /** `made` as a step of the chain edited: a gain line in place of the line the last step is, none taking it away; the list's calls as a group under its name. */
  const writeStep = (made: MadeEdit, origin: StepOrigin): ModelCallResult => {
    const steps = document.steps();
    // The last step heard: the one shown, where the sound is heard up to one.
    const lastAt = document.shown() ?? steps.length - 1;
    const last = steps[lastAt];
    if (made.type === "gain-line" && last?.on && linePointsOf(last)) {
      return made.points.length
        ? document.setArgument(
            lastAt,
            0,
            {
              t: made.points.map(([at]) => Number(at.toFixed(6))),
              v: made.points.map(([, level]) => level),
            },
            origin
          )
        : document.remove(lastAt, origin);
    }
    if (made.type === "calls" && made.calls.length > 1) {
      return document.addGroup(made.label, made.calls, origin);
    }
    const text = stepOf(made);
    return text ? document.add(text, origin) : { ok: true };
  };
  /** Writes `made`, asked as `edit` by `source`, into the script: in its track, or in each a selection through several runs through, one step, which carries the cues along. Whether it was written. */
  const write = (edit: AskedEdit, made: MadeEdit, source: Source) => {
    const duration = scripted?.duration ?? 0;
    const tracks =
      "across" in edit && edit.across?.length ? edit.across : [edit.track];
    const origin = { name: wordsOfEdit(edit), source };
    return document.history.batch(() => {
      let done: ModelCallResult = { ok: true };
      for (const track of tracks) {
        if (track !== null) {
          editSound(track);
        }
        done = writeStep(made, origin);
        if (!done.ok) {
          return done;
        }
      }
      if (edit.track !== null) {
        editSound(edit.track);
      }
      cues.carry(made, duration, source);
      return done;
    }).ok;
  };
  /** A new track under the last, `piece`, the sound alone named first as a track is: the step, and the name of the statement the piece came from. */
  const addTrack = (
    from: SoundStatement,
    piece: string,
    origin: StepOrigin
  ) => {
    const sounds = soundsNow();
    const taken = new Set(sounds.map(nameOf));
    const made = unused("track", taken);
    const last = sounds.at(-1)?.place.to ?? document.text().length;
    const changes: TextChange[] = [
      { from: last, insert: `\nconst ${made} = ${piece}`, to: last },
    ];
    let named = from.name;
    if (named === null && sounds.length === 1) {
      named = unused(
        identifierOf(opened.get().name),
        new Set([...taken, made])
      );
      changes.push({
        from: from.place.from,
        insert: `const ${named} = `,
        to: from.place.from,
      });
    }
    // A track made anew keeps nothing one of its name had.
    settings.set(
      Object.fromEntries(
        Object.entries(settings.get()).filter(([name]) => name !== made)
      )
    );
    return { done: document.change(changes, origin), named };
  };
  /**
   * A stretch carried into another track, written over what is there where it
   * lands; or into a new track under the last, made of it at its place. The
   * piece is the track it comes from as it stands, written out and cropped to
   * it; silence is left where it was unless it is a copy. One step; the track
   * edited stays the one the waveform edits.
   */
  const carry = (
    next: Extract<WaveformEdit, { type: "move" }>,
    source: Source
  ) => {
    const sounds = soundsNow();
    const index =
      next.track === null
        ? document.edited()
        : sounds.findIndex((each, at) => nameOf(each, at) === next.track);
    const from = sounds[index];
    if (!from) {
      return false;
    }
    const [start, end] = next.range;
    const stretch = `{ at: ${seconds(start)}, d: ${seconds(end - start)} }`;
    const origin = { name: wordsOfEdit(next), source };
    return document.history.batch(() => {
      let left: number | string = from.name ?? index;
      let done: ModelCallResult;
      if (next.into) {
        document.edit(next.into);
        done = document.add(
          `write(${writeChain(from.chain)}.crop(${stretch}), { at: ${seconds(next.to)} })`,
          origin
        );
      } else {
        const { done: added, named } = addTrack(
          from,
          pieceOf(from.chain, stretch, next.to),
          origin
        );
        done = added;
        left = named ?? index;
      }
      document.edit(left);
      if (done.ok && !next.copy) {
        document.add(`gain(-Infinity, ${stretch})`, origin);
      }
      return done;
    }).ok;
  };
  /** Whether what is drawn is the sound before its edits and one of them moved it in time since: a moment of the one is another of the script's. */
  const elsewhere = () => {
    if (hearing.kind !== "before") {
      return false;
    }
    const moved = (sounds: readonly SoundStatement[]) =>
      JSON.stringify(sounds.map(({ chain }) => retimingOf(chain.steps)));
    return (
      Math.abs(hearing.audio.duration - (scripted?.duration ?? 0)) > 1e-3 ||
      moved(heardSounds(opened.get().script)) !== moved(heardSounds())
    );
  };
  /** Whether an edit is of the sound as a whole, naming no moment of it. */
  const isWhole = (edit: AskedEdit) =>
    edit.type === "whole" ||
    (edit.type === "calls" && !edit.calls.some((call) => A_MOMENT.test(call)));
  /** The markers of `track` as the waveform changed them, written into its sound's chain. */
  const writeMarkersOf = (
    track: string | null,
    { added, changed, removed }: ReturnType<typeof markersChanged>,
    origin: StepOrigin
  ) => {
    if (track !== null) {
      editSound(track);
    }
    const own = (marker: WaveformMarker) => (marker.track ?? null) === track;
    const steps = document.steps();
    // Where the k-th `mark()` step that runs is among the steps.
    const marking = steps.flatMap((step, index) =>
      step.on && markedBy(step) ? [index] : []
    );
    const indexOf = ({ id }: WaveformMarker) =>
      marking[Number(MARKER_NUMBER.exec(id)?.[1] ?? 0) - 1];
    const made = changed.flatMap(({ marker, old }) => {
      const index = own(marker) ? indexOf(marker) : undefined;
      return index === undefined ? [] : [remarked(steps, index, marker, old)];
    });
    const replaced = made.flatMap((each) =>
      each.replaced ? [each.replaced] : []
    );
    const gone = [
      ...made.flatMap((each) => (each.gone === undefined ? [] : [each.gone])),
      ...removed.flatMap((marker) => {
        const index = own(marker) ? indexOf(marker) : undefined;
        return index === undefined ? [] : [index];
      }),
    ];
    const calls = [
      ...added
        .filter(own)
        .map(({ label, length = 0, time }) => markCallOf(time, length, label)),
      ...made.flatMap((each) => (each.call ? [each.call] : [])),
    ];
    if (replaced.length) {
      document.change(replaced, origin);
    }
    // From the last back, so each place holds for those before it.
    for (const index of gone.sort((a, b) => b - a)) {
      document.remove(index, origin);
    }
    if (calls.length) {
      document.add(calls, origin);
    }
  };
  /** The markers as the waveform gives them, written into the script, one step of its history. */
  const writeMarkers = (
    before: readonly WaveformMarker[],
    next: readonly WaveformMarker[],
    source: Source
  ) => {
    const changes = markersChanged(before, next);
    const { added, changed, name, removed } = changes;
    const tracks = new Set(
      [...added, ...removed, ...changed.map(({ marker }) => marker)].map(
        ({ track }) => track ?? null
      )
    );
    document.history.batch(() => {
      for (const track of tracks) {
        writeMarkersOf(track, changes, { name, source });
      }
      return { ok: true };
    });
  };
  const mark: Sound["mark"] = (next, { reason, source }) => {
    if (reason === "edit") {
      return { ok: true };
    }
    if (elsewhere()) {
      return ELSEWHERE;
    }
    const before = shown;
    show(next);
    writeMarkers(before, next, source ?? "programmatic");
    return { ok: true };
  };
  const recorder = createRecorder({
    context,
    heard: () => (player.playing ? player.time : null),
  });
  let takes = 0;
  const take: Sound["take"] = ({ at, channels, rate, track }) => {
    takes += 1;
    // A take kept at a visit before keeps its name.
    while (`take-${takes}.wav` in sources) {
      takes += 1;
    }
    const file = keep(`take-${takes}.wav`, { channels, sampleRate: rate });
    const length = (channels[0]?.length ?? 0) / rate;
    const origin = {
      name: wordsOfEdit({ range: [at, at + length], track, type: "record" }),
      source: "programmatic",
    };
    document.history.batch(() => {
      if (track !== null) {
        editSound(track);
      }
      const steps = document.steps();
      const there = (index: number) => {
        const step = steps[index];
        return step !== undefined && takesAt(takeAt(step), at);
      };
      // The takes of its place before it, side by side: the last of them, and the first.
      const last = steps.findLastIndex((step) => takesAt(takeAt(step), at));
      let first = last;
      while (first > 0 && there(first - 1)) {
        first -= 1;
      }
      for (let index = first; last >= 0 && index <= last; index += 1) {
        if (steps[index]?.on) {
          document.turnOff(index, origin);
        }
      }
      const added = document.add(
        `write(audio(${writeValue(file)}), { at: ${seconds(at)} })`,
        origin
      );
      if (
        added.ok &&
        last >= 0 &&
        typeof added.step === "number" &&
        added.step !== last + 1
      ) {
        document.move(added.step, last + 1, origin);
      }
      return added;
    });
  };
  /** A file from outside put in at its place, kept by name for the session: decoded on the page's context, the script opens it by its name. */
  const insertFile = async (
    next: Extract<WaveformEdit, { type: "insert" }>,
    source: Source
  ) => {
    const page = context();
    const address = soundSource(next.source);
    if (!(page && address)) {
      return;
    }
    const bytes = await (await fetch(address)).arrayBuffer();
    const channels = await decodeAudioChannels(page, bytes);
    const file = keep(next.name, { channels, sampleRate: page.sampleRate });
    const before = heardNow();
    if (write(next, { ...next, sound: `audio(${writeValue(file)})` }, source)) {
      guides.mark(next, source, before);
    }
  };
  let editedTrack: string | null = null;
  const record = async () => {
    const phase = recorder.phase();
    if (phase !== "idle") {
      // The browser still asking, nothing was taken: what plays goes on.
      if (phase === "recording") {
        player.pause();
      }
      const stopped = recorder.stop();
      if (stopped) {
        take(stopped);
      }
      return;
    }
    const recording = await recorder.start(() => {
      const [first, second] = soundsNow();
      return {
        at: player.time,
        track: first && second ? (editedTrack ?? nameOf(first, 0)) : null,
      };
    });
    if (recording) {
      player.play();
    }
  };
  /** What was copied, as this sound's script opens it: the files it opens kept here by name, under another where this sound's file of that name is not the same. */
  const pasted = () => {
    const copied = clipboard.get();
    if (!copied) {
      return "";
    }
    let clip = copied.script;
    for (const [file, samples] of Object.entries(copied.files)) {
      const own = sources[file];
      if (!(own && sameSamples(own, samples))) {
        const same = Object.entries(sources).find(([, each]) =>
          sameSamples(each, samples)
        )?.[0];
        const kept = same ?? keep(file, samples);
        clip = clip.replaceAll(writeValue(file), writeValue(kept));
      }
    }
    return clip;
  };
  const audition = (next: WaveformAudition | null) => {
    if (!next || elsewhere()) {
      draft.stop();
      letGo();
    } else if (auditions) {
      hold();
      draft.play(next);
    }
  };
  const ready = filled.then(run);
  if (unmade && !frozen) {
    // The sound before shows at once; what was left is made over it, a change to undo, unless another was made meanwhile.
    const { entries, redo } = document.history;
    const { length } = entries();
    ready
      .then(() => entries().length === length && redo())
      .catch(() => undefined);
  }
  const openSound: Sound["open"] = (
    { file, name: called, script: given },
    source = "programmatic"
  ) => {
    const next = file
      ? `audio(${writeValue(keep(file.name, file.samples))})`
      : (given ?? "audio(0)");
    const origin = { reason: "open", source };
    document.history.batch(() => {
      opened.set({ name: called, script: next }, origin);
      cues.set([], origin);
      return document.write(next, { name: `Open ${called}`, source });
    });
  };
  return {
    ask: (next, source) => {
      if (elsewhere() && !isWhole(next)) {
        return ELSEWHERE;
      }
      const before = heardNow();
      if (next.type === "cue") {
        cues.cue(next, source);
      } else if (next.type === "insert") {
        insertFile(next, source).catch(() => undefined);
        return { ok: true };
      } else if (next.type === "move" && next.into !== undefined) {
        if (!carry(next, source)) {
          return UNWRITTEN;
        }
      } else {
        const made: MadeEdit =
          next.type === "paste"
            ? {
                ...next,
                silence: silenceTo(next.range[1], next.track),
                sound: pasted(),
              }
            : next;
        if (!write(next, made, source)) {
          return UNWRITTEN;
        }
      }
      guides.mark(next, source, before);
      return { ok: true };
    },
    audition,
    auditionBy: (on) => {
      auditions = on;
    },
    compare: async () => {
      const text = document.text();
      const after = scripted;
      const { script: first } = opened.get();
      if (soundsNow().length > 1 || !after?.duration || text === first) {
        return null;
      }
      want("before");
      const going = () => asking === "before" && document.text() === text;
      const output = await renderScript(first, sources).catch(() => null);
      if (!(output?.length && going())) {
        giveUp("before");
        return null;
      }
      const rate = (after.channels[0]?.length ?? 0) / after.duration;
      const heard = measureLoudness(after.channels, rate).lufs;
      const was = measureLoudness(output.channels, output.sampleRate).lufs;
      const gain =
        Number.isFinite(heard) && Number.isFinite(was)
          ? Math.round((heard - was) * 10) / 10
          : 0;
      const base = runnable(first);
      asked = "";
      sound.script = gain ? `${base}.gain(${gain})` : base;
      const played = await sound.run();
      const audio = played && (await listenedPaced(played, going));
      if (!(audio && going())) {
        giveUp("before");
        return null;
      }
      hear({ audio, gain, kind: "before" });
      return { audio, gain };
    },
    copied: (next) => {
      const from = elsewhere()
        ? runnable(opened.get().script)
        : scriptOf(next?.track ?? null);
      const copy = next ? clipOf(next, from) : "";
      // The files it opens go with it, for a paste into another sound.
      const files = Object.fromEntries(
        Object.entries(sources).filter(([file]) =>
          copy.includes(writeValue(file))
        )
      );
      clipboard.set(copy ? { files, script: copy } : null);
    },
    difference: async (index) => {
      const text = document.text();
      const sounds = soundsNow();
      const chain = sounds[document.edited()]?.chain;
      const why = noDifference(sounds, chain?.steps[index]);
      if (why || !chain) {
        return { why: why || "There is no such step" };
      }
      want(index);
      const going = () => asking === index && document.text() === text;
      /** Why it does not play after all. */
      const without = (reason: string) => {
        giveUp(index);
        return { why: reason };
      };
      const missed = () =>
        without(document.text() === text ? "" : "The script changed meanwhile");
      // The chain up to `count` steps, those that run: what was kept of each.
      const upTo = (count: number) =>
        writeChain({
          ...chain,
          calls: chain.steps
            .slice(0, count)
            .filter(({ on }) => on)
            .map(({ call }) => call),
        });
      const alone = await differenceOf(
        upTo(index + 1),
        upTo(index),
        sources
      ).catch(() => null);
      if (!going()) {
        return missed();
      }
      if (!alone || "why" in alone) {
        return without(
          alone
            ? `It ${alone.why}: no difference to hear`
            : "Its sound could not be made"
        );
      }
      const peak = peakOf(alone.channels);
      if (peak === 0) {
        return without("It changes nothing here");
      }
      const level = Math.round(20 * Math.log10(peak) * 10) / 10;
      // Raised to -6 dB at its peak while it plays: its quiet changes heard, the script left as it is.
      const gain = Math.min(
        48,
        Math.max(0, Math.round((-6 - level) * 10) / 10)
      );
      const by = 10 ** (gain / 20);
      const channels = gain
        ? alone.channels.map((channel) => channel.map((sample) => sample * by))
        : alone.channels;
      asked = "";
      const played = await sound.hear({
        channels,
        sampleRate: alone.sampleRate,
      });
      const audio = played && (await listenedPaced(played, going));
      if (!(audio && going())) {
        return missed();
      }
      hear({ audio, gain, index, kind: "difference", level });
      return { audio, gain, level };
    },
    cues,
    follow,
    frozen,
    making: {
      get: () => sound.making,
      subscribe: (listener) => {
        sound.addEventListener("making", listener);
        return () => sound.removeEventListener("making", listener);
      },
    },
    dispose: () => {
      clearTimeout(following);
      for (const stop of keeping) {
        stop();
      }
      voice.remove();
      audition(null);
      recorder.stop();
      drafted.dispose();
      sound.dispose();
      watch?.dispose();
    },
    document,
    editTrack: (name) => {
      editedTrack = name;
      editSound(name);
    },
    error: () => refused,
    files: () => Object.keys(sources).sort(),
    guides,
    hearing: {
      asked: () => asking,
      get: () => hearing,
      made: () => scripted,
      subscribe: (listener) => {
        hearingListeners.add(listener);
        return () => {
          hearingListeners.delete(listener);
        };
      },
    },
    mark,
    markers: {
      get: () => shown,
      subscribe: (listener) => {
        shownListeners.add(listener);
        return () => {
          shownListeners.delete(listener);
        };
      },
    },
    link: async () => {
      await filled;
      const text = document.text();
      return {
        hash: await linkOfScript(text),
        leftOut: Object.keys(sources)
          .filter(
            (name) => !pageFiles.has(name) && text.includes(writeValue(name))
          )
          .sort(),
      };
    },
    open: openSound,
    openLink: async (hash, source = "programmatic") => {
      const carried = await scriptOfLink(hash);
      if (carried === null) {
        return null;
      }
      const { sounds } = readScript(carried);
      const name = sounds[0]?.chain.source;
      openSound(
        { name: typeof name === "string" ? name : "Untitled", script: carried },
        source
      );
      // What the page has is known once its files are there.
      await filled;
      return [...namesIn(sounds)]
        .filter((each) => !(each in sources || URL.canParse(each)))
        .sort();
    },
    opened: {
      get: opened.get,
      subscribe: (listener) => opened.subscribe(listener),
    },
    inspect,
    inspection: {
      get: () => inspected?.audio ?? null,
      step: inspectedAt,
      subscribe: (listener) => {
        inspectionListeners.add(listener);
        return () => {
          inspectionListeners.delete(listener);
        };
      },
    },
    player,
    point: (index) => {
      // A step inspected keeps its marks: pointing at another takes none.
      if (inspected) {
        return false;
      }
      const step = index === null ? undefined : document.steps()[index];
      if (!step) {
        guides.clear();
        return false;
      }
      const now = heardNow();
      guides.show(stepEditOf(step, document.text(), now?.duration ?? 0), now);
      return true;
    },
    ready,
    record,
    recorder,
    run,
    scrub,
    scrubBy: (next) => {
      method = next;
    },
    settings,
    take,
    unkept: {
      get: () => unkept,
      subscribe: (listener) => {
        unkeptListeners.add(listener);
        return () => {
          unkeptListeners.delete(listener);
        };
      },
    },
  };
}