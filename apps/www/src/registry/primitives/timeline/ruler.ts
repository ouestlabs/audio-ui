/** Where the ruler puts its ticks, in bars and beats and in time: pure, with no element to measure. */

import {
  type MeterSection,
  placeAt,
  quartersAtSeconds,
  secondsAt,
  sectionsOf,
  type TimelineSignature,
  type TimelineSignatureChange,
  type TimelineTempoChange,
} from "./meter";

export type { TimelineSignature } from "./meter";

export interface RulerTick {
  /** The label of a major tick; null for a minor one. */
  label: string | null;
  /** Where it is, in the timeline's units: beats. */
  value: number;
}

/** The fewest pixels between two labelled ticks. */
const LABEL_ROOM = 56;
/** What a bar's number takes where a signature is too short for that, in px. */
const NUMBER_ROOM = 30;
/** The fewest pixels between two ticks. */
const TICK_ROOM = 8;
/** A beat cut in four, the finest the ruler counts in. */
const SUB = 0.25;

/** The steps the bars and beats are counted by, in quarter notes, finest first: a quarter of a beat, a beat, a bar, then bars doubling. */
function barSteps(section: MeterSection, span: number) {
  const steps = [section.beat * SUB, section.beat, section.bar];
  while ((steps.at(-1) as number) < span) {
    steps.push((steps.at(-1) as number) * 2);
  }
  return steps;
}

/** `value` beats as a place: `3`, `3.2`, or `3.2.4` for a quarter of a beat in. */
export function placeOf(value: number, step: number, beatsPerBar: number) {
  const bar = Math.floor(value / beatsPerBar + 1e-9) + 1;
  const inBar = value - (bar - 1) * beatsPerBar;
  const beat = Math.floor(inBar + 1e-9) + 1;
  const sub = Math.round((inBar - (beat - 1)) / SUB) + 1;
  if (step >= beatsPerBar || (beat === 1 && sub === 1)) {
    return String(bar);
  }
  return step >= 1 || sub === 1 ? `${bar}.${beat}` : `${bar}.${beat}.${sub}`;
}

const ticksBy = (
  [start, end]: readonly [number, number],
  minor: number,
  major: number,
  label: (value: number) => string
): RulerTick[] => {
  const ticks: RulerTick[] = [];
  const every = Math.round(major / minor);
  for (
    let index = Math.ceil(start / minor - 1e-6);
    index * minor <= end + minor * 1e-6;
    index += 1
  ) {
    // `|| 0`: a window from 0 starts at -0, which reads as another place.
    const value = index * minor || 0;
    ticks.push({ label: index % every === 0 ? label(value) : null, value });
  }
  return ticks;
};

/** A place's label in its section, as fine as the step: `3`, `3.2`, or `3.2.4`. */
function labelIn(
  section: MeterSection,
  sections: MeterSection[],
  value: number,
  step: number
) {
  const { bar, beat, sixteenth } = placeAt(sections, value);
  const sub = Math.round((value - section.at) / (section.beat * SUB)) % 4;
  if (step >= section.bar || (beat === 1 && (sixteenth === 1 || sub === 0))) {
    return String(bar);
  }
  return step >= section.beat || sub === 0
    ? `${bar}.${beat}`
    : `${bar}.${beat}.${sub + 1}`;
}

/**
 * Whether each signature's first bar has the room for its number, `perQuarter`
 * px to a quarter note: always where the signature lasts `LABEL_ROOM`, and
 * where it is shorter only away from the numbers before and after. Decided
 * from the song's start, so no number comes and goes as the window scrolls.
 */
function firstsNamed(sections: readonly MeterSection[], perQuarter: number) {
  const wide = sections.map(
    ({ at }, index) =>
      ((sections[index + 1]?.at ?? Number.POSITIVE_INFINITY) - at) *
        perQuarter >=
      LABEL_ROOM
  );
  let last = Number.NEGATIVE_INFINITY;
  return sections.map(({ at }, index) => {
    if (wide[index]) {
      // The numbers inside it stop short of the next signature.
      last = Number.NEGATIVE_INFINITY;
      return true;
    }
    const next =
      sections[wide.indexOf(true, index)]?.at ?? Number.POSITIVE_INFINITY;
    const named =
      (at - last) * perQuarter >= NUMBER_ROOM &&
      (next - at) * perQuarter >= NUMBER_ROOM;
    if (named) {
      last = at;
    }
    return named;
  });
}

