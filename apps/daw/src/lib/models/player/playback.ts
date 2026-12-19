import { dbToGain } from "@/lib/engine/analysis";
import type { ParameterDescriptor } from "@/lib/engine/device";
import type { ArrangedAudio } from "@/lib/engine/playback";
import type { WarpMarker } from "@/lib/engine/time";
import {
  type MeterSection,
  quartersAtSeconds,
  secondsAt,
  type TimelineTempoChange,
} from "@/components/audio-ui/timeline/meter";
import { defaultNumber, numberAt } from "../automation/line";
import type { Item } from "../sequence";
import { crossedInto, isCrossed } from "../sequence/crossfades";
import {
  type AudioSource,
  beatsOf,
  type ClipSource,
  channelCountOf,
  framesOf,
  playedIn,
  type Sources,
  secondsOf,
} from "../sources";
import { swungTime } from "../time";
import {
  automationLaneId,
  returnOfSend,
  SEND_OFF,
  type Track,
} from "../tracks";

/** Two times closer than this are one, in seconds or beats. */
const NEAR = 1e-6;
/** A volume at or under this is silence, in dB: the bottom of the volume's range. */
const SILENT_DB = -70;
/** How far a pan of ±50 goes: all the way to one side. */
const PAN_RANGE = 50;

/** The arrangement's beats and seconds, through its tempo changes. */
export interface TimeMap {
  /** The beat `seconds` from the start reach. */
  beat: (seconds: number) => number;
  /** The beats the tempo changes at, after the start. */
  changes: readonly number[];
  /** The seconds from the start to `beat`; before the start, at the first tempo. */
  seconds: (beat: number) => number;
}

/** The time map of a song at `bpm` with the tempo changes `tempi`. Pure. */
export function timeMapOf(
  bpm: number,
  tempi: readonly TimelineTempoChange[] = []
): TimeMap {
  return {
    beat: (seconds) =>
      seconds < 0
        ? (seconds * bpm) / 60
        : quartersAtSeconds(seconds, bpm, tempi),
    changes: tempi.map((change) => change.at).filter((at) => at > 0),
    seconds: (beat) =>
      beat < 0 ? (beat * 60) / bpm : secondsAt(beat, bpm, tempi),
  };
}

/** An audio clip as the clip player hears it, and the sound it plays. */
export interface HeardClip {
  clip: ArrangedAudio;
  source: AudioSource;
}

/** How long a sound lasts, in seconds and in beats of its own tempo. */
const lengthOf = (source: AudioSource) => {
  const seconds = framesOf(source) / source.rate;
  return { beats: beatsOf(source, seconds), seconds };
};

/**
 * The warp of a stretch whose source beat `b` is heard at `heard(b)` seconds
 * of its own time: a marker at each end of the source and where the tempo
 * changes between, `null` when the song's tempo is the sound's all along.
 */
function warpOf(
  source: AudioSource,
  heard: (beat: number) => number,
  between: readonly number[]
): WarpMarker[] | null {
  const { beats } = lengthOf(source);
  const places = [0, beats, ...between.filter((b) => b > 0 && b < beats)];
  const markers = [...new Set(places)]
    .toSorted((a, b) => a - b)
    .map((beat) => ({
      source: secondsOf(source, beat),
      target: heard(beat),
    }));
  return markers.every(
    (marker) => Math.abs(marker.target - marker.source) < NEAR
  )
    ? null
    : markers;
}

/** The fades a clip plays, in beats: its own, or as long as a crossfade it shares with a clip beside it. */
function fadesOf(items: readonly Item[], item: Item) {
  const before = crossedInto(items, item) ? (item.crossfade ?? 0) : 0;
  const after = items.find((each) => isCrossed(item, each))?.crossfade ?? 0;
  return {
    fadeIn: Math.max(item.fadeIn ?? 0, before),
    fadeOut: Math.max(item.fadeOut ?? 0, after),
  };
}

