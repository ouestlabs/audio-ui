/** The levels a waveform shows, and the marks of its axis: pure. */

import { laneRows } from "./paint-gl";
import { rulerStep } from "./ruler";

/** The sample values at the bottom and the top of a row, `[low, high]`. */
export type WaveformLevels = readonly [number, number];

/** How the axis writes a level: decibels under full scale, or the sample's own value. */
export type WaveformLevelUnit = "db" | "linear";

export const FULL_LEVELS: WaveformLevels = [-1, 1];
/** What full scale is from its bottom to its top: zoom 1. */
export const FULL_SPAN = 2;
const LEAST_SPAN = 2e-3;
const MOST_SPAN = 8;
export const LEAST_LEVEL_ZOOM = FULL_SPAN / MOST_SPAN;
export const MOST_LEVEL_ZOOM = FULL_SPAN / LEAST_SPAN;

/** The fewest pixels between two marks of the axis. */
const MARK_ROOM = 18;
/** Under this a level is silence, not a number of decibels. */
const SILENCE_DB = -120;

/** The decibels marked first, halvings before what is between them; the greedy fit takes the rest as there is room. */
const DECIBELS = [
  ...[0, -6, -12, -24, -48, -18, -36, -30, -60, -72, 6, 12],
  ...[-42, -54, -66, -78, -84, -3, 3, -9, -1, -2, -4, -5, -0.5, -1.5],
];

const decibelsOf = (level: number) => 20 * Math.log10(Math.abs(level));
const levelOf = (decibels: number) => 10 ** (decibels / 20);

/** `span` of levels around `middle`, held to what a sample can be; past full scale it stays centred on silence. */
export function levelsAround(middle: number, span: number): WaveformLevels {
  const length = Math.min(Math.max(span, LEAST_SPAN), MOST_SPAN);
  if (length >= FULL_SPAN) {
    return [-length / 2, length / 2];
  }
  const low = Math.min(Math.max(middle - length / 2, -1), 1 - length);
  return [low, low + length];
}

/** The levels an app asks for, as they can be shown; full scale when it asks for nothing usable. */
export function shownLevels(levels: WaveformLevels | undefined) {
  const [low, high] = levels ?? FULL_LEVELS;
  return Number.isFinite(low) && Number.isFinite(high) && high > low
    ? levelsAround((low + high) / 2, high - low)
    : FULL_LEVELS;
}

/** Levels as ui-sdk's viewport holds them, over a row `height` px high where zoom 1 is full scale. */
export function levelViewport([low, high]: WaveformLevels, height: number) {
  const zoom = FULL_SPAN / (high - low);
  return { x: 0, y: ((high - 1) / FULL_SPAN) * height * zoom, zoom };
}

/** The levels a viewport shows. A zoom that would go through full scale stops on it. */
export function levelsIn(
  { y, zoom }: { y: number; zoom: number },
  height: number,
  before: WaveformLevels
): WaveformLevels {
  const span = FULL_SPAN / zoom;
  if (!(height > 0)) {
    return before;
  }
  const was = before[1] - before[0];
  if ((was - FULL_SPAN) * (span - FULL_SPAN) < 0) {
    return FULL_LEVELS;
  }
  const high = 1 + (y / (height * zoom)) * FULL_SPAN;
  return levelsAround(high - span / 2, span);
}

/** How far down a row a level is: 0 at its top, 1 at its bottom. */
export const depthOf = ([low, high]: WaveformLevels, level: number) =>
  (high - level) / (high - low);

/** The channel and the level at `y` px down `height` px cut in a row for each of `count` channels; `null` between two. */
export function levelAt(
  y: number,
  height: number,
  count: number,
  [low, high]: WaveformLevels
) {
  const rows = laneRows(height, count);
  const channel = rows.findIndex(
    ([from, length]) => y >= from && y <= from + length
  );
  const [top, size] = rows[channel] ?? [0, 0];
  return size > 0
    ? { channel, level: high - ((y - top) / size) * (high - low) }
    : null;
}

/** A level as the axis writes it: decibels have the digits asked for at most, a sample value exactly those. */
export function formatLevel(
  level: number,
  unit: WaveformLevelUnit,
  digits: number
) {
  if (unit === "linear") {
    return level.toFixed(digits);
  }
  const decibels = decibelsOf(level);
  if (decibels < SILENCE_DB) {
    return "-∞";
  }
  const rounded = Number(decibels.toFixed(digits)) || 0;
  return rounded > 0 ? `+${rounded}` : String(rounded);
}

export interface LevelMark {
  /** Whether it is full scale, or its mirror. */
  full: boolean;
  label: string;
  /** The sample value. */
  value: number;
}

/** The marks of a row `height` px high, from its top: full scale and silence first, the others where there is room. */
export function levelMarks(
  levels: WaveformLevels,
  height: number,
  unit: WaveformLevelUnit = "db"
): LevelMark[] {
  const [low, high] = levels;
  if (!(height > 0 && high > low)) {
    return [];
  }
  const within = (value: number) => value >= low - 1e-9 && value <= high + 1e-9;
  if (unit === "linear") {
    const { step } = rulerStep(high - low, height, MARK_ROOM);
    const digits = Math.max(0, Math.ceil(-Math.log10(step) - 1e-9));
    const marks: LevelMark[] = [];
    for (let at = Math.floor(high / step + 1e-6); at * step >= low - 1e-9; ) {
      const value = at * step || 0;
      marks.push({
        full: Math.abs(Math.abs(value) - 1) < 1e-9,
        label: formatLevel(value, unit, digits),
        value,
      });
      at -= 1;
    }
    return marks;
  }
  const pixel = (high - low) / height;
  const values = within(0) ? [0] : [];
  for (const decibels of DECIBELS) {
    const value = levelOf(decibels);
    for (const each of [value, -value]) {
      if (
        within(each) &&
        values.every((taken) => Math.abs(taken - each) >= MARK_ROOM * pixel)
      ) {
        values.push(each);
      }
    }
  }
  return values
    .sort((a, b) => b - a)
    .map((value) => ({
      full: Math.abs(value) === 1,
      label: `${formatLevel(value, unit, 1)}${Math.abs(value) === 1 ? "dB" : ""}`,
      value,
    }));
}

/** The levels shown, as they are said: shares of full scale. */
export const describeLevels = (low: number, high: number) =>
  `${Number((low * 100).toFixed(1))}% to ${Number((high * 100).toFixed(1))}%`;
