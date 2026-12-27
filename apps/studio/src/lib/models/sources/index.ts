import { noteName } from "@/lib/engine/pitch";
import { DEFAULT_TEMPO } from "@/lib/engine/time";
import {
  quartersAtSeconds,
  secondsAt,
  type TimelineTempoChange,
} from "@/components/audio-ui/timeline/meter";
import type { WaveformEdit } from "@/components/audio-ui/waveform/edits";
import type { WaveformMarker } from "@/components/audio-ui/waveform/markers";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import type { Edit, Item, Sequence } from "../sequence";
import { noteValueOf, type Places, placesOf } from "../time";
import { type PatternChange, patternWith, rowStepsOf } from "./pattern";
import { type NoteShown, notesIn, playedIn, sourceIdOf } from "./played";

export {
  PATTERN_LENGTHS,
  PATTERN_ROW_LENGTHS,
  PATTERN_STEP,
  type PatternChange,
  type PatternGrid,
  patternGridOf,
  patternRowCopied,
  patternStepsOf,
  patternWith,
  rowStepsOf,
} from "./pattern";

export {
  loopTurns,
  type NoteShown,
  notesIn,
  type Played,
  playedIn,
  sourceIdOf,
  sourcePlaceIn,
} from "./played";

/** What a clip plays: a sound, or notes. */
export type SourceKind = "audio" | "midi";

/** An edit of the engine's own list over a stretch of a sound: its calls, as a script of the engine writes them (`reverse({ at: 1, d: 2 })`). */
export interface SoundCalls {
  calls: readonly string[];
  /** What it says it did. */
  label: string;
  range: readonly [number, number];
  track: null;
  type: "calls";
}

/** An edit made to a sound, as a waveform asks it or the engine's list names it: a paste carries what it puts in, as a script of the engine. */
export type SoundEdit = (WaveformEdit | SoundCalls) & {
  silence?: number;
  sound?: string;
};

/** How many frames a leaf of a kept sound sums up. */
export const LEAF = 256;

/**
 * A sound whose samples are kept in a file, not in memory: how many channels
 * and frames they hold, and their leaves, a channel each: the lowest and
 * highest sample, the sum of squares and the count of every `LEAF` frames,
 * what it is drawn and measured from.
 */
export interface KeptSound {
  channels: number;
  frames: number;
  leaves: readonly Float32Array[];
}

/** A sound, as the engine decoded or made it. */
export interface AudioSource {
  /** What it was before its first edit, as a script of the engine: what `edits` are made over. */
  base?: string;
  /** Its samples, a channel each; none for a sound `kept` in a file, which `Sources.samples` reads. */
  channels?: readonly Float32Array[];
  /** The cues put (`on`) and taken off (`off`) by hand, as a waveform marks them. */
  cues?: readonly WaveformMarker[];
  /** The edits made to it, in order, over `base`: its samples are what they made. */
  edits?: readonly SoundEdit[];
  id: string;
  /** Its samples kept in a file in place of `channels`, and what is known of them. */
  kept?: KeptSound;
  kind: "audio";
  name?: string;
  /** Samples a second. */
  rate: number;
  /** Its tempo changes, in its own beats from its start, `tempo` before the first: a take recorded through the song's changes takes them, so its beats are the song's. */
  tempi?: readonly TimelineTempoChange[];
  /** The tempo its beats are counted at: a sound made at 120 bpm lasts twice as many beats as seconds. */
  tempo: number;
}

/** Notes, in beats from the start: `lane` holds each one's MIDI pitch, as a sequence of notes has it. */
export interface MidiSource {
  id: string;
  kind: "midi";
  /** Beats it lasts. */
  length: number;
  name?: string;
  notes: readonly Item[];
  /** As a pattern of steps (a sequencer track's): how many steps a row plays before it starts again, by its pitch, when it plays fewer than the pattern's. */
  rows?: Readonly<Record<string, number>>;
}

export type ClipSource = AudioSource | MidiSource;

/** How many frames a sound's samples hold, in memory or kept in a file. */
export const framesOf = (source: AudioSource) =>
  source.channels
    ? (source.channels[0]?.length ?? 0)
    : (source.kept?.frames ?? 0);

/** How many channels a sound's samples have, in memory or kept in a file. */
export const channelCountOf = (source: AudioSource) =>
  source.channels?.length ?? source.kept?.channels ?? 0;