/** What a clip sets of how its sound plays, as the clip player takes it: its own gain, its warp and how far it transposes, each left out where it is the default. */
const playingOf = (
  item: Item
): Pick<ArrangedAudio, "gain" | "transpose" | "warpMode"> => ({
  ...(item.gain ? { gain: item.gain } : {}),
  ...(item.transpose ? { transpose: item.transpose } : {}),
  ...(item.warp ? { warpMode: item.warp } : {}),
});

/**
 * The audio clips the track `track` plays, as the clip player reads them, in
 * seconds of the arrangement: each stretch of a sound a clip plays (a joined
 * clip plays several), placed through the tempo changes, its sound stretched
 * to the song's tempo where it was made at another, mirrored when reversed,
 * with the clip's fades and those of its crossfades. A deactivated clip, or
 * one with no sound, plays nothing. Pure.
 */
export function audioClipsOf(
  items: readonly Item[],
  track: string,
  sourceOf: (id: string | undefined) => ClipSource | undefined,
  time: TimeMap
): HeardClip[] {
  const lane = items.filter((item) => item.lane === track);
  return lane.flatMap((item) => {
    if (item.muted) {
      return [];
    }
    const fades = fadesOf(lane, item);
    const end = item.start + item.length;
    return playedIn(item).flatMap((played): HeardClip[] => {
      const source = sourceOf(played.source);
      if (source?.kind !== "audio" || channelCountOf(source) === 0) {
        return [];
      }
      const from = item.start + played.at;
      const to = from + played.length;
      const start = time.seconds(from);
      const length = time.seconds(to) - start;
      // Where the source's beat 0 is heard, and the beat each of the source's is heard at.
      const top = from + played.offset + played.length;
      const base = from - played.offset;
      const heard = played.reversed
        ? (beat: number) => time.seconds(top) - time.seconds(top - beat)
        : (beat: number) => time.seconds(base + beat) - time.seconds(base);
      const warp = warpOf(
        source,
        heard,
        time.changes.map((at) => (played.reversed ? top - at : at - base))
      );
      const span = heard(lengthOf(source).beats);
      const offset = played.reversed
        ? span - heard(played.offset + played.length)
        : heard(played.offset);
      const fadeIn =
        Math.abs(from - item.start) < NEAR
          ? time.seconds(item.start + fades.fadeIn) - start
          : 0;
      const fadeOut =
        Math.abs(to - end) < NEAR
          ? time.seconds(end) - time.seconds(end - fades.fadeOut)
          : 0;
      return [
        {
          clip: {
            ...playingOf(item),
            reversed: played.reversed,
            sourceLength: lengthOf(source).seconds,
            value: {
              fadeIn,
              fadeInShape: item.fadeInShape,
              fadeOut,
              fadeOutShape: item.fadeOutShape,
              length,
              offset,
              start,
            },
            ...(warp ? { warp } : {}),
          },
          source,
        },
      ];
    });
  });
}

/** A note a MIDI track plays, in beats of the arrangement: how likely it plays and how far its velocity strays, when it does. */
export interface HeardNote {
  chance?: number;
  deviation?: number;
  end: number;
  pitch: number;
  start: number;
  velocity: number;
}

/** Where a time of a clip of notes plays once its swing is heard, on the song's grid of its steps. */
const swung = (item: Item, time: number) =>
  item.swing ? swungTime(time, item.swingStep ?? 0.25, item.swing / 100) : time;

/** The notes the track `track` plays, in the order they start: those of its clips, each where its clip puts it and as far up or down as it transposes them, none of a deactivated clip and no deactivated note. Pure. */
export function notesOfTrack(
  items: readonly Item[],
  track: string,
  sources: Pick<Sources, "notesOf">
): HeardNote[] {
  return items
    .filter((item) => item.lane === track && !item.muted)
    .flatMap((item) =>
      sources
        .notesOf(item)
        .filter((note) => !note.muted)
        .map((note) => ({
          end: swung(item, item.start + note.at + note.length),
          pitch: Math.min(127, Math.max(0, note.pitch + (item.transpose ?? 0))),
          start: swung(item, item.start + note.at),
          velocity: note.velocity,
          ...(note.chance === undefined ? {} : { chance: note.chance }),
          ...(note.deviation === undefined
            ? {}
            : { deviation: note.deviation }),
        }))
    )
    .toSorted((a, b) => a.start - b.start);
}

