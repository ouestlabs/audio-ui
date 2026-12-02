/** Where a time ruler puts its ticks: pure, with no element to measure. */

/** Steps of a minute and more, in seconds: past a minute a clock does not count in 1-2-5. */
const LONG_STEPS = [60, 120, 300, 600, 900, 1800, 3600];

/** The fewest pixels between two labelled ticks. */
const LABEL_ROOM = 64;

export interface RulerTick {
  /** The label of a major tick; null for a minor one. */
  label: string | null;
  /** The time, in seconds. */
  value: number;
}

/** The step between labelled ticks, a 1-2-5 of at least `room` px, and how many parts the minor ticks cut it in. */
export function rulerStep(span: number, width: number, room = LABEL_ROOM) {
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
  // A leading 2 cuts in four (0.5 each), 1, 5 and 10 in five.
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

/** The ticks of the window `[start, end]` drawn over `width` px. */
export function rulerTicks(
  [start, end]: readonly [number, number],
  width: number,
  format: (value: number, step: number) => string = formatTime
): RulerTick[] {
  const span = end - start;
  if (!(span > 0 && width > 0)) {
    return [];
  }
  const { parts, step } = rulerStep(span, width);
  const minor = step / parts;
  const ticks: RulerTick[] = [];
  const first = Math.ceil(start / minor - 1e-6);
  for (let index = first; index * minor <= end + minor * 1e-6; index += 1) {
    const value = index * minor;
    ticks.push({
      label: index % parts === 0 ? format(value, step) : null,
      value,
    });
  }
  return ticks;
}
