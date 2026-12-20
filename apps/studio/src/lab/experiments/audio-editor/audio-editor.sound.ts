import type {
  ScrubDetails,
  WaveformAudition,
  WaveformClip,
  WaveformEdit,
  WaveformGainPoint,
  WaveformMarker,
  WaveformNote,
  WaveformTrack,
  WaveformTracksSettings,
  WaveformViewKind,
} from "@/components/audio-ui/waveform/core";
import { createAudition } from "@/lab/experiments/audio-editor/audio-editor.audition";
import {
  clipOf,
  createEdits,
  cuesWith,
  type Edits,
  edited,
  gainLineOf,
  type MadeEdit,
  tracksIn,
} from "@/lab/experiments/audio-editor/audio-editor.edits";
import {
  createGuides,
  type Guides,
} from "@/lab/experiments/audio-editor/audio-editor.guides";
import {
  createRecorder,
  type Recorder,
  type Take,
  wavOf,
} from "@/lab/experiments/audio-editor/audio-editor.record";
import {
  createScrub,
  type ScrubMethod,
} from "@/lab/experiments/audio-editor/audio-editor.scrub";
import { detectTransients } from "@/lib/engine/analysis/beat";
import { findNotes } from "@/lib/engine/analysis/notes";
import { detectSilences } from "@/lib/engine/analysis/silence";
import { createSilentPlayer, type Player, playerOf } from "@/lib/models/player";

/** Where audio.js's elements are served from: `bun run audiojs:build` puts them in the bench's public folder, on its own origin, so their engine can start its worker. */
const ELEMENTS = "/audiojs/elements/index.js";

/** What the experiment plays, and how to take it away. */
export interface Audio {
  /** The samples of each channel, as the engine made them. */
  channels: readonly Float32Array[];
  /** Where its sounds start and end, in seconds, as the engine found them. */
  cues: readonly number[];
  /** How long it is, in seconds. */
  duration: number;
  /** The gain line it was made with. */
  gainLine?: readonly WaveformGainPoint[];
  /** Its silences, `[from, to]` in seconds. */
  pauses: readonly (readonly [number, number])[];
  /** The sounds it is a mix of, when there are several. */
  tracks?: readonly WaveformTrack[];
}

/** The sounds of the mix, by name, and the script of each. */
const TRACKS: Record<string, string> = {
  Chime: "audio('chime.wav')",
  Handpan: "audio('handpan.wav')",
};

/** The script of a track with its edits made, or of the sound alone. */
const scriptOf = (edits: readonly MadeEdit[], track: string | null) =>
  edited(tracksIn(TRACKS, edits)[track ?? ""] ?? ALONE, edits, track);

/** What is not a letter or a digit of a name, which a script's names leave out. */
const NOT_A_NAME = /[^a-z0-9]/g;

/** A script of audio.js that plays each of `sounds` beside the others, but for those muted. */
const mixOf = (edits: readonly MadeEdit[], settings: WaveformTracksSettings) =>
  Object.entries(tracksIn(TRACKS, edits))
    .map(
      ([name, code]) =>
        `const ${name.toLowerCase().replace(NOT_A_NAME, "")} = ${edited(code, edits, name)}${settings[name]?.muted ? ".gain(-200)" : ""}`
    )
    .join("\n");