/** Whether the ruler writes a number on the bar line at a place, `perQuarter` px to a quarter note: where it does not, a label has the room to itself. */
export function barNumbers(
  signature: TimelineSignature,
  changes: readonly TimelineSignatureChange[],
  perQuarter: number
): (at: number) => boolean {
  const sections = sectionsOf(signature, changes);
  const firsts = firstsNamed(sections, perQuarter);
  return (at) => {
    const index = sections.findLastIndex((each) => each.at <= at + 1e-6);
    const section = sections[index];
    if (!section || at - section.at < 1e-6) {
      return firsts[index] ?? false;
    }
    const until = sections[index + 1]?.at ?? Number.POSITIVE_INFINITY;
    const room = LABEL_ROOM / perQuarter;
    const major = barSteps(section, room).find((step) => step >= room);
    const count = (at - section.at) / (major ?? section.bar);
    return (
      Math.abs(count - Math.round(count)) < 1e-6 &&
      (until - at) * perQuarter >= NUMBER_ROOM
    );
  };
}

/**
 * The bars and beats of the window `[start, end]`, in quarter notes, drawn
 * over `width` px, through the signature `changes`: labelled by a step that
 * follows the zoom, each signature counted from its own first bar, no number
 * over another.
 */
export function barTicks(
  [start, end]: readonly [number, number],
  width: number,
  signature: TimelineSignature,
  changes: readonly TimelineSignatureChange[] = []
): RulerTick[] {
  const span = end - start;
  if (!(span > 0 && width > 0 && signature.beatsPerBar > 0)) {
    return [];
  }
  const perQuarter = width / span;
  const sections = sectionsOf(signature, changes);
  const firsts = firstsNamed(sections, perQuarter);
  const ticks: RulerTick[] = [];
  sections.forEach((section, index) => {
    const until = sections[index + 1]?.at ?? Number.POSITIVE_INFINITY;
    const from = Math.max(start, section.at);
    const to = Math.min(end, until);
    if (to < from || (to === from && to === until)) {
      return;
    }
    const steps = barSteps(section, span);
    const major =
      steps.find((step) => step * perQuarter >= LABEL_ROOM) ??
      (steps.at(-1) as number);
    const minor =
      steps.find((step) => step * perQuarter >= TICK_ROOM && step <= major) ??
      major;
    const every = Math.round(major / minor);
    for (
      let count = Math.ceil((from - section.at) / minor - 1e-6);
      section.at + count * minor <= to + minor * 1e-6 &&
      section.at + count * minor < until - 1e-6;
      count += 1
    ) {
      const value = section.at + count * minor || 0;
      const named =
        count === 0
          ? firsts[index]
          : count % every === 0 && (until - value) * perQuarter >= NUMBER_ROOM;
      ticks.push({
        label: named ? labelIn(section, sections, value, major) : null,
        value,
      });
    }
  });
  return ticks;
}

/** Steps of a minute and more, in seconds: past a minute a clock does not count in 1-2-5. */
const LONG_STEPS = [60, 120, 300, 600, 900, 1800, 3600];

/** The step between labelled ticks, a 1-2-5 of at least `room` px, and how many parts the minor ticks cut it in. */
export function timeStep(span: number, width: number, room = LABEL_ROOM) {
  const least = width > 0 ? (span / width) * room : span;
  if (least > 30) {
    const step =
      LONG_STEPS.find((long) => long >= least) ??
      Math.ceil(least / 3600) * 3600;
    return { parts: step === 120 || step === 3600 ? 4 : 5, step };
  }
  const power = 10 ** Math.floor(Math.log10(least));
  const leading = [1, 2, 5, 10].find((m) => m * power >= least * (1 - 1e-9));
  const factor = leading ?? 10;
  return { parts: factor === 2 ? 4 : 5, step: factor * power };
}

/** `seconds` as `m:ss`, with the decimals the step needs, to the microsecond at most; none for a step of no length, as a window over an empty sound has. */
export function formatTime(seconds: number, step: number) {
  const decimals =
    step > 0 && Number.isFinite(step)
      ? Math.min(6, Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)))
      : 0;
  const scale = 10 ** decimals;
  const whole = Math.round(seconds * scale) / scale;
  const minutes = Math.floor(whole / 60);
  const rest = (whole - minutes * 60).toFixed(decimals);
  const pad = decimals ? decimals + 3 : 2;
  return `${minutes}:${rest.padStart(pad, "0")}`;
}

/**
 * The time of the window `[start, end]`, in quarter notes at `tempo` quarter
 * notes a minute and through the tempo `changes`, drawn over `width` px: the
 * ticks in seconds, placed where they fall in quarter notes.
 */
export function timeTicks(
  [start, end]: readonly [number, number],
  width: number,
  tempo: number,
  changes: readonly TimelineTempoChange[] = []
): RulerTick[] {
  if (!(tempo > 0 && end > start && width > 0)) {
    return [];
  }
  const from = secondsAt(start, tempo, changes);
  const to = secondsAt(end, tempo, changes);
  const { parts, step } = timeStep(to - from, width);
  return ticksBy([from, to], step / parts, step, (seconds) =>
    formatTime(seconds, step)
  ).map(({ label, value }) => ({
    label,
    value: quartersAtSeconds(value, tempo, changes),
  }));
}
