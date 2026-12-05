/**
 * The song's meter in the timeline's units, quarter notes from the start: the
 * time signatures and their changes, the tempo and its changes. Pure, with no
 * element: where a bar falls, what a place is called, how long a stretch
 * lasts. A tempo counts quarter notes a minute whatever the signature says.
 */

/** A bar's count of beats, and the note a beat is (4 a quarter, 8 an eighth). */
export interface TimelineSignature {
  beatsPerBar: number;
  beatUnit: number;
}

/** A signature from `at` on, in quarter notes. */
export interface TimelineSignatureChange extends TimelineSignature {
  at: number;
}

/** A tempo from `at` on, in quarter notes: quarter notes a minute. */
export interface TimelineTempoChange {
  at: number;
  bpm: number;
  /** Whether the tempo moves evenly from here to the next change's, in place of holding until it. */
  ramp?: boolean;
}

/** A stretch of one signature: where it starts, the number of its first bar, and its bar and beat in quarter notes. */
export interface MeterSection extends TimelineSignature {
  at: number;
  /** A bar, in quarter notes. */
  bar: number;
  /** A beat, in quarter notes: a half in 6/8. */
  beat: number;
  /** The number of its first bar, counted from one. */
  firstBar: number;
}

/** A place in bars, beats and sixteenths, each counted from one. */
export interface MeterPlace {
  bar: number;
  beat: number;
  sixteenth: number;
}

const EPSILON = 1e-9;
/** A sixteenth note, in quarter notes. */
const SIXTEENTH = 0.25;

const isSignature = ({ beatsPerBar, beatUnit }: TimelineSignature) =>
  Number.isInteger(beatsPerBar) &&
  beatsPerBar >= 1 &&
  [1, 2, 4, 8, 16].includes(beatUnit);

const sectionOf = (
  { beatsPerBar, beatUnit }: TimelineSignature,
  at: number,
  firstBar: number
): MeterSection => ({
  at,
  bar: (beatsPerBar * 4) / beatUnit,
  beat: 4 / beatUnit,
  beatsPerBar,
  beatUnit,
  firstBar,
});

/**
 * The stretches of the song by signature, in order: `signature` from the
 * start, then each change that is one, the last of several at one place. A
 * change between two bar lines starts a bar there, the one before cut short.
 */
export function sectionsOf(
  signature: TimelineSignature,
  changes: readonly TimelineSignatureChange[] = []
): MeterSection[] {
  const byPlace = new Map<number, TimelineSignature>([
    [0, isSignature(signature) ? signature : { beatUnit: 4, beatsPerBar: 4 }],
  ]);
  for (const change of changes) {
    if (Number.isFinite(change.at) && isSignature(change)) {
      byPlace.set(Math.max(0, change.at), change);
    }
  }
  const sections: MeterSection[] = [];
  for (const [at, held] of [...byPlace].sort(([a], [b]) => a - b)) {
    const last = sections.at(-1);
    const firstBar = last
      ? last.firstBar + Math.ceil((at - last.at) / last.bar - EPSILON)
      : 1;
    sections.push(sectionOf(held, at, firstBar));
  }
  return sections;
}

/** The section `at` is in. */
export const sectionAt = (sections: readonly MeterSection[], at: number) =>
  sections.findLast((each) => each.at <= at + EPSILON) ??
  (sections[0] as MeterSection);

/** Where `at` quarter notes fall, in bars, beats and sixteenths. */
export function placeAt(
  sections: readonly MeterSection[],
  at: number
): MeterPlace {
  const value = Number.isFinite(at) ? Math.max(0, at) : 0;
  const section = sectionAt(sections, value);
  const into = value - section.at;
  const bars = Math.floor(into / section.bar + EPSILON);
  const inBar = into - bars * section.bar;
  const beats = Math.floor(inBar / section.beat + EPSILON);
  const sixteenths = Math.floor(
    (inBar - beats * section.beat) / SIXTEENTH + EPSILON
  );
  return {
    bar: section.firstBar + bars,
    beat: beats + 1,
    sixteenth: sixteenths + 1,
  };
}

/** The quarter notes a place names, or `undefined` for a place the meter does not have. */
export function quartersAt(
  sections: readonly MeterSection[],
  { bar, beat, sixteenth }: MeterPlace
): number | undefined {
  const section = sections.findLast((each) => each.firstBar <= bar);
  if (!section || bar < 1 || beat < 1 || sixteenth < 1) {
    return;
  }
  const following = sections[sections.indexOf(section) + 1];
  const start = section.at + (bar - section.firstBar) * section.bar;
  // A bar cut short by the next change has the beats that fit in it.
  const length = following
    ? Math.min(section.bar, following.at - start)
    : section.bar;
  const value = start + (beat - 1) * section.beat + (sixteenth - 1) * SIXTEENTH;
  const inside =
    beat <= section.beatsPerBar &&
    (sixteenth - 1) * SIXTEENTH < section.beat - EPSILON &&
    value < start + length - EPSILON;
  return inside && length > EPSILON ? value : undefined;
}