/** The leaves of a channel: the lowest and highest sample, the sum of squares and the count of every `LEAF` frames. Pure. */
export function leavesOf(channel: ArrayLike<number>): Float32Array {
  const leaves = new Float32Array(Math.ceil(channel.length / LEAF) * 4);
  for (let leaf = 0; leaf * LEAF < channel.length; leaf += 1) {
    const from = leaf * LEAF;
    const to = Math.min(channel.length, from + LEAF);
    let low = Number.POSITIVE_INFINITY;
    let high = Number.NEGATIVE_INFINITY;
    let squares = 0;
    for (let index = from; index < to; index += 1) {
      const sample = channel[index] ?? 0;
      low = Math.min(low, sample);
      high = Math.max(high, sample);
      squares += sample * sample;
    }
    leaves.set([low, high, squares, to - from], leaf * 4);
  }
  return leaves;
}

/** A sound's samples kept in a file in its place: what is known of them, made from `channels`. Pure. */
export const keptOf = (channels: readonly ArrayLike<number>[]): KeptSound => ({
  channels: channels.length,
  frames: channels[0]?.length ?? 0,
  leaves: channels.map(leavesOf),
});

/**
 * A list of sources with each sound that holds `channels` kept in a file in
 * their place, `kept` what is known of them: the same sound in another form.
 * The list itself when no sound of it holds them. Pure.
 */
export function keepIn(
  list: readonly ClipSource[],
  channels: readonly Float32Array[],
  kept: KeptSound
): readonly ClipSource[] {
  if (
    !list.some((each) => each.kind === "audio" && each.channels === channels)
  ) {
    return list;
  }
  return list.map((each) => {
    if (!(each.kind === "audio" && each.channels === channels)) {
      return each;
    }
    const { channels: _held, ...rest } = each;
    return { ...rest, kept };
  });
}

/** The loudest sample of a sound between two of its frames, `reads` of its samples at most, or its leaves when it is kept. */
export function peakIn(
  source: AudioSource,
  from: number,
  to: number,
  reads = PEAK_READS
) {
  const low = Math.max(0, Math.floor(from));
  const high = Math.min(framesOf(source), Math.ceil(to));
  let peak = 0;
  if (source.channels) {
    const step = Math.max(1, Math.floor((high - low) / reads));
    for (const samples of source.channels) {
      for (let index = low; index < high; index += step) {
        peak = Math.max(peak, Math.abs(samples[index] ?? 0));
      }
    }
    return peak;
  }
  for (const leaves of source.kept?.leaves ?? []) {
    for (let leaf = Math.floor(low / LEAF); leaf * LEAF < high; leaf += 1) {
      peak = Math.max(
        peak,
        Math.abs(leaves[leaf * 4] ?? 0),
        Math.abs(leaves[leaf * 4 + 1] ?? 0)
      );
    }
  }
  return peak;
}

/** How many samples of a channel a peak reads at most: enough to see a level, not every sample of a long sound. */
const PEAK_READS = 2048;

/** Beats a source lasts: a sound's at its tempo, notes' as they were given. */
export const lengthOf = (source: ClipSource) =>
  source.kind === "midi"
    ? source.length
    : beatsOf(source, framesOf(source) / source.rate);

/** Seconds of a sound a number of its beats is, through its tempo changes. */
export const secondsOf = (source: AudioSource, beats: number) =>
  secondsAt(beats, source.tempo, source.tempi);

/** Beats of a sound a number of its seconds is, through its tempo changes: what `secondsOf` gives, turned round. */
export const beatsOf = (source: AudioSource, heard: number) =>
  quartersAtSeconds(heard, source.tempo, source.tempi);

const AGENT_ITEMS = 50;
/** The tempos a sound may be counted at, in BPM. */
export const TEMPO_RANGE = [20, 999] as const;

const refuse = (error: string) => ({ error, ok: false as const });

/** Two times closer than this are one, in seconds or beats. */
const NEAR = 1e-6;

/** A warp marker of a sound: the moment `second` of it falls on its beat `beat`. */
export interface WarpMarker {
  beat: number;
  second: number;
}

/** A sound's warp markers, by beat: one where each tempo change of it starts, at the second of the sound it falls on. Pure. */
export const warpMarkersOf = (source: AudioSource): WarpMarker[] =>
  (source.tempi ?? []).map(({ at }) => ({
    beat: at,
    second: secondsOf(source, at),
  }));

/**
 * The tempo and the tempo changes that put each of `markers` where it says,
 * from the sound's start at its first beat to its end, kept on the beat it
 * fell on: a change at each marker, the same tempo as the one before or not.
 * `null` when they do not go one after the other, in beats and in seconds.
 * Pure.
 */