/**
 * A note as it plays this time round, given `random` (from 0 to 1, as
 * `Math.random`): none when its chance is not met, else its velocity strayed
 * by up to its deviation, up or down as it says, held from 0 to 1. Pure.
 */
export function heardOnce(
  note: HeardNote,
  random: () => number
): HeardNote | null {
  if (note.chance !== undefined && random() >= note.chance) {
    return null;
  }
  if (!note.deviation) {
    return note;
  }
  const velocity = note.velocity + random() * note.deviation;
  return { ...note, velocity: Math.min(1, Math.max(0, velocity)) };
}

/** How a track is heard at a beat: its gain, its pan from -1 to 1, and what its own parameters stand at. */
export interface TrackMix {
  /** The keys' low-pass, in hertz. */
  cutoff?: number;
  gain: number;
  pan: number;
  /** How much goes to the room, from 0 to 1. */
  room?: number;
  /** What goes to each return track, by its id, as a gain after the fader: nothing at the send's bottom. */
  sends?: Readonly<Record<string, number>>;
}

/**
 * How `track` is heard at `beat`: its volume as a gain, nothing when it is
 * not `heard` (muted, or another soloed), its pan, and its cutoff and room
 * when it has them, and what it sends to each return after its fader, each
 * where its automation stands there, where the track
 * holds it with no points (its `values`), else at its default, or the value
 * played by hand in place of its line (`handPlayed`). Pure.
 */
export function mixAt(
  track: Pick<Track, "id" | "values">,
  parameters: readonly ParameterDescriptor[],
  pointsOf: (lane: string) => readonly Item[],
  heard: boolean,
  beat: number,
  handPlayed: (lane: string) => number | undefined = () => undefined
): TrackMix {
  const values = Object.fromEntries(
    parameters.map((parameter) => {
      const lane = automationLaneId(track.id, parameter.id);
      const points = pointsOf(lane);
      const byHand = handPlayed(lane);
      if (byHand !== undefined) {
        return [parameter.id, byHand];
      }
      return [
        parameter.id,
        points.length > 0
          ? numberAt(points, beat, parameter)
          : (track.values?.[parameter.id] ?? defaultNumber(parameter)),
      ];
    })
  );
  const volume = values.volume ?? 0;
  const sends = parameters.flatMap((parameter) => {
    const to = returnOfSend(parameter.id);
    const level = values[parameter.id] ?? SEND_OFF;
    return to === undefined
      ? []
      : [[to, level > SEND_OFF ? dbToGain(level) : 0] as const];
  });
  return {
    gain: heard && volume > SILENT_DB ? dbToGain(volume) : 0,
    pan: Math.max(-1, Math.min(1, (values.pan ?? 0) / PAN_RANGE)),
    ...(values.cutoff === undefined ? {} : { cutoff: values.cutoff }),
    ...(values.room === undefined ? {} : { room: values.room }),
    ...(sends.length > 0 ? { sends: Object.fromEntries(sends) } : {}),
  };
}

/** A stretch of the audio clock that plays the arrangement on from a place: when it starts, in seconds of the clock, where, in seconds of the arrangement, and how long. */
export interface Run {
  at: number;
  length: number;
  when: number;
}

/** Where a note ends as it is played, in beats: at the loop's end (`loopEnd`) when it is held past it, where the playback goes round. Pure. */
export const endOfNote = (note: HeardNote, loopEnd?: number) =>
  loopEnd !== undefined && note.start < loopEnd
    ? Math.min(note.end, loopEnd)
    : note.end;

/**
 * The notes of `notes` (in the order they start) held at the beat `from`,
 * begun before it: what a play that starts there plays the rest of. Pure.
 */
export function notesHeldAt(
  notes: readonly HeardNote[],
  from: number
): HeardNote[] {
  return notes.filter(
    (note) => note.start < from - NEAR && note.end > from + NEAR
  );
}

/**
 * The notes of `notes` (in the order they start) that start in `run`, each
 * with when it starts and stops on the clock: a note held past the loop's end
 * (`loopEnd`, in beats) stops there, where the playback goes round. None
 * starts before `floor`, the first frame of a play whose lead steps over the
 * place it starts from: a note due before starts then, and stops where it
 * would have. Pure.
 */
