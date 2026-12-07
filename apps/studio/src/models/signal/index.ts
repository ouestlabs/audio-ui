import { cents } from "@/lib/engine/pitch";
import type { AgentFace, Model } from "@/models/model";

/** A value that changes on its own, read outside any render: what an engine publishes. */
export interface SignalSource<Value> {
  getSnapshot: () => Value;
  subscribe: (listener: () => void) => () => void;
}

/** What a reading says to an agent: a few values in their units, never raw buffers. */
export type Reading = Record<string, unknown>;

export interface Signal<Value> extends Model {
  readonly agent: AgentFace;
  /** What a view draws from, every frame. */
  readonly source: SignalSource<Value>;
}

/** The octave bands a spectrum is summed up in for an agent. */
const BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16_000];

const round = (value: number, digits = 1) =>
  Number.isFinite(value) ? Number(value.toFixed(digits)) : null;

/**
 * A signal: a reading that changes on its own, levels, a spectrum, a pitch,
 * with no framework and no DOM. A view draws its source every frame; an
 * agent reads it on demand, summed up in its units by `read`, and can't
 * change it.
 */
export function createSignal<Value>(options: {
  id: string;
  label: string;
  /** What the reading is, as an agent sees it: `"levels"`, `"pitch"`, `"spectrum"`. */
  kind: string;
  /** The reading summed up for an agent, in its units. */
  read: (value: Value) => Reading;
  source: SignalSource<Value>;
}): Signal<Value> {
  const { id, kind, label, read, source } = options;
  return {
    agent: {
      actions: [],
      call: () => ({
        error: `${label} is a reading: it takes no action.`,
        ok: false,
      }),
      component: "signal",
      read: () => ({ kind, ...read(source.getSnapshot()) }),
    },
    id,
    label,
    source,
    // A signal makes no commit: it is read, never changed.
    subscribe: () => () => undefined,
  };
}

/** A level in dB as it is written: silence as `-∞ dB`. */
const decibels = (level: number | undefined) =>
  level !== undefined && Number.isFinite(level)
    ? `${round(level)} dB`
    : "-∞ dB";

/** Channel levels and peaks in dBFS, as a meter shows them, and the channels that clipped, where the frame says. */
export function readLevels(
  names: readonly string[] = ["left", "right"]
): (frame: {
  clipped?: readonly boolean[];
  levels: readonly number[];
  peaks?: readonly number[];
}) => Reading {
  const byName = (values: readonly number[]) =>
    Object.fromEntries(
      names.map((name, index) => [name, decibels(values[index])])
    );
  return ({ clipped, levels, peaks }) => ({
    ...(clipped ? { clipped: names.filter((_, index) => clipped[index]) } : {}),
    levels: byName(levels),
    ...(peaks ? { peaks: byName(peaks) } : {}),
    unit: "dBFS",
  });
}

/** A detected pitch as a note, how far off it is in cents, and its frequency. */
export function readPitch(hz: number | null): Reading {
  if (hz === null || !Number.isFinite(hz) || hz <= 0) {
    return { note: null };
  }
  const { cents: off, name: note } = cents(hz);
  return { cents: round(off, 0), hz: round(hz, 1), note };
}

/** A spectrum, in dB per bin up to half the sample rate, as its loudest frequency and a few bands. */
export function readSpectrum(sampleRate: number) {
  return (bins: readonly number[]): Reading => {
    const width = sampleRate / 2 / Math.max(1, bins.length);
    let loudest = 0;
    for (let index = 1; index < bins.length; index += 1) {
      if (
        (bins[index] ?? Number.NEGATIVE_INFINITY) >
        (bins[loudest] ?? Number.NEGATIVE_INFINITY)
      ) {
        loudest = index;
      }
    }
    const bands = Object.fromEntries(
      BANDS.map((hz) => {
        const bin = Math.min(bins.length - 1, Math.round(hz / width));
        return [
          hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`,
          `${round(bins[bin] ?? Number.NEGATIVE_INFINITY)} dB`,
        ];
      })
    );
    return {
      bands,
      loudest: `${round(loudest * width, 0)} Hz`,
    };
  };
}