/** The bar lines of `[start, end]`, in quarter notes, with their bar's number. */
export function barLines(
  sections: readonly MeterSection[],
  [start, end]: readonly [number, number]
): { bar: number; value: number }[] {
  const lines: { bar: number; value: number }[] = [];
  sections.forEach((section, index) => {
    const until = sections[index + 1]?.at ?? Number.POSITIVE_INFINITY;
    const first = Math.max(
      0,
      Math.ceil((start - section.at) / section.bar - EPSILON)
    );
    for (
      let count = first, value = section.at + count * section.bar;
      value < until - EPSILON && value <= end + EPSILON;
      count += 1, value = section.at + count * section.bar
    ) {
      lines.push({ bar: section.firstBar + count, value });
    }
  });
  return lines;
}

const tempiIn = (tempo: number, changes: readonly TimelineTempoChange[]) => {
  const byPlace = new Map<number, { bpm: number; ramp: boolean }>([
    [0, { bpm: tempo, ramp: false }],
  ]);
  for (const change of changes) {
    if (Number.isFinite(change.at) && change.bpm > 0) {
      byPlace.set(Math.max(0, change.at), {
        bpm: change.bpm,
        ramp: change.ramp === true,
      });
    }
  }
  const sorted = [...byPlace]
    .sort(([a], [b]) => a - b)
    .map(([at, held]) => ({ at, ...held }));
  // A ramp goes to the next change's tempo; the last one holds.
  return sorted.map((change, index) => {
    const next = sorted[index + 1];
    return {
      at: change.at,
      bpm: change.bpm,
      to: change.ramp && next ? next.bpm : change.bpm,
    };
  });
};

/** The seconds `beats` quarter notes last from a change at `from` bpm moving evenly to `to` over `length`. */
const rampSeconds = (
  beats: number,
  from: number,
  to: number,
  length: number
) => {
  const slope = (to - from) / length;
  return Math.abs(slope) < 1e-9
    ? (beats * 60) / from
    : (60 / slope) * Math.log((from + slope * beats) / from);
};

/** The quarter notes `seconds` reach from a change at `from` bpm moving evenly to `to` over `length`: what `rampSeconds` gives, turned round. */
const rampBeats = (
  seconds: number,
  from: number,
  to: number,
  length: number
) => {
  const slope = (to - from) / length;
  return Math.abs(slope) < 1e-9
    ? (seconds * from) / 60
    : (from * (Math.exp((seconds * slope) / 60) - 1)) / slope;
};

/** The seconds from the start to `at` quarter notes, `tempo` from the start and each change from its place. */
export function secondsAt(
  at: number,
  tempo: number,
  changes: readonly TimelineTempoChange[] = []
): number {
  let seconds = 0;
  const held = tempiIn(tempo, changes);
  held.forEach((change, index) => {
    const next = held[index + 1]?.at;
    const until = Math.min(next ?? at, at);
    if (until > change.at) {
      seconds += rampSeconds(
        until - change.at,
        change.bpm,
        change.to,
        (next ?? until) - change.at
      );
    }
  });
  return seconds;
}

/** The quarter notes from the start that `seconds` reach: what `secondsAt` gives, turned round. */
export function quartersAtSeconds(
  seconds: number,
  tempo: number,
  changes: readonly TimelineTempoChange[] = []
): number {
  const held = tempiIn(tempo, changes);
  let left = Math.max(0, seconds);
  for (const [index, change] of held.entries()) {
    const next = held[index + 1];
    const length = next ? next.at - change.at : 1;
    const span = next
      ? rampSeconds(length, change.bpm, change.to, length)
      : Number.POSITIVE_INFINITY;
    if (left <= span) {
      return change.at + rampBeats(left, change.bpm, change.to, length);
    }
    left -= span;
  }
  return 0;
}

/** The tempo at `at` quarter notes. */
export const tempoAt = (
  at: number,
  tempo: number,
  changes: readonly TimelineTempoChange[] = []
) => {
  const held = tempiIn(tempo, changes);
  const index = held.findLastIndex((each) => each.at <= at + EPSILON);
  const change = held[index];
  if (!change) {
    return tempo;
  }
  const next = held[index + 1];
  return next && change.to !== change.bpm
    ? change.bpm +
        ((change.to - change.bpm) * (at - change.at)) / (next.at - change.at)
    : change.bpm;
};
