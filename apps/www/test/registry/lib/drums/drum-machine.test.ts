import { describe, expect, test } from "bun:test";
import type { Sequence } from "@/models/sequence";
import {
  choosePadsStruck,
  createKit,
  KIT_RACK,
  KIT_TRACK,
  type Kit,
  PATTERN,
  stepsRecorded,
  swungStart,
} from "@/registry/lib/drums/drum-machine";

/** The state of the instrument of the row `id`, as its chain holds it. */
const synthOf = (kit: Pick<Kit, "rows">, id: string) =>
  kit.rows().find((row) => row.id === id)?.devices[0]?.state;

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

  test("loads a kit as it is chosen, one step of undo with every row's sound", () => {
    const kit = createKit();
    const tune = () => synthOf(kit, "kit-kick")?.tune;
    const studio = tune();
    kit.kitPreset.set("deep");
    expect(tune()).not.toBe(studio);
    kit.history.undo();
    expect(kit.kitPreset.get()).toBe("studio");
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

describe("the rows", () => {
  test("are the chains of a drum rack on the kit's track, the pattern's lanes, the pads and the row chosen following them", () => {
    const kit = createKit();
    const done = kit.chains.duplicateChain(KIT_TRACK, KIT_RACK, "kit-snare");
    expect(done).toMatchObject({ name: "Snare 2", ok: true });
    const copy = String((done as { chain?: string }).chain);
    const lanes = kit.pattern.lanes().map((lane) => lane.label);
    expect(lanes.slice(0, 4)).toStrictEqual([
      "Kick",
      "Rim",
      "Snare",
      "Snare 2",
    ]);
    expect(kit.pads.resolve("Snare 2")).toBe(copy);
    expect(kit.chosen.set(copy).ok).toBe(true);
    // A row moved to the top is the pattern's first row, and the pads' first.
    kit.chains.moveChain(KIT_TRACK, KIT_RACK, copy, 0);
    expect(kit.pattern.lanes()[0]?.id).toBe(copy);
    expect(
      kit.pads.spec.kind === "pads" ? kit.pads.spec.pads[0]?.id : undefined
    ).toBe(copy);
  });

  test("take their steps away with them in the same step of undo, which brings both back", () => {
    const kit = createKit();
    const steps = () =>
      kit.pattern.get().filter((item) => item.lane === "kit-kick").length;
    expect(steps()).toBe(2);
    kit.chosen.set("kit-kick");
    kit.chains.removeChain(KIT_TRACK, KIT_RACK, "kit-kick");
    expect(kit.rows().some((row) => row.id === "kit-kick")).toBe(false);
    expect(steps()).toBe(0);
    // The row chosen went: the first row is chosen.
    expect(kit.chosen.get()).toBe(kit.rows()[0]?.id ?? "");
    kit.history.undo();
    expect(kit.rows()[0]?.id).toBe("kit-kick");
    expect(steps()).toBe(2);
  });

  test("keep their controls on their chains: a knob turned is a step of undo there, and an undo turns it back", () => {
    const kit = createKit();
    const controls = kit.controlsOf("kit-snare");
    const tune = controls?.controls.parameter("tune");
    const before = synthOf(kit, "kit-snare")?.tune;
    tune?.begin({ reason: "drag", source: "mouse" });
    tune?.set(3);
    tune?.set(5);
    tune?.end();
    expect(synthOf(kit, "kit-snare")?.tune).toBe(5);
    controls?.pan.set(-0.5);
    expect(kit.rows().find((row) => row.id === "kit-snare")?.mix?.pan).toBe(
      -0.5
    );
    kit.history.undo();
    expect(controls?.pan.get()).toBe(0);
    kit.history.undo();
    expect(synthOf(kit, "kit-snare")?.tune).toBe(before);
    expect(tune?.get()).toBe(before);
  });

  test("load a beat on the rows it names that there are", () => {
    const kit = createKit();
    kit.chains.removeChain(KIT_TRACK, KIT_RACK, "kit-kick");
    kit.beatPreset.set("four-on-the-floor");
    expect(kit.pattern.get().some((item) => item.lane === "kit-kick")).toBe(
      false
    );
    expect(kit.pattern.get().some((item) => item.lane === "kit-clap")).toBe(
      true
    );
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
    const { pads, pattern } = createKit();
    const hit = (pitch: number, start: number, velocity: number) => ({
      end: start + 0.1,
      pitch,
      start,
      velocity,
    });
    const edits = stepsRecorded({ pads, pattern })({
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
