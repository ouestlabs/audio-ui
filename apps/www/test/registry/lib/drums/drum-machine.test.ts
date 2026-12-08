import { describe, expect, test } from "bun:test";
import type { Sequence } from "@/models/sequence";
import {
  choosePadsStruck,
  createKit,
  PATTERN,
  stepsRecorded,
  swungStart,
} from "@/registry/lib/drums/drum-machine";

/** Where the steps of the pad `lane` start, in beats. */
const startsOf = (pattern: Pick<Sequence, "get">, lane: string) =>
  pattern
    .get()
    .filter((item) => item.lane === lane)
    .map((item) => item.start)
    .sort((a, b) => a - b);

describe("createKit", () => {
  test("makes the pattern two bars and one again, the steps past its end taken away in the same step of undo", () => {
    const { history, length, meter, pattern } = createKit();
    length.set("32");
    expect(meter.length()).toBe(8);
    pattern.edit([
      {
        item: { lane: "kit-kick", length: 0.25, start: 4, velocity: 0.8 },
        type: "add",
      },
    ]);
    expect(startsOf(pattern, "kit-kick")).toStrictEqual([0, 2, 4]);
    length.set("16");
    expect(meter.length()).toBe(4);
    expect(startsOf(pattern, "kit-kick")).toStrictEqual([0, 2]);
    history.undo();
    expect(length.get()).toBe("32");
    expect(startsOf(pattern, "kit-kick")).toStrictEqual([0, 2, 4]);
  });

  test("brings the playhead into the pattern when it shortens under it", () => {
    const { length, transport } = createKit();
    length.set("32");
    transport.seek("2.2");
    length.set("16");
    expect(transport.beat()).toBe(1);
  });

  test("loads a kit as it is chosen, one step of undo with every pad's sound", () => {
    const { history, kitPreset, sounds } = createKit();
    const tune = () => sounds.get("kit-kick")?.controls.parameter("tune").get();
    const studio = tune();
    kitPreset.set("deep");
    expect(tune()).not.toBe(studio);
    history.undo();
    expect(kitPreset.get()).toBe("studio");
    expect(tune()).toBe(studio);
  });

  test("loads a beat as it is chosen, its steps and its length, one step of undo", () => {
    const { beatPreset, history, length, pattern } = createKit();
    beatPreset.set("two-bars");
    expect(length.get()).toBe("32");
    expect(startsOf(pattern, "kit-kick")).toStrictEqual([0, 2, 4, 6]);
    history.undo();
    expect(beatPreset.get()).toBe("backbeat");
    expect(length.get()).toBe("16");
    expect(startsOf(pattern, "kit-kick")).toStrictEqual([0, 2]);
  });

  test("starts from the kit and the beat asked for, with nothing to undo", () => {
    const { beatPreset, history, kitPreset, length } = createKit(undefined, {
      beat: "two-bars",
      kit: "tight",
    });
    expect(kitPreset.get()).toBe("tight");
    expect(beatPreset.get()).toBe("two-bars");
    expect(length.get()).toBe("32");
    expect(history.canUndo()).toBe(false);
  });
});

describe("choosePadsStruck", () => {
  test("chooses the pad a person presses, not one the agent strikes", () => {
    const { chosen, pads } = createKit();
    const stop = choosePadsStruck({ chosen, pads });
    pads.press("kit-snare", 1, { reason: "play", source: "agent" });
    pads.release("kit-snare");
    expect(chosen.get()).toBe("kit-kick");
    pads.press("kit-snare", 1, { reason: "press", source: "user" });
    pads.release("kit-snare");
    expect(chosen.get()).toBe("kit-snare");
    stop();
  });
});

describe("stepsRecorded", () => {
  test("writes a pass recorded on the pads to the steps nearest its hits, at their velocities", () => {
    const { pattern } = createKit();
    const hit = (pitch: number, start: number, velocity: number) => ({
      end: start + 0.1,
      pitch,
      start,
      velocity,
    });
    const edits = stepsRecorded(pattern)({
      at: 0,
      end: PATTERN.length,
      notes: [
        // The clap a hair early on the second sixteenth, then again later and softer: the last.
        hit(39, 0.2, 0.9),
        hit(39, 0.3, 0.4),
        // The kick a little late on three, where a kick is: its velocity.
        hit(36, 2.05, 0.6),
        // The rim just before the end: round to the start.
        hit(37, 3.95, 0.7),
        // A note no pad answers: none.
        hit(60, 1, 1),
      ],
    });
    expect(edits).toStrictEqual([
      {
        item: { lane: "kit-clap", length: 0.25, start: 0.25, velocity: 0.4 },
        type: "add",
      },
      { fields: { velocity: 0.6 }, id: "beat-kit-kick-8", type: "set" },
      {
        item: { lane: "kit-rim", length: 0.25, start: 0, velocity: 0.7 },
        type: "add",
      },
    ]);
  });
});

describe("swungStart", () => {
  test("swings the off-beat sixteenths: late by up to a third of a step, the others where they are", () => {
    const at = (start: number, swing: number) =>
      swungStart({ id: "step", lane: "kit-kick", length: 0.25, start }, swing);
    expect(at(0.25, 0)).toBe(0.25);
    expect(at(0.25, 100)).toBeCloseTo(0.25 + 0.25 / 3);
    expect(at(0.75, 50)).toBeCloseTo(0.75 + 0.25 / 6);
    expect(at(0.5, 100)).toBe(0.5);
  });
});