/** What is set of the tracks, as the page has it: `muted` is told when what is heard changes. */
function createSettings(
  muted: () => void,
  names: () => readonly string[] = () => Object.keys(TRACKS)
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

/** The one sound of the experiment with no tracks. */
const ALONE = "audio('chime.wav')";

/** What `<audio-sound>` is, past a player. */
type Engine = HTMLElement & {
  output: {
    channels?: Float32Array[];
    sampleRate: number;
    length: number;
  } | null;
  run: () => Promise<unknown>;
};

/** An `<audio-sound>` of `script`, kept in `into`. */
export function soundOf(into: Element, script: string) {
  const sound = document.createElement("audio-sound") as Engine;
  sound.setAttribute("script", script);
  sound.style.display = "contents";
  into.append(sound);
  return sound;
}

/** Loads audio.js's elements, once: whether their build is served. */
export async function loadEngine() {
  try {
    // An address built at run time: Vite leaves a file of `public/` to the page, and does not bundle it.
    await import(/* @vite-ignore */ new URL(ELEMENTS, location.origin).href);
    return true;
  } catch {
    return false;
  }
}

/** What `script` comes to, made by the engine in an `<audio-sound>` kept in `into` meanwhile; `null` when it made nothing. */
export async function render(into: Element, script: string) {
  const sound = soundOf(into, script);
  try {
    return await heard(sound);
  } finally {
    sound.remove();
  }
}

/** What `sound` comes to, once it is made. */
async function heard(sound: Engine) {
  await sound.run();
  const { output } = sound;
  return output?.channels
    ? listened(output.channels, output.sampleRate, output.length)
    : null;
}

/** A track with nothing left in it: it keeps its row. */
const EMPTY = { channels: [new Float32Array(0)], cues: [], pauses: [] };

/** Each sound of the mix as a track: run alone, since the mix gives one sound; one whose script is in `known` is not run again. */
async function tracksOf(
  into: Element,
  edits: readonly MadeEdit[],
  known: Map<string, WaveformTrack>
) {
  const tracks: WaveformTrack[] = [];
  for (const [name, code] of Object.entries(tracksIn(TRACKS, edits))) {
    const script = edited(code, edits, name);
    const same = known.get(script);
    const gainLine = gainLineOf(edits, name);
    if (same) {
      tracks.push({ ...same, gainLine });
      continue;
    }
    const sound = soundOf(into, script);
    // One at a time: the engine drops a run for a newer one.
    // biome-ignore lint/performance/noAwaitInLoops: see above
    const made = await heard(sound).finally(() => sound.remove());
    const audio = made ?? (sound.output?.length === 0 ? EMPTY : null);
    if (audio) {
      const cues = cuesWith(audio.cues, edits, name);
      const track = { ...audio, cues, name };
      known.set(script, track);
      tracks.push({ ...track, gainLine });
    }
  }
  return tracks;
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

/** The samples with what the engine finds in them. */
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

export interface Sound {
  /** Takes an edit made by `source`, an agent or a hand: it is made, and marked over the sound. */
  ask: (edit: WaveformEdit, source: string) => void;
  /** Plays an edit as it is being made, until `null`: of the track edited alone. What played waits, and goes on after. */
  audition: (heard: WaveformAudition | null) => void;
  /** Whether an edit being made is heard. */
  auditionBy: (on: boolean) => void;
  /** Keeps what was copied as it sounds now, for the pastes to come. */
  copied: (clip: WaveformClip | null) => void;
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
    details: { reason: string }
  ) => void;
  /** What plays: audio.js's `<audio-sound>`, or a silent player where their build is not there. */
  player: Player;
  /** Marks what the step at `index` of the edits sets, over the sound as it is; `null`, or a step not there, takes the marks off. */
  point: (index: number | null) => boolean;
  /** The sound's samples, once the engine has made it: what the waveform draws. */
  ready: Promise<Audio | null>;
  /** Records a take from the microphone at the playhead, into the track edited, the others playing; again, stops it and makes it an edit. */
  record: () => Promise<void>;
  /** The take being recorded, for the waveform to draw. */
  recorder: Recorder;
  remove: () => void;
  /** Plays the moment at `time` for as long as it is held, until `null`: of the track named alone, its band alone. What played waits, and goes on after. */
  scrub: (time: number | null, heard: ScrubDetails) => void;
  /** How a moment is heard; `null` for not at all. */
  scrubBy: (method: ScrubMethod | null) => void;
  /** What is set of each track: its height, its colour, whether it is heard. */
  settings: ReturnType<typeof createSettings>;
  /** Where the sound comes from, for the page to say. */
  source: "audio.js" | "silent";
}

/**
 * A sound to play: audio.js's `<audio-sound>` running one of its samples, or
 * a mix of two with `several`,
 * kept in `into`, and its samples for a waveform to draw. Where their build is
 * not served, a silent player of the same length stands in, so the bar still
 * has something to move.
 */
export async function createSound(
  into: Element,
  several = false
): Promise<Sound> {
  const edits = createEdits();
  const guides = createGuides(edits);
  const mark: Sound["mark"] = (markers, { reason }) => {
    if (reason !== "edit") {
      edits.mark(markers);
    }
  };
  if (!(await loadEngine())) {
    return {
      ask: (next) => edits.add(next),
      audition: () => undefined,
      auditionBy: () => undefined,
      copied: () => undefined,
      edit: () => Promise.resolve(null),
      edits,
      guides,
      mark,
      point: () => false,
      player: createSilentPlayer(8),
      ready: Promise.resolve(null),
      record: () => Promise.resolve(),
      editTrack: () => undefined,
      recorder: createRecorder(),
      remove: () => undefined,
      scrub: () => undefined,
      scrubBy: () => undefined,
      settings: createSettings(() => undefined),
      source: "silent",
    };
  }
  const sound = soundOf(into, several ? mixOf([], {}) : ALONE);
  const player = playerOf(sound as unknown as Parameters<typeof playerOf>[0]);
  const known = new Map<string, WaveformTrack>();
  let asked: readonly MadeEdit[] = [];
  /** The sound as it was last made: what a moment is heard of. */
  let now: Audio | null = null;
  const settings = createSettings(
    () => {
      sound.setAttribute("script", mixOf(asked, settings.get()));
    },
    () => Object.keys(tracksIn(TRACKS, asked))
  );
  const edit = async (all: readonly MadeEdit[]) => {
    asked = all;
    sound.setAttribute(
      "script",
      several ? mixOf(all, settings.get()) : edited(ALONE, all, null)
    );
    const audio = await heard(sound);
    const made =
      audio && several
        ? { ...audio, tracks: await tracksOf(into, all, known) }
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
  const voice = createScrub();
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
  const drafted = soundOf(into, ALONE);
  const draft = createAudition(
    drafted as unknown as Parameters<typeof createAudition>[0],
    (next, track) => scriptOf(next ? [...asked, next] : asked, track)
  );
  let auditions = true;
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
  /** Where a track ends, in seconds. */
  const endOf = (name: string) => {
    const track = now?.tracks?.find((each) => each.name === name);
    const whole = now?.channels[0]?.length;
    return now && track && whole
      ? ((track.channels[0]?.length ?? 0) * now.duration) / whole
      : 0;
  };
  /** A stretch carried into another track, or a new one under the last, with what it takes of the sound as it is now. */
  const carriedOf = (
    next: Extract<WaveformEdit, { type: "move" }>
  ): MadeEdit => {
    const all = edits.get();
    const name =
      next.into ?? `Track ${Object.keys(tracksIn(TRACKS, all)).length + 1}`;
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
  const recorder = createRecorder();
  /** A take stopped, as an edit: over what was there, and past the end of a shorter track or sound. */
  const recorded = ({ at, channels, rate, track }: Take) => {
    const length = (channels[0]?.length ?? 0) / rate;
    const end = track === null ? (now?.duration ?? 0) : endOf(track);
    const url = URL.createObjectURL(wavOf(channels, rate));
    edits.add(
      {
        range: [at, at + length],
        silence: Math.max(0, at - end),
        sound: `audio('${url}')`,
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
      ? (editedTrack ?? Object.keys(TRACKS)[0] ?? null)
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
        before?.duration
      );
      guides.mark(next, source, before);
    },
    audition,
    copied: (next) => {
      clip = next ? clipOf(next, scriptOf(edits.get(), next.track)) : "";
    },
    auditionBy: (on) => {
      auditions = on;
    },
    edit,
    edits,
    guides,
    mark,
    point: (index) => {
      const step = index === null ? undefined : edits.get()[index];
      if (!step) {
        guides.clear();
        return false;
      }
      guides.show(step, now);
      return true;
    },
    player,
    ready: edit(asked),
    record,
    recorder,
    editTrack: (name) => {
      editedTrack = name;
    },
    remove: () => {
      voice.remove();
      audition(null);
      drafted.remove();
      sound.remove();
    },
    scrub,
    scrubBy: (next) => {
      method = next;
    },
    settings,
    source: "audio.js",
  };
}
