import { describe, expect, it } from "bun:test";
import {
  detentOf,
  marksOf,
  type NumberParameter,
  numberScaleOf,
  travelStepOf,
} from "@/engine/device";
import { polySynthDevice } from "@/registry/bases/devices/poly-synth/device";
import type { ModelChange } from "../model";
import { createParameter, followChoice } from ".";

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

  it("reads text in the unit its format writes, through the format, for a control from 0 to 10", () => {
    const byId = (id: string) =>
      createParameter(
        polySynthDevice.parameters.find(
          (parameter) => parameter.id === id
        ) as NumberParameter
      );
    const control = byId("cutoff");
    expect(control.display()).toBe("1.2 kHz");
    expect(control.parse("6")).toBe(6);
    // The two values that write 1.2 kHz, 1157 Hz and 1225 Hz: the middle one of the readouts as near.
    expect(control.parse("1.2 kHz")).toBe(6);
    expect(control.parse("300 Hz")).toBeCloseTo(3.5);
    // 4 kHz falls between 3.8 kHz and 4.1 kHz, the nearer.
    expect(control.set("4 kHz")).toMatchObject({ ok: true });
    expect(control.display()).toBe("4.1 kHz");
    expect(control.parse("3 ms")).toBeUndefined();
    const attack = byId("attack");
    expect(attack.parse("250 ms")).toBeCloseTo(6.9);
    expect(attack.parse("1.5 s")).toBeCloseTo(9.7);
    const volume = byId("volume");
    expect(volume.parse("-12 dB")).toBeCloseTo(7.6);
    const width = byId("width");
    width.set("50%");
    expect(width.display()).toBe("50%");
    // A level writes no unit: a unit typed is no value of it.
    expect(byId("saw").parse("3 Hz")).toBeUndefined();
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

  it("is in English unless it is given a language, and takes a decimal with a comma all the same", () => {
    const parameter = createParameter(CUTOFF);
    parameter.set(1500);
    expect(parameter.locale).toBe("en-US");
    expect(parameter.display()).toBe("1.5 kHz");
    expect(parameter.parse("2,5 kHz")).toBe(2500);
    expect(parameter.parse("2.5 kHz")).toBe(2500);
    expect(parameter.parse("1,200")).toBe(1200);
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

describe("Parameter, a choice on a control by its travel", () => {
  it("has a detent and a mark at each option, a number none", () => {
    const chorus = polySynthDevice.parameters.find(
      (each) => each.id === "chorus"
    );
    if (!chorus) {
      throw new Error("The poly synth has no chorus.");
    }
    expect(detentOf(chorus)).toBe(0.5);
    expect(marksOf(chorus)).toStrictEqual([0, 0.5, 1]);
    expect(marksOf(CUTOFF)).toBeUndefined();
  });

  it("moves by its own step along the travel on a linear scale, by a detent for a choice, and by a thousandth where its scale bends", () => {
    const step = (id: string) => {
      const found = polySynthDevice.parameters.find((each) => each.id === id);
      if (!found) {
        throw new Error(`The poly synth has no ${id}.`);
      }
      return travelStepOf(found);
    };
    expect(step("cutoff")).toBeCloseTo(0.01, 12);
    expect(step("chorus")).toBe(0.5);
    expect(travelStepOf(CUTOFF)).toBe(0.001);
    expect(travelStepOf({ ...CUTOFF, scale: "linear" })).toBe(0.001);
  });
});

describe("Parameter, followed as a choice", () => {
  it("uses the value now and each other one, leaving the one before as it comes, and leaves at the end", () => {
    const voice = createParameter({
      default: "kick",
      id: "voice",
      kind: "choice",
      label: "Voice",
      options: [
        { label: "Kick", value: "kick" },
        { label: "Snare", value: "snare" },
      ],
    });
    const told: string[] = [];
    const stop = followChoice(voice, (value) => {
      told.push(`use ${value}`);
      return () => told.push(`leave ${value}`);
    });
    voice.set("snare");
    voice.set("snare");
    stop();
    expect(told).toStrictEqual([
      "use kick",
      "leave kick",
      "use snare",
      "leave snare",
    ]);
  });
});
