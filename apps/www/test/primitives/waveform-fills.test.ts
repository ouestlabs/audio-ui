import { describe, expect, it } from "bun:test";
import { FILL_OPTIONS, fillShade } from "@/registry/lib/webgl/editor/fills.ts";
import { DEFAULT_FILL, FILLS } from "@/registry/primitives/waveform/look.ts";

/** A column of a full-scale sine: its peaks at ±1, its RMS 1/√2. */
const SINE = { max: 1, min: -1, rms: Math.SQRT1_2 };

describe("the fills", () => {
  it("are audio.js's, density first and by default", () => {
    expect(FILLS).toStrictEqual(["density", "cloud", "body", "rms", "flat"]);
    expect(DEFAULT_FILL).toBe("density");
  });

  it("set gl-waveform as audio.js does", () => {
    expect(FILL_OPTIONS.density).toStrictEqual({
      density: "gaussian",
      rms: false,
    });
    expect(FILL_OPTIONS.cloud.density).toBe("laplace");
    expect(FILL_OPTIONS.body.density).toBe("flat");
    expect(FILL_OPTIONS.rms).toStrictEqual({ density: false, rms: null });
    expect(FILL_OPTIONS.flat).toStrictEqual({ density: false, rms: false });
  });

  it("shades a level by gl-waveform's densities at β 2, 1 and 4", () => {
    const { rms } = SINE;
    expect(fillShade("density", rms, SINE)).toBeCloseTo(Math.exp(-0.5), 5);
    expect(fillShade("cloud", rms, SINE)).toBeCloseTo(Math.exp(-Math.SQRT2), 5);
    expect(fillShade("body", rms * 0.5, SINE)).toBeGreaterThan(0.95);
    expect(fillShade("body", 0, SINE)).toBe(1);
  });

  it("shades the RMS band as its core, flat all of it, and nothing past the peaks", () => {
    expect(fillShade("rms", 0.5, SINE)).toBe(1);
    expect(fillShade("rms", 0.9, SINE)).toBe(0);
    expect(fillShade("flat", 0.9, SINE)).toBe(1);
    expect(fillShade("density", 1.5, SINE)).toBe(0);
    expect(fillShade("cloud", 0, { max: 0, min: 0, rms: 0 })).toBe(1);
  });
});