export function notesInRun(
  notes: readonly HeardNote[],
  run: Run,
  time: TimeMap,
  loopEnd?: number,
  floor = Number.NEGATIVE_INFINITY
): { note: HeardNote; start: number; stop: number }[] {
  const first = time.beat(run.at);
  const last = time.beat(run.at + run.length);
  const out: { note: HeardNote; start: number; stop: number }[] = [];
  for (const note of notes) {
    if (note.start >= last - NEAR) {
      break;
    }
    if (note.start < first - NEAR) {
      continue;
    }
    const due = run.when + time.seconds(note.start) - run.at;
    const end = endOfNote(note, loopEnd);
    const start = Math.max(due, floor);
    out.push({
      note,
      start,
      stop: Math.max(start, due + time.seconds(end) - time.seconds(note.start)),
    });
  }
  return out;
}

/**
 * A count-in's clicks, each as long before the transport plays from `from`
 * as it comes: its `beats` of `beat` quarter notes, at the tempo there, the
 * first of each bar of `bar` beats accented. Pure.
 */
export function countInClicks(
  count: { bar: number; beat: number; beats: number },
  from: number,
  time: TimeMap
): { accent: boolean; before: number }[] {
  const plays = time.seconds(from + count.beats * count.beat);
  return Array.from({ length: count.beats }, (_, index) => ({
    accent: index % count.bar === 0,
    before: plays - time.seconds(from + index * count.beat),
  }));
}

/**
 * The metronome's clicks in `run`, each when it comes on the clock: one a
 * beat of the signature it is in (a half note in 2/2, an eighth in 6/8, as
 * `sections` count them), the first of each bar accented; none before
 * `floor`, as `notesInRun` takes it. Pure.
 */
export function clicksInRun(
  sections: readonly MeterSection[],
  run: Run,
  time: TimeMap,
  floor = Number.NEGATIVE_INFINITY
): { accent: boolean; at: number }[] {
  const first = time.beat(run.at);
  const last = time.beat(run.at + run.length);
  const out: { accent: boolean; at: number }[] = [];
  for (const [index, section] of sections.entries()) {
    const end = Math.min(
      last,
      sections[index + 1]?.at ?? Number.POSITIVE_INFINITY
    );
    let count = Math.max(
      0,
      Math.ceil((first - section.at) / section.beat - NEAR)
    );
    for (
      let beat = section.at + count * section.beat;
      beat < end - NEAR;
      beat = section.at + count * section.beat
    ) {
      out.push({
        accent: count % section.beatsPerBar === 0,
        at: Math.max(floor, run.when + time.seconds(beat) - run.at),
      });
      count += 1;
    }
  }
  return out;
}

/**
 * The metronome's beats from the start to `beats` (in quarter notes), through
 * each signature as `sections` count them: an eighth a beat in 6/8, a part of
 * one between two. Where its needle stands, as `clicksInRun` clicks. Pure.
 */
export function clicksBefore(
  sections: readonly MeterSection[],
  beats: number
): number {
  let count = 0;
  for (const [index, section] of sections.entries()) {
    const next = sections[index + 1]?.at ?? Number.POSITIVE_INFINITY;
    if (beats < next) {
      return count + (beats - section.at) / section.beat;
    }
    count += (next - section.at) / section.beat;
  }
  return count;
}

/**
 * Where playback starts, in seconds of the arrangement, for a transport at
 * `beat`: `ahead` seconds on when it plays (so what the speakers play lines
 * up with the playhead), round the loop when it comes to its end. Pure.
 */
export function startOf(
  time: TimeMap,
  beat: number,
  loop: { end: number; on: boolean; start: number },
  ahead: number
): number {
  const position = time.seconds(beat) + ahead;
  if (!(loop.on && loop.end > loop.start && beat < loop.end)) {
    return position;
  }
  const start = time.seconds(loop.start);
  const end = time.seconds(loop.end);
  return position < end
    ? position
    : start + ((position - start) % (end - start));
}