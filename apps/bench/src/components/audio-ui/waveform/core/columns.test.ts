import { describe, expect, it } from "bun:test";
import { columnsOf, FILL_CURVES, FILLS, fillShade } from "./columns";

/** A sine of `cycles` over `length` samples, at `peak`. */
const sine = (length: number, cycles: number, peak = 1) =>
  Float32Array.from(
    { length },
    (_, index) => peak * Math.sin((2 * Math.PI * cycles * index) / length)
  );

describe("the columns of a wave", () => {
  it("holds each column's extremes, RMS and spread of levels", () => {
    const [column] = columnsOf(sine(1000, 10, 0.5), [0, 1000], 1, 8);
    expect(column?.max).toBeCloseTo(0.5, 2);
    expect(column?.min).toBeCloseTo(-0.5, 2);
    expect(column?.rms).toBeCloseTo(0.5 / Math.SQRT2, 2);
    const total = [...(column?.bins ?? [])].reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1, 5);
    expect(column?.bins[0]).toBe(0);
  });

  it("splits a range into columns, a gap past the samples", () => {
    const samples = Float32Array.from([0, 1, 0, -1]);
    const columns = columnsOf(samples, [0, 8], 4);
    expect(columns.map((each) => each?.max ?? null)).toStrictEqual([
      1,
      0,
      null,
      null,
    ]);
    expect(columnsOf(samples, [0, 4], 0)).toStrictEqual([]);
  });
});

describe("the fills", () => {
  const [column] = columnsOf(sine(4000, 20), [0, 4000], 1);
  if (!column) {
    throw new Error("No column");
  }

  it("lists them and says which gl-waveform draws itself", () => {
    expect(FILLS[0]).toBe("rms");
    expect(FILL_CURVES.body).toBe("gaussian");
    expect(FILL_CURVES.density).toBeNull();
  });

  it("shades the RMS band whole, and nothing past the extremes", () => {
    expect(fillShade("rms", 0.5, column)).toBe(1);
    expect(fillShade("rms", 0.9, column)).toBe(0);
    expect(fillShade("body", 1.5, column)).toBe(0);
  });

  it("shades a body, a cloud and a flat shade as gl-waveform's curves", () => {
    const { rms } = column;
    expect(fillShade("body", rms, column)).toBeCloseTo(Math.exp(-0.5), 5);
    expect(fillShade("cloud", rms, column)).toBeCloseTo(
      Math.exp(-Math.SQRT2),
      5
    );
    expect(fillShade("flat", 0, column)).toBe(1);
    expect(fillShade("flat", rms * 0.5, column)).toBeGreaterThan(0.95);
  });

  it("shades density by the column's own spread, darkest where most samples are", () => {
    // A sine dwells at its peaks: they are its most common levels.
    expect(fillShade("density", 0.99, column)).toBe(1);
    expect(fillShade("density", 0, column)).toBeLessThan(0.5);
  });
});
