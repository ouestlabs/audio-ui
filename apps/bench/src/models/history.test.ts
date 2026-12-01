import { describe, expect, it } from "bun:test";
import { createModelHistory } from "@/models/history";
import { createParameter } from "@/models/parameter";

const cutoff = () =>
  createParameter({
    default: 1000,
    id: "cutoff",
    label: "Cutoff",
    max: 20_000,
    min: 20,
    scale: "log",
    unit: "Hz",
  });
const resonance = () =>
  createParameter({
    default: 0.2,
    id: "resonance",
    label: "Resonance",
    max: 1,
    min: 0,
  });

describe("the models' history", () => {
  it("takes a whole gesture back in one undo, and redoes it", () => {
    const history = createModelHistory();
    const parameter = cutoff();
    history.track(parameter);
    parameter.begin({ source: "mouse" });
    parameter.set(1500);
    parameter.set(3000);
    parameter.end();
    expect(history.entries()).toHaveLength(1);
    expect(history.undo()).toBe(true);
    expect(parameter.get()).toBe(1000);
    expect(history.canUndo()).toBe(false);
    expect(history.redo()).toBe(true);
    expect(parameter.get()).toBe(3000);
  });

  it("steps back across models in the order they changed", () => {
    const history = createModelHistory();
    const first = cutoff();
    const second = resonance();
    history.track(first);
    history.track(second);
    first.set(2000, { source: "agent" });
    second.set(0.8, { source: "keyboard" });
    history.undo();
    expect([first.get(), second.get()]).toStrictEqual([2000, 0.2]);
    history.undo();
    expect([first.get(), second.get()]).toStrictEqual([1000, 0.2]);
  });

  it("takes back the agent's changes, and keeps a person's made after", () => {
    const history = createModelHistory();
    const first = cutoff();
    const second = resonance();
    history.track(first);
    history.track(second);
    first.set(2000, { source: "agent" });
    second.set(0.5, { source: "agent" });
    second.set(0.7, { source: "mouse" });
    expect(history.undoSource("agent")).toBe(true);
    expect([first.get(), second.get()]).toStrictEqual([1000, 0.7]);
    expect(
      history.entries().map((entry) => [entry.source, entry.reverted])
    ).toStrictEqual([
      ["agent", true],
      ["agent", true],
      ["mouse", false],
    ]);
    history.undo();
    expect(first.get()).toBe(2000);
  });

  it("says when a source has nothing to take back", () => {
    const history = createModelHistory();
    history.track(cutoff());
    expect(history.undoSource("agent")).toBe(false);
    expect(history.undo()).toBe(false);
  });

  it("does not record its own restoring, and tells its listeners", () => {
    const history = createModelHistory();
    const parameter = cutoff();
    history.track(parameter);
    let told = 0;
    history.subscribe(() => {
      told += 1;
    });
    parameter.set(2000);
    history.undo();
    expect(history.entries()).toHaveLength(1);
    expect(told).toBe(2);
  });

  it("stops recording a model it no longer tracks", () => {
    const history = createModelHistory();
    const parameter = cutoff();
    const untrack = history.track(parameter);
    untrack();
    parameter.set(2000);
    expect(history.entries()).toStrictEqual([]);
  });
});