export function tempoOfMarkers(
  source: AudioSource,
  markers: readonly WarpMarker[]
): Pick<AudioSource, "tempi" | "tempo"> | null {
  const seconds = framesOf(source) / source.rate;
  const points = [
    { beat: 0, second: 0 },
    ...markers.toSorted((a, b) => a.beat - b.beat),
    { beat: beatsOf(source, seconds), second: seconds },
  ];
  const tempos = points.slice(1).map((point, index) => {
    const before = points[index] as WarpMarker;
    return ((point.beat - before.beat) * 60) / (point.second - before.second);
  });
  if (
    !tempos.every(
      (bpm) =>
        Number.isFinite(bpm) && bpm >= TEMPO_RANGE[0] && bpm <= TEMPO_RANGE[1]
    )
  ) {
    return null;
  }
  const tempi = markers
    .toSorted((a, b) => a.beat - b.beat)
    .map(({ beat }, index) => ({ at: beat, bpm: tempos[index + 1] as number }));
  return {
    tempo: tempos[0] as number,
    ...(tempi.length > 0 ? { tempi } : {}),
  };
}

/**
 * A sound's tempo from a warp map, each marker a second of the sound (its
 * `source`) heard at a time of the song at `bpm` (its `target`): a tempo for
 * each stretch between two markers, counted from the sound's own start, and
 * the beat of the sound the first marker is at, where a clip of it starts.
 * What `autoWarp` gives a file dropped in becomes this. Pure.
 */
export function tempoOfWarp(
  markers: readonly { source: number; target: number }[],
  bpm: number
): Pick<AudioSource, "tempi" | "tempo"> & { offset: number } {
  const stretches = markers.slice(1).flatMap((marker, index) => {
    const before = markers[index] as { source: number; target: number };
    const seconds = marker.source - before.source;
    return seconds > NEAR
      ? [
          {
            at: (before.target * bpm) / 60,
            bpm: ((marker.target - before.target) * bpm) / seconds,
          },
        ]
      : [];
  });
  const [first] = stretches;
  const [start] = markers;
  if (!(first && start)) {
    return { offset: ((start?.source ?? 0) * bpm) / 60, tempo: bpm };
  }
  // The sound's beat at its first marker: its seconds there at the first stretch's tempo.
  const offset = (start.source * first.bpm) / 60;
  const shift = offset - first.at;
  const tempi = stretches
    .slice(1)
    .filter(
      (each, index) => Math.abs(each.bpm - (stretches[index]?.bpm ?? 0)) > NEAR
    )
    .map((each) => ({ at: each.at + shift, bpm: each.bpm }));
  return {
    offset,
    tempo: first.bpm,
    ...(tempi.length > 0 ? { tempi } : {}),
  };
}
const SECONDS = 1000;
const seconds = (value: number) => Math.round(value * SECONDS) / SECONDS;

