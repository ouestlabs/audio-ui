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

/** A stretch of the song by tempo: from its place, at `bpm`, to the next one's. */
interface TempoStretch {
  at: number;
  bpm: number;
  /** In quarter notes; the last one has no end. */
  length: number;
  /** Where it starts, in seconds from the start of the song. */
  seconds: number;
  /** The tempo it moves evenly to; its own when it holds. */
  to: number;
}

const stretchesOf = (
  tempo: number,
  changes: readonly TimelineTempoChange[]
): TempoStretch[] => {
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
  let seconds = 0;
  return sorted.map(({ at, bpm, ramp }, index) => {
    const next = sorted[index + 1];
    // A ramp goes to the next change's tempo; the last one holds.
    const to = ramp && next ? next.bpm : bpm;
    const length = next ? next.at - at : Number.POSITIVE_INFINITY;
    const stretch = { at, bpm, length, seconds, to };
    seconds += next ? rampSeconds(length, bpm, to, length) : 0;
    return stretch;
  });
};

const NO_CHANGES: readonly TimelineTempoChange[] = [];
/** The stretches last worked out for each list of changes: a song asks for the time of many places between two edits, and an edit gives a new list. */
const worked = new WeakMap<
  readonly TimelineTempoChange[],
  { stretches: TempoStretch[]; tempo: number }
>();

const tempiIn = (tempo: number, changes: readonly TimelineTempoChange[]) => {
  const known = worked.get(changes);
  if (known?.tempo === tempo) {
    return known.stretches;
  }
  const stretches = stretchesOf(tempo, changes);
  worked.set(changes, { stretches, tempo });
  return stretches;
};

/** The last stretch that starts at or before `value`, in quarter notes (`at`) or in `seconds`; the first when none does. */
const stretchAt = (
  stretches: readonly TempoStretch[],
  unit: "at" | "seconds",
  value: number
) => {
  let low = 0;
  let high = stretches.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((stretches[middle] as TempoStretch)[unit] <= value) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return stretches[low] as TempoStretch;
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
  changes: readonly TimelineTempoChange[] = NO_CHANGES
): number {
  if (!(at > 0)) {
    return 0;
  }
  const held = stretchAt(tempiIn(tempo, changes), "at", at);
  return (
    held.seconds + rampSeconds(at - held.at, held.bpm, held.to, held.length)
  );
}

/** The quarter notes from the start that `seconds` reach: what `secondsAt` gives, turned round. */
export function quartersAtSeconds(
  seconds: number,
  tempo: number,
  changes: readonly TimelineTempoChange[] = NO_CHANGES
): number {
  if (!(seconds > 0)) {
    return 0;
  }
  const held = stretchAt(tempiIn(tempo, changes), "seconds", seconds);
  return (
    held.at + rampBeats(seconds - held.seconds, held.bpm, held.to, held.length)
  );
}

/** The tempo at `at` quarter notes. */
export const tempoAt = (
  at: number,
  tempo: number,
  changes: readonly TimelineTempoChange[] = NO_CHANGES
) => {
  if (!(at + EPSILON >= 0)) {
    return tempo;
  }
  const held = stretchAt(tempiIn(tempo, changes), "at", at + EPSILON);
  return held.to === held.bpm
    ? held.bpm
    : held.bpm + ((held.to - held.bpm) * (at - held.at)) / held.length;
};
