/** Where the ruler puts its ticks, in bars and beats and in time: pure, with no element to measure. */

/** A bar's count of beats, and the note a beat is (4 a quarter, 8 an eighth). */
export interface TimelineSignature {
  beatsPerBar: number;
  beatUnit: number;
}

export interface RulerTick {
  /** The label of a major tick; null for a minor one. */
  label: string | null;
  /** Where it is, in the timeline's units: beats. */
  value: number;
}

/** The fewest pixels between two labelled ticks. */
const LABEL_ROOM = 56;
/** The fewest pixels between two ticks. */
const TICK_ROOM = 8;
/** A beat cut in four, the finest the ruler counts in. */
const SUB = 0.25;

/** The steps the bars and beats are counted by, in beats, finest first: a quarter of a beat, a beat, a bar, then bars doubling. */
function barSteps(beatsPerBar: number, span: number) {
  const steps = [SUB, 1, beatsPerBar];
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

/** The bars and beats of the window `[start, end]`, in beats, drawn over `width` px: labelled by a step that follows the zoom. */
export function barTicks(
  [start, end]: readonly [number, number],
  width: number,
  { beatsPerBar }: TimelineSignature
): RulerTick[] {
  const span = end - start;
  if (!(span > 0 && width > 0 && beatsPerBar > 0)) {
    return [];
  }
  const perBeat = width / span;
  const steps = barSteps(beatsPerBar, span);
  const major =
    steps.find((step) => step * perBeat >= LABEL_ROOM) ??
    (steps.at(-1) as number);
  const minor =
    steps.find((step) => step * perBeat >= TICK_ROOM && step <= major) ?? major;
  return ticksBy([start, end], minor, major, (value) =>
    placeOf(value, major, beatsPerBar)
  );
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

/** `seconds` as `m:ss`, with the decimals the step needs. */
export function formatTime(seconds: number, step: number) {
  const decimals = Math.max(0, Math.ceil(-Math.log10(step) - 1e-9));
  const scale = 10 ** decimals;
  const whole = Math.round(seconds * scale) / scale;
  const minutes = Math.floor(whole / 60);
  const rest = (whole - minutes * 60).toFixed(decimals);
  const pad = decimals ? decimals + 3 : 2;
  return `${minutes}:${rest.padStart(pad, "0")}`;
}

/** The time of the window `[start, end]`, in beats at `tempo` beats a minute, drawn over `width` px: the ticks in seconds, placed in beats. */
export function timeTicks(
  [start, end]: readonly [number, number],
  width: number,
  tempo: number
): RulerTick[] {
  if (!(tempo > 0 && end > start && width > 0)) {
    return [];
  }
  const perBeat = 60 / tempo;
  const { parts, step } = timeStep((end - start) * perBeat, width);
  return ticksBy(
    [start * perBeat, end * perBeat],
    step / parts,
    step,
    (seconds) => formatTime(seconds, step)
  ).map(({ label, value }) => ({ label, value: value / perBeat }));
}
