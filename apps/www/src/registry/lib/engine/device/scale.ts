/**
 * How a value maps onto a control's travel, and back. `toPosition` gives
 * where `value` sits along the travel, from 0 at `min` to 1 at `max`;
 * `toValue` is its inverse.
 */
export interface ParameterScale {
  toPosition: (value: number, min: number, max: number) => number;
  toValue: (position: number, min: number, max: number) => number;
}

/** A scale as a parameter takes it: `"linear"`, `"log"`, `"db"`, or a scale of your own. */
export type ParameterScaleProp = "db" | "linear" | "log" | ParameterScale;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));

/** Even steps: the right feel for levels, times and anything heard in differences. */
export const LINEAR_SCALE: ParameterScale = {
  toPosition: (value, min, max) =>
    clamp((value - min) / (max - min || 1), 0, 1),
  toValue: (position, min, max) => min + clamp(position, 0, 1) * (max - min),
};

/**
 * Even ratios: the right feel for frequency, Q, ratios and times heard in
 * proportions. Needs a positive `min`; below that it falls back to linear.
 */
export const LOGARITHMIC_SCALE: ParameterScale = {
  toPosition: (value, min, max) => {
    if (!(min > 0 && max > min)) {
      return LINEAR_SCALE.toPosition(value, min, max);
    }
    return Math.log(clamp(value, min, max) / min) / Math.log(max / min);
  },
  toValue: (position, min, max) => {
    if (!(min > 0 && max > min)) {
      return LINEAR_SCALE.toValue(position, min, max);
    }
    return min * (max / min) ** clamp(position, 0, 1);
  },
};

/** A level in dB as the even space of a fader's travel: the cube root of its amplitude. */
const dbToEven = (db: number) => 10 ** (db / 60);
const evenToDb = (even: number) => 60 * Math.log10(even);

/**
 * A level in dB, the travel of a mixing fader: the cube root of the
 * amplitude, so 0 dB sits about three quarters up a -60 to +6 range and the
 * bottom of the travel is not spent on levels nobody hears.
 */
export const DB_SCALE: ParameterScale = {
  toPosition: (value, min, max) => {
    const low = dbToEven(min);
    return clamp(
      (dbToEven(clamp(value, min, max)) - low) / (dbToEven(max) - low || 1),
      0,
      1
    );
  },
  toValue: (position, min, max) => {
    const low = dbToEven(min);
    return evenToDb(low + clamp(position, 0, 1) * (dbToEven(max) - low));
  },
};

/** The scale a parameter names: `"linear"`, `"log"` and `"db"` as above, a scale of your own as it is. */
export function resolveScale(scale: ParameterScaleProp): ParameterScale {
  if (scale === "log") {
    return LOGARITHMIC_SCALE;
  }
  if (scale === "db") {
    return DB_SCALE;
  }
  return scale === "linear" ? LINEAR_SCALE : scale;
}
