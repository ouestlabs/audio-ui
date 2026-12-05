import type { NumberParameter } from "@/lib/engine/device";
import { dragStep } from "@/models/gesture";
import type { Parameter } from "@/models/parameter";

/** A filter's cutoff, across the pad, on a log scale. */
export const CUTOFF: NumberParameter = {
  default: 1000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
};

/** Its resonance, up the pad, as a quality factor. */
export const RESONANCE: NumberParameter = {
  default: 1,
  id: "resonance",
  label: "Resonance",
  max: 20,
  min: 0.1,
  scale: "log",
  step: 0.1,
  unit: "Q",
};

/** The axes of the response plot: frequency across on a log scale, level up in dB. */
export const AXES = {
  maxX: 20_000,
  maxY: 30,
  minX: 20,
  minY: -24,
} as const;

/** The name of the one handle: it carries both parameters. */
export const HANDLE = "filter";

/** The peak of a second-order low-pass at its cutoff, in dB. */
export const toDb = (q: number) => 20 * Math.log10(q);

/** The quality factor of a peak of `db`. */
export const fromDb = (db: number) => 10 ** (db / 20);

/** The level of a second-order low-pass at `frequency`, in dB. */
export function responseDb(frequency: number, cutoff: number, q: number) {
  const ratio = frequency / cutoff;
  const magnitude = 1 / Math.hypot(1 - ratio * ratio, ratio / q);
  return 20 * Math.log10(magnitude);
}

/** Where the handle sits for these two values. */
export const pointOf = (cutoff: number, q: number) => ({
  x: cutoff,
  y: toDb(q),
});

type Details = { cancel: () => void; reason: string; source?: string };

/**
 * A move of the handle as a move of both parameters: the cutoff to its
 * frequency, the resonance to the peak's height. It is one gesture of both, and
 * either guard's refusal cancels the point.
 */
export function moveFilter(
  cutoff: Parameter,
  resonance: Parameter,
  point: { x: number; y: number },
  details: Details
) {
  const origin = { reason: details.reason, source: details.source };
  // Either refused, the point is: a gesture this step opened is closed, both put back.
  const moved = dragStep([cutoff, resonance], origin, () => {
    const movedCutoff = cutoff.set(point.x, origin);
    const movedResonance = resonance.set(fromDb(point.y), origin);
    return { ok: movedCutoff.ok && movedResonance.ok };
  });
  if (!moved.ok) {
    details.cancel();
  }
}

/** The end of a gesture of the handle. */
export function endFilter(cutoff: Parameter, resonance: Parameter) {
  cutoff.end();
  resonance.end();
}
