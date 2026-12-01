import { describe, expect, it } from "bun:test";
import type { ModelChange } from "@/models/model";
import { createParameter, numberScaleOf } from "@/models/parameter";

const CUTOFF = {
  default: 1000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log" as const,
  unit: "Hz",
};

const cutoff = () => createParameter(CUTOFF);

describe("Parameter, its value", () => {
  it("starts at its default, and prints it with its unit", () => {
    const parameter = cutoff();
    expect([parameter.get(), parameter.display()]).toStrictEqual([
      1000,
      "1 kHz",
    ]);
  });

  it("takes text in its unit, as a host's text to value", () => {
    const parameter = cutoff();
    expect(parameter.set("2 kHz")).toStrictEqual(
      expect.objectContaining({ adjusted: false, ok: true, value: 2000 })
    );
    expect(parameter.parse("440")).toBe(440);
    expect(parameter.parse("2k")).toBe(2000);
    expect(parameter.parse("1.5 khz")).toBe(1500);
    expect(parameter.parse("3 ms")).toBeUndefined();
  });

  it("reads seconds for a time in ms", () => {
    const attack = createParameter({
      default: 10,
      id: "attack",
      label: "Attack",
      max: 2000,
      min: 0,
      unit: "ms",
    });
    expect(attack.parse("1.5 s")).toBe(1500);
    expect(attack.parse("20 ms")).toBe(20);
  });

  it("brings a value outside the range in, and says so", () => {
    const parameter = cutoff();
    expect(parameter.set(99_999)).toStrictEqual(
      expect.objectContaining({ adjusted: true, ok: true, value: 20_000 })
    );
  });

  it("refuses a value of the wrong type, keeps its own and says what it takes", () => {
    const parameter = cutoff();
    const result = parameter.set("open");
    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.error).toBe(
      'Cutoff takes a number in Hz from 20 to 20000, or text such as "1 kHz". "open" is not.'
    );
    expect(parameter.get()).toBe(1000);
  });

  it("snaps to its step", () => {
    const parameter = createParameter({
      ...CUTOFF,
      scale: "linear",
      step: 100,
    });
    expect(parameter.set(440)).toStrictEqual(
      expect.objectContaining({ adjusted: true, value: 420 })
    );
  });

  it("resets to its default and nudges along its travel", () => {
    const parameter = cutoff();
    parameter.set(5000);
    expect(parameter.reset().ok).toBe(true);
    expect(parameter.get()).toBe(1000);
    parameter.nudge(10);
    expect(parameter.get()).toBeGreaterThan(1000);
  });

  it("takes a choice by label or value, and a toggle as on or off", () => {
    const type = createParameter({
      default: "lowpass",
      id: "type",
      kind: "choice",
      label: "Type",
      options: [
        { label: "Low pass", value: "lowpass" },
        { label: "High pass", value: "highpass" },
      ],
    });
    expect(type.set("High pass").ok).toBe(true);
    expect(type.get()).toBe("highpass");
    expect(type.nudge(-1).ok).toBe(true);
    expect(type.get()).toBe("lowpass");
    const bypass = createParameter({
      default: false,
      id: "bypass",
      kind: "toggle",
      label: "Bypass",
    });
    expect(bypass.set("on").ok).toBe(true);
    expect(bypass.display()).toBe("On");
  });
});

describe("Parameter, in the reader's language", () => {
  it("prints the locale's decimal mark, and reads it back", () => {
    const parameter = createParameter(CUTOFF, { locale: "fr" });
    parameter.set(1500);
    expect(parameter.display()).toBe("1,5 kHz");
    expect(parameter.parse("2,5 kHz")).toBe(2500);
    expect(parameter.parse("2.5 kHz")).toBe(2500);
  });

  it("lets Intl write the units it knows", () => {
    const attack = createParameter(
      {
        default: 20,
        id: "attack",
        label: "Attack",
        max: 2000,
        min: 0,
        unit: "ms",
      },
      { locale: "en" }
    );
    expect(attack.display()).toBe("20 ms");
  });
});

describe("Parameter, its changes", () => {
  it("says who made each change, and commits a set at once", () => {
    const parameter = cutoff();
    const heard: ModelChange[] = [];
    parameter.subscribe((change) => heard.push(change));
    parameter.set(2000, { source: "agent" });
    expect(heard.map((change) => [change.type, change.source])).toStrictEqual([
      ["change", "agent"],
      ["commit", "agent"],
    ]);
  });

  it("commits a gesture once, from the value it started at", () => {
    const parameter = cutoff();
    const commits: ModelChange[] = [];
    parameter.subscribe(
      (change) => change.type === "commit" && commits.push(change)
    );
    parameter.begin({ source: "mouse" });
    parameter.set(1500);
    parameter.set(3000);
    expect(commits).toStrictEqual([]);
    parameter.end();
    expect(commits).toStrictEqual([
      {
        previous: 1000,
        reason: "drag",
        source: "mouse",
        type: "commit",
        value: 3000,
      },
    ]);
  });

  it("lets a guard refuse a change, and says the value stayed", () => {
    const parameter = cutoff();
    parameter.guard((_, details) => {
      if (details.source === "agent") {
        details.cancel();
      }
    });
    const result = parameter.set(2000, { source: "agent" });
    expect(result.ok ? "" : result.error).toBe(
      "The change was refused: Cutoff stays at 1 kHz."
    );
    expect(parameter.set(2000, { source: "keyboard" }).ok).toBe(true);
  });
});

describe("Parameter, on a dB scale", () => {
  it("puts 0 dB about three quarters up a -60 to +6 travel", () => {
    const gain = createParameter({
      default: 0,
      id: "gain",
      label: "Gain",
      max: 6,
      min: -60,
      scale: "db",
      unit: "dB",
    });
    expect(gain.position()).toBeCloseTo(0.7766, 4);
    expect(gain.setPosition(1).ok).toBe(true);
    expect(gain.get()).toBeCloseTo(6, 6);
  });

  it("gives a ui-sdk control the same travel", () => {
    const scale = numberScaleOf({ max: 6, min: -60, scale: "db" });
    if (typeof scale === "string") {
      throw new Error("A dB scale is a scale of its own.");
    }
    expect(scale.to(0)).toBeCloseTo(0.7766, 4);
    expect(scale.from(scale.to(-12))).toBeCloseTo(-12, 6);
  });
});