export interface Sources {
  /** Gives `source` to the clips that name it. */
  add: (source: ClipSource, origin?: ChangeOrigin) => ModelCallResult;
  readonly agent: AgentFace;
  readonly confirm?: string;
  get: () => readonly ClipSource[];
  readonly id: string;
  /**
   * A clip of notes from `from` to `to` on `lane`, in beats, playing a new
   * MIDI source of its own, empty: `length` beats of it, the clip's length
   * unless told, looped across the clip. Named `name`, "Clip" unless told,
   * its id `id` when no source has it.
   * One step.
   */
  insert: (
    lane: string,
    from: unknown,
    to: unknown,
    made?: { id?: string; length?: number; name?: string },
    origin?: ChangeOrigin
  ) => ModelCallResult & { clip?: string; source?: string };
  /**
   * Makes a new MIDI source of the notes the clips `parts` play, each where
   * the clip starts, as they sound: their loops and transpositions played
   * out, those of a deactivated clip deactivated. It lasts `length` beats.
   * Refused when one of them plays a sound.
   */
  join: (
    parts: readonly Item[],
    made: { lane: string; length: number; name?: string },
    origin?: ChangeOrigin
  ) => ModelCallResult & { source?: string };
  /** What a clip plays, `audio` or `midi`: its source's kind, a joined clip's parts', or none for a clip with no source given. */
  kindOf: (clip: Item) => SourceKind | undefined;
  readonly label: string;
  /** Where a clip loops, `[start, end]` in beats of what it plays: its own loop, else a MIDI clip's whole source, else nowhere. */
  loopOf: (clip: Item) => readonly [number, number] | undefined;
  /** The notes a MIDI clip plays, in its own time; none for a sound. */
  notesOf: (clip: Item) => NoteShown[];
  /** A clip's own source: when another clip plays the one it plays, a copy is made for it alone, its `source` changed in the same step. */
  own: (
    clip: string,
    origin?: ChangeOrigin
  ) => ModelCallResult & { source?: string };
  /**
   * Pins the moment `second` of a sound on its beat `beat`, with a warp marker
   * there, or moves the one on that beat: the sound either side stretches to
   * meet it, its other markers and its end on their beats. One step.
   */
  pin: (
    id: string,
    second: unknown,
    beat: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /**
   * The notes a clip draws for now, in place of its source's, while they are
   * edited; none gives it its source's back. Told as a change of a gesture,
   * never committed, so no step of undo.
   */
  preview: (clip: string, notes: readonly Item[] | undefined) => void;
  /** How far a clip's edges reach in what it plays, in beats: its source's length while it plays it once; none while it loops, its turns going on, nor for a joined clip or one with no source. */
  reachOf: (clip: Item) => number | undefined;
  /** A sound's samples: those it holds, or those kept in a file, read; `null` when there are none to read. */
  samples: (id: string) => Promise<readonly Float32Array[] | null>;
  /** Puts back a whole list of sources, as undo does. */
  set: (value: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** A MIDI source's notes, in place of the ones it had: one step. */
  setNotes: (
    id: string,
    notes: readonly Item[],
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /**
   * A pattern of steps after a change, for its rows of `pitches` (a drum
   * rack's pads): their steps, its length in steps, a row's own length. Every
   * clip that plays it plays the change. One step.
   */
  setPattern: (
    id: string,
    pitches: readonly number[],
    change: PatternChange,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** A sound's samples, and what they were made with, in place of the ones it had: one step. */
  setSound: (
    id: string,
    sound: Partial<
      Pick<AudioSource, "base" | "channels" | "cues" | "edits" | "rate">
    >,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** A source by its id. */
  source: (id: string | undefined) => ClipSource | undefined;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** Counts a sound's beats at another tempo, from 20 to 999 BPM, its tempo changes with it: what plays it then plays more or less of it in the same beats, in time with the song. One step. */
  tempo: (id: string, bpm: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Takes away a sound's warp marker on its beat `beat`: the sound between the markers either side stretches evenly. One step. */
  unpin: (id: string, beat: unknown, origin?: ChangeOrigin) => ModelCallResult;
}

/**
 * What the clips of an arrangement play, with no framework and no DOM: the
 * app's sounds and notes, by id, which a clip's `source` names (its name
 * without one). A clip shows the stretch of it it plays; its pieces and its
 * copies share it, until its notes are edited (`own`). An agent reads each
 * source, and what the clips selected play.
 */
export function createSources(options: {
  /** Makes the commits of several models one step: a history's `batch`. */
  batch?: <T>(run: () => T) => T;
  confirm?: string;
  id?: string;
  initial?: readonly ClipSource[];
  label?: string;
  /** What names a place in bars, for an agent. */
  places?: Places;
  /** Reads the samples of a sound kept in a file (`kept`): `null` when they cannot be. */
  load?: (source: AudioSource) => Promise<readonly Float32Array[] | null>;
  /** The clips that play them. */
  sequence: Sequence;
}): Sources {
  const { sequence } = options;
  const batch = options.batch ?? (<T>(run: () => T) => run());
  const places = options.places ?? placesOf(DEFAULT_TEMPO);
  const listeners = new Set<(change: ModelChange) => void>();
  let sources: readonly ClipSource[] = options.initial ?? [];
  /** The notes clips draw while they are edited, by clip. */
  const previews = new Map<string, readonly Item[]>();

  const replace = (
    next: readonly ClipSource[],
    origin: ChangeOrigin,
    reason: string
  ) => {
    const previous = sources;
    sources = next;
    const change = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      value: sources,
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
      listener({ ...change, type: "commit" });
    }
    return { ok: true } as const;
  };

  const source: Sources["source"] = (id) =>
    id === undefined ? undefined : sources.find((each) => each.id === id);

  const kindOf: Sources["kindOf"] = (clip) => {
    const kinds = new Set(
      playedIn(clip).flatMap((each) => source(each.source)?.kind ?? [])
    );
    return kinds.size === 1 ? [...kinds][0] : undefined;
  };

  const loopOf: Sources["loopOf"] = (clip) => {
    if (clip.loop !== undefined) {
      return clip.loop ?? undefined;
    }
    const own = clip.parts ? undefined : source(sourceIdOf(clip));
    return own?.kind === "midi" && lengthOf(own) > 0
      ? [0, lengthOf(own)]
      : undefined;
  };

  const reachOf: Sources["reachOf"] = (clip) => {
    if (clip.parts || loopOf(clip)) {
      return;
    }
    const own = source(sourceIdOf(clip));
    return own ? lengthOf(own) : undefined;
  };

  const notesOf: Sources["notesOf"] = (clip) => {
    // A joined clip's parts play sources of their own: none is edited through it.
    const previewed = clip.parts ? undefined : previews.get(clip.id);
    return playedIn(clip, loopOf(clip)).flatMap((each) => {
      const own = source(each.source);
      return own?.kind === "midi" ? notesIn(previewed ?? own.notes, each) : [];
    });
  };

  const preview: Sources["preview"] = (clip, notes) => {
    if (notes === previews.get(clip)) {
      return;
    }
    if (notes) {
      previews.set(clip, notes);
    } else {
      previews.delete(clip);
    }
    for (const listener of listeners) {
      listener({
        gesture: true,
        previous: sources,
        reason: "preview",
        source: "programmatic",
        type: "change",
        value: sources,
      });
    }
  };

  const add: Sources["add"] = (made, origin = {}) => {
    if (source(made.id)) {
      return { error: `A source is ${made.id} already.`, ok: false };
    }
    return replace([...sources, made], origin, "add");
  };

  const set: Sources["set"] = (value, origin = {}) => {
    if (!Array.isArray(value)) {
      return { error: "A list of sources is an array.", ok: false };
    }
    return replace(
      value.filter(
        (each): each is ClipSource =>
          typeof each?.id === "string" &&
          (each.kind === "audio" || each.kind === "midi")
      ),
      origin,
      "set"
    );
  };

  const setNotes: Sources["setNotes"] = (id, notes, origin = {}) => {
    const found = source(id);
    if (found?.kind !== "midi") {
      return {
        error: found
          ? `${id} is a sound: it has no notes.`
          : `No source is ${id}.`,
        ok: false,
      };
    }
    return replace(
      sources.map((each) => (each.id === id ? { ...found, notes } : each)),
      origin,
      "notes"
    );
  };

  const setPattern: Sources["setPattern"] = (
    id,
    pitches,
    change,
    origin = {}
  ) => {
    const found = source(id);
    if (found?.kind !== "midi") {
      return refuse(
        found ? `${id} is a sound: it has no steps.` : `No source is ${id}.`
      );
    }
    const { rows: _was, ...rest } = found;
    return replace(
      sources.map((each) =>
        each.id === id
          ? { ...rest, ...patternWith(found, pitches, change) }
          : each
      ),
      origin,
      "pattern"
    );
  };

  /** An agent's `steps`: the row of a pitch in a pattern, the steps it names on (from 0) and the others off, at a velocity when it gives one. */
  const stepsOn = (args: readonly unknown[], origin: ChangeOrigin) => {
    const [id, pitch, on, velocity] = args;
    if (
      !(
        typeof pitch === "number" &&
        Array.isArray(on) &&
        on.every((step) => Number.isInteger(step) && step >= 0)
      )
    ) {
      return refuse(
        "Steps are a source, a pitch and the steps on, counted from 0."
      );
    }
    const found = source(String(id));
    const steps = found?.kind === "midi" ? rowStepsOf(found, pitch) : on.length;
    const cells = Array.from({ length: steps }, (_, at) => on.includes(at));
    // Without a velocity, the steps keep theirs.
    const velocities =
      typeof velocity === "number"
        ? [cells.map(() => Math.min(1, Math.max(0.01, velocity)))]
        : undefined;
    return setPattern(
      String(id),
      [pitch],
      { pattern: [cells], velocities },
      origin
    );
  };

  /** A sound with other warp markers, one step; or why it takes none. */
  const rewarp = (
    id: string,
    markers: (found: AudioSource) => readonly WarpMarker[] | string,
    origin: ChangeOrigin,
    reason: string
  ): ModelCallResult => {
    const found = source(id);
    if (found?.kind !== "audio") {
      return refuse(
        found
          ? `${id} is notes: it has no warp markers.`
          : `No source is ${id}.`
      );
    }
    const next = markers(found);
    if (typeof next === "string") {
      return refuse(next);
    }
    const warped = tempoOfMarkers(found, next);
    if (!warped) {
      return refuse(
        `A warp marker stays between the ones either side of it, in beats and in seconds, the sound between them from ${TEMPO_RANGE[0]} to ${TEMPO_RANGE[1]} BPM.`
      );
    }
    const { tempi: _was, ...rest } = found;
    replace(
      sources.map((each) => (each.id === id ? { ...rest, ...warped } : each)),
      origin,
      reason
    );
    return { markers: next.length, ok: true };
  };

  const pin: Sources["pin"] = (id, second, beat, origin = {}) =>
    rewarp(
      id,
      (found) => {
        if (
          typeof second !== "number" ||
          typeof beat !== "number" ||
          !(second > 0 && beat > 0)
        ) {
          return `A warp marker pins a second of the sound after its start on a beat after its first. ${JSON.stringify([second, beat])} does not.`;
        }
        return [
          ...warpMarkersOf(found).filter(
            (marker) => Math.abs(marker.beat - beat) > NEAR
          ),
          { beat, second },
        ];
      },
      origin,
      "pin"
    );

  const unpin: Sources["unpin"] = (id, beat, origin = {}) =>
    rewarp(
      id,
      (found) => {
        const markers = warpMarkersOf(found);
        const kept = markers.filter(
          (marker) =>
            typeof beat !== "number" || Math.abs(marker.beat - beat) > NEAR
        );
        return kept.length < markers.length
          ? kept
          : `No warp marker of ${id} is on its beat ${JSON.stringify(beat)}.`;
      },
      origin,
      "unpin"
    );

  const tempo: Sources["tempo"] = (id, bpm, origin = {}) => {
    const found = source(id);
    if (found?.kind !== "audio") {
      return refuse(
        found ? `${id} is notes: it has no tempo.` : `No source is ${id}.`
      );
    }
    if (
      typeof bpm !== "number" ||
      !Number.isFinite(bpm) ||
      bpm < TEMPO_RANGE[0] ||
      bpm > TEMPO_RANGE[1]
    ) {
      return refuse(
        `A sound's tempo is a number of BPM from ${TEMPO_RANGE[0]} to ${TEMPO_RANGE[1]}. ${JSON.stringify(bpm)} is not.`
      );
    }
    const ratio = bpm / found.tempo;
    replace(
      sources.map((each) =>
        each.id === id
          ? {
              ...found,
              tempo: bpm,
              ...(found.tempi
                ? {
                    tempi: found.tempi.map((change) => ({
                      ...change,
                      at: change.at * ratio,
                      bpm: change.bpm * ratio,
                    })),
                  }
                : {}),
            }
          : each
      ),
      origin,
      "tempo"
    );
    return { ok: true, tempo: bpm };
  };

  const setSound: Sources["setSound"] = (id, sound, origin = {}) => {
    const found = source(id);
    if (found?.kind !== "audio") {
      return {
        error: found
          ? `${id} is notes: it has no sound.`
          : `No source is ${id}.`,
        ok: false,
      };
    }
    // Samples given in memory take the place of those kept in a file.
    const { kept: _kept, ...held } = found;
    const next = sound.channels
      ? { ...held, ...sound }
      : { ...found, ...sound };
    return replace(
      sources.map((each) => (each.id === id ? next : each)),
      origin,
      "sound"
    );
  };

  /** The clips that play a source, on every lane, a joined clip's parts counting. */
  const playing = (id: string) =>
    sequence
      .get()
      .filter((item) => playedIn(item).some((each) => each.source === id));

  const freeId = (base: string) => {
    let count = 2;
    while (source(`${base}-${count}`)) {
      count += 1;
    }
    return `${base}-${count}`;
  };

  /** An id no source has, for the notes of a clip named `name` on `lane`. */
  const idFor = (lane: string, name: string) =>
    freeId(`${lane}-${name.toLowerCase().replace(SPACES, "-")}`);

  const join: Sources["join"] = (parts, made, origin = {}) => {
    if (!parts.every((part) => kindOf(part) === "midi")) {
      return refuse("Only clips of notes join into one of their notes.");
    }
    const name = made.name ?? "Clip";
    const id = idFor(made.lane, name);
    const notes = parts.flatMap((part) =>
      notesOf(part).map(
        ({ at, muted, pitch, ...held }): Omit<Item, "id"> => ({
          ...held,
          lane: String(
            Math.min(127, Math.max(0, pitch + (part.transpose ?? 0)))
          ),
          start: part.start + at,
          ...(muted || part.muted ? { muted: true } : {}),
        })
      )
    );
    replace(
      [
        ...sources,
        {
          id,
          kind: "midi",
          length: made.length,
          name,
          notes: notes.map((note, index) => ({ ...note, id: `note-${index}` })),
        },
      ],
      origin,
      "join"
    );
    return { ok: true, source: id };
  };

  const insert: Sources["insert"] = (
    lane,
    from,
    to,
    made = {},
    origin = {}
  ) => {
    const start = typeof from === "number" ? from : places.parse(from);
    const end = typeof to === "number" ? to : places.parse(to);
    if (start === undefined || end === undefined || end <= start || start < 0) {
      return refuse("A clip goes from a place to a later one.");
    }
    const length = made.length ?? end - start;
    if (!(length > 0)) {
      return refuse("A clip's notes last some beats.");
    }
    const name = made.name ?? "Clip";
    const id = made.id && !source(made.id) ? made.id : idFor(lane, name);
    return batch(() => {
      replace(
        [...sources, { id, kind: "midi", length, name, notes: [] }],
        origin,
        "insert"
      );
      const done = sequence.edit(
        [
          {
            item: { lane, length: end - start, name, source: id, start },
            type: "add",
          },
        ],
        {
          reason: origin.reason ?? "insert",
          source: origin.source ?? "programmatic",
        }
      );
      const { added } = done as { added?: readonly string[] };
      return done.ok ? { clip: added?.[0], ok: true, source: id } : done;
    });
  };

  const own: Sources["own"] = (asked, origin = {}) => {
    const clip = sequence.get().find((item) => item.id === asked);
    if (!clip) {
      return { error: `No clip is ${asked}.`, ok: false };
    }
    if (clip.parts) {
      return {
        error: "A joined clip plays several sources: edit one of its own.",
        ok: false,
      };
    }
    const id = sourceIdOf(clip);
    const found = source(id);
    if (!(id !== undefined && found)) {
      return { error: `${clip.name ?? asked} plays no source.`, ok: false };
    }
    if (playing(id).every((item) => item.id === clip.id)) {
      return { ok: true, source: id };
    }
    const copy = { ...found, id: freeId(id.replace(TRAILING_COPY, "")) };
    return batch(() => {
      replace([...sources, copy], origin, "own");
      const edits: Edit[] = [
        { fields: { source: copy.id }, id: clip.id, type: "set" },
      ];
      const done = sequence.edit(edits, {
        reason: origin.reason ?? "own",
        source: origin.source ?? "programmatic",
      });
      return done.ok ? { ok: true, source: copy.id } : done;
    });
  };

  const describe = (each: ClipSource) => ({
    id: each.id,
    kind: each.kind,
    length: noteValueOf(lengthOf(each), DEFAULT_TEMPO),
    ...(each.name ? { name: each.name } : {}),
    ...(each.kind === "midi"
      ? {
          notes: each.notes.length,
          ...(each.rows ? { rows: each.rows } : {}),
        }
      : {
          channels: channelCountOf(each),
          seconds: seconds(framesOf(each) / each.rate),
          ...(each.edits?.length ? { edits: each.edits.length } : {}),
          ...(each.cues?.length ? { cues: each.cues.length } : {}),
          ...(each.tempi?.length
            ? {
                markers: warpMarkersOf(each).map(({ beat, second }) => ({
                  beat,
                  second: seconds(second),
                })),
              }
            : {}),
        }),
  });

  /** What a clip plays, as an agent reads it: its notes by name and place, or the seconds of its sound; how long its loop is, when it loops. */
  const contentOf = (clip: Item) => {
    const kind = kindOf(clip);
    const loop = loopOf(clip);
    const looped = loop
      ? { loop: noteValueOf(loop[1] - loop[0], DEFAULT_TEMPO) }
      : {};
    if (kind === "midi") {
      const notes = notesOf(clip);
      return {
        kind,
        ...looped,
        notes: notes.slice(0, AGENT_ITEMS).map((note) => ({
          length: noteValueOf(note.length, DEFAULT_TEMPO),
          note: noteName(note.pitch),
          place: places.nameOf(clip.start + note.at),
          velocity: Math.round(note.velocity * 100) / 100,
        })),
        ...(notes.length > AGENT_ITEMS
          ? { more: notes.length - AGENT_ITEMS }
          : {}),
      };
    }
    if (kind === "audio") {
      return {
        kind,
        ...looped,
        sound: playedIn(clip, loop).flatMap((each) => {
          const sound = source(each.source);
          return sound?.kind === "audio"
            ? [
                {
                  from: places.nameOf(clip.start + each.at),
                  reversed: each.reversed,
                  seconds: [
                    seconds(secondsOf(sound, each.offset)),
                    seconds(secondsOf(sound, each.offset + each.length)),
                  ],
                  source: sound.id,
                },
              ]
            : [];
        }),
      };
    }
    return { kind: "none" };
  };

  return {
    add,
    agent: {
      actions: [
        "tempo",
        "pin",
        "unpin",
        "insert",
        "steps",
        "patternLength",
        "rowLength",
      ],
      call: (action, args, origin) => {
        switch (action) {
          case "insert":
            return insert(
              String(args[0]),
              args[1],
              args[2],
              typeof args[3] === "string" ? { name: args[3] } : {},
              origin
            );
          case "steps":
            return stepsOn(args, origin);
          case "patternLength":
            return typeof args[1] === "number" && args[1] >= 1
              ? setPattern(String(args[0]), [], { steps: args[1] }, origin)
              : refuse("A pattern lasts a number of steps, 1 or more.");
          case "rowLength":
            return typeof args[1] === "number" &&
              (typeof args[2] === "number" || args[2] === null)
              ? setPattern(
                  String(args[0]),
                  [args[1]],
                  { rows: { [String(args[1])]: args[2] } },
                  origin
                )
              : refuse(
                  "A row's length is a pitch and a number of steps, or null for the pattern's."
                );
          case "tempo":
            return tempo(String(args[0]), args[1], origin);
          case "pin":
            return pin(String(args[0]), args[1], args[2], origin);
          case "unpin":
            return unpin(String(args[0]), args[1], origin);
          default:
            return refuse(
              "A clip's notes are edited in the clip view; a clip of notes of its own is made by `insert`, a pattern's steps are set by `steps`, its length by `patternLength`, a row's by `rowLength`; a sound's tempo is set by `tempo`, its warp markers by `pin` and `unpin`."
            );
        }
      },
      component: "sources",
      read: () => {
        const chosen = new Set(sequence.selection());
        return {
          selected: sequence
            .get()
            .filter((item) => chosen.has(item.id))
            .slice(0, AGENT_ITEMS)
            .map((item) => ({
              clip: item.name ?? item.id,
              ...contentOf(item),
            })),
          sources: sources.slice(0, AGENT_ITEMS).map(describe),
        };
      },
    },
    confirm: options.confirm,
    get: () => sources,
    id: options.id ?? "sources",
    insert,
    join,
    kindOf,
    label: options.label ?? "Sources",
    loopOf,
    notesOf,
    own,
    pin,
    preview,
    reachOf,
    set,
    samples: (id) => {
      const found = source(id);
      if (found?.kind !== "audio") {
        return Promise.resolve(null);
      }
      if (found.channels) {
        return Promise.resolve(found.channels);
      }
      return options.load ? options.load(found) : Promise.resolve(null);
    },
    setNotes,
    setPattern,
    setSound,
    source,
    tempo,
    unpin,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The spaces of a name, which its slug writes as dashes. */
const SPACES = /\s+/g;

/** The number a copy's id ends with, which the next copy's replaces. */
const TRAILING_COPY = /-\d+$/;

/** What a track holds: sounds, notes, notes as steps (a sequencer's patterns), the tracks of a group, or what the others send it. */
export type TrackKind = SourceKind | "group" | "main" | "return" | "sequencer";

/** Whether a track of `kind` plays notes through its instrument: a MIDI track, or a sequencer track, whose clips are patterns of steps. */
export const playsNotes = (kind: TrackKind | undefined) =>
  kind === "midi" || kind === "sequencer";

/** What a clip plays that a track of `kind` takes: a sequencer track's patterns are notes. */
export const takenBy = (kind: TrackKind) =>
  kind === "sequencer" ? "midi" : kind;

const KIND_NAMES: Record<TrackKind, string> = {
  audio: "an audio track",
  group: "a group track",
  main: "the main track",
  midi: "a MIDI track",
  return: "a return track",
  sequencer: "a sequencer track",
};
const PLAYS: Record<SourceKind, string> = {
  audio: "plays a sound",
  midi: "plays notes",
};

/** What a clip plays and what a lane takes, as the sources and the tracks say. */
export interface Kinds {
  /** What a clip plays. */
  clip: (clip: Item) => SourceKind | undefined;
  /** What a lane takes: its track's kind. A group or a return takes no clip. */
  lane: (lane: string) => TrackKind | undefined;
}

/**
 * Refuses a clip put on a lane of the other kind: a sound on a MIDI track,
 * notes on an audio one, whoever puts it there, a drag, a paste, a comp or
 * an agent, saying why. A clip with no source, or a lane with no kind, goes
 * anywhere. Returns how to stop.
 */
export function holdKinds(sequence: Sequence, kinds: Kinds) {
  return sequence.guard((edits, details) => {
    const byId = new Map(sequence.get().map((item) => [item.id, item]));
    for (const edit of edits) {
      if (edit.type === "remove") {
        continue;
      }
      const item =
        edit.type === "add"
          ? (edit.item as Item)
          : ({ ...byId.get(edit.id), ...edit.fields } as Item);
      if (!item.lane) {
        continue;
      }
      const lane = kinds.lane(item.lane);
      const clip = kinds.clip(item);
      if (lane && clip && takenBy(lane) !== clip) {
        details.cancel(
          `${sequence.laneName(item.lane)} is ${KIND_NAMES[lane]}, and ${item.name ?? "the clip"} ${PLAYS[clip]}.`
        );
        return;
      }
    }
  });
}