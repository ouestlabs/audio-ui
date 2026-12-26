import { describe, expect, it } from "bun:test";
import { createParameter } from "../parameter";
import { createTransport, loopOf } from "../transport";
import { bindHistoryKeys, createModelHistory } from ".";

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

  it("puts a value in place of another in the steps that hold it, a change of no step", () => {
    const history = createModelHistory();
    const parameter = cutoff();
    history.track(parameter);
    parameter.set(1500);
    parameter.set(3000);
    // The step that set 1500 holds 1600 from now on: undo and redo give that.
    history.replace("cutoff", 1500, 1600);
    expect(history.entries()).toHaveLength(2);
    expect(history.undo()).toBe(true);
    expect(parameter.get()).toBe(1600);
    expect(history.undo()).toBe(true);
    expect(parameter.get()).toBe(1000);
    expect(history.redo()).toBe(true);
    expect(parameter.get()).toBe(1600);
  });

  it("rewrites a model's values in every step, every entry and the model, a change of no step", () => {
    const history = createModelHistory();
    const parameter = cutoff();
    history.track(parameter);
    parameter.set(1500);
    parameter.set(3000);
    const asked: unknown[] = [];
    history.rewrite("cutoff", (value) => {
      asked.push(value);
      return value === 1000 ? value : Number(value) + 1;
    });
    // Each value is asked once, however many places hold it.
    expect(asked.toSorted()).toEqual([1000, 1500, 3000]);
    expect(parameter.get()).toBe(3001);
    expect(history.entries()).toHaveLength(2);
    expect(history.entries().map((entry) => entry.value)).toEqual([1501, 3001]);
    expect(history.values("cutoff").toSorted()).toEqual([1000, 1501, 3001]);
    expect(history.undo()).toBe(true);
    expect(parameter.get()).toBe(1501);
    expect(history.undo()).toBe(true);
    expect(parameter.get()).toBe(1000);
    expect(history.redo()).toBe(true);
    expect(history.redo()).toBe(true);
    expect(parameter.get()).toBe(3001);
    // Rewritten, the model was told no step.
    expect(history.canRedo()).toBe(false);
  });

  it("joins what follows a commit to its step: one undo takes back both, one redo puts both back", () => {
    const history = createModelHistory();
    const first = cutoff();
    const second = resonance();
    history.track(first);
    history.track(second);
    first.set(1500);
    // What hears the first's commit follows it in the same step.
    const stop = first.subscribe((change) => {
      if (change.type === "commit" && change.reason !== "undo") {
        history.join(() => second.set(0.5));
      }
    });
    first.set(3000);
    stop();
    expect(second.get()).toBe(0.5);
    expect(history.undo()).toBe(true);
    expect(first.get()).toBe(1500);
    expect(second.get()).toBe(0.2);
    expect(history.redo()).toBe(true);
    expect(first.get()).toBe(3000);
    expect(second.get()).toBe(0.5);
    expect(history.undo()).toBe(true);
    expect(history.undo()).toBe(true);
    expect(first.get()).toBe(1000);
    expect(history.canUndo()).toBe(false);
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

describe("the models' history, its keys", () => {
  it("answer anywhere in the page, but behind an open modal dialog", () => {
    const history = createModelHistory();
    const parameter = cutoff();
    history.track(parameter);
    const root = document.createElement("div");
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    document.body.appendChild(root);
    document.body.appendChild(dialog);
    const stop = bindHistoryKeys(root, history);
    const undo = (target: EventTarget) =>
      target.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          ctrlKey: true,
          key: "z",
        })
      );
    parameter.set(2000);
    undo(dialog);
    expect(parameter.get()).toBe(2000);
    undo(document.body);
    expect(parameter.get()).toBe(1000);
    // Within the dialog, its own history is.
    parameter.set(2000);
    dialog.appendChild(root);
    undo(dialog);
    expect(parameter.get()).toBe(1000);
    stop();
    document.body.replaceChildren();
  });
});

describe("the models' history, a batch", () => {
  it("makes the commits of several models one step", () => {
    const history = createModelHistory();
    const a = cutoff();
    const b = resonance();
    history.track(a);
    history.track(b);
    const result = history.batch(() => {
      a.set(2000);
      b.set(0.5);
      return { ok: true as const };
    });
    expect(result).toEqual({ ok: true });
    expect(history.entries()).toHaveLength(2);
    expect(history.undo()).toBe(true);
    expect([a.get(), b.get()]).toEqual([1000, 0.2]);
    expect(history.canUndo()).toBe(false);
    expect(history.redo()).toBe(true);
    expect([a.get(), b.get()]).toEqual([2000, 0.5]);
  });

  it("puts every model back and keeps no step when the change is refused", () => {
    const history = createModelHistory();
    const a = cutoff();
    const b = resonance();
    history.track(a);
    history.track(b);
    history.batch(() => {
      a.set(2000);
      return { error: "refused", ok: false as const };
    });
    expect(a.get()).toBe(1000);
    expect(history.canUndo()).toBe(false);
    expect(history.entries()).toHaveLength(0);
  });

  it("records once, at the outer batch's end", () => {
    const history = createModelHistory();
    const a = cutoff();
    history.track(a);
    history.batch(() => {
      a.set(2000);
      history.batch(() => a.set(4000));
      expect(history.canUndo()).toBe(false);
    });
    expect(history.undo()).toBe(true);
    expect(a.get()).toBe(1000);
  });

  it("puts back what a batch inside it changed when that one is refused, and keeps the rest in its step", () => {
    const history = createModelHistory();
    const a = cutoff();
    const b = resonance();
    history.track(a);
    history.track(b);
    history.batch(() => {
      a.set(2000);
      const inner = history.batch(() => {
        a.set(4000);
        b.set(0.9);
        return { error: "refused", ok: false as const };
      });
      expect(inner.ok).toBe(false);
      // Put back at once, inside the outer batch.
      expect([a.get(), b.get()]).toEqual([2000, 0.2]);
      b.set(0.5);
      return { ok: true as const };
    });
    expect([a.get(), b.get()]).toEqual([2000, 0.5]);
    expect(history.entries().map((entry) => entry.value)).toEqual([2000, 0.5]);
    expect(history.undo()).toBe(true);
    expect([a.get(), b.get()]).toEqual([1000, 0.2]);
    expect(history.canUndo()).toBe(false);
  });

  it("refused outside, puts back what a batch inside it kept", () => {
    const history = createModelHistory();
    const a = cutoff();
    history.track(a);
    history.batch(() => {
      history.batch(() => a.set(4000));
      return { error: "refused", ok: false as const };
    });
    expect(a.get()).toBe(1000);
    expect(history.entries()).toHaveLength(0);
    expect(history.canUndo()).toBe(false);
  });
});

describe("the models' history, a join", () => {
  it("refused, puts back what it changed, and the step it follows stays", () => {
    const history = createModelHistory();
    const first = cutoff();
    const second = resonance();
    history.track(first);
    history.track(second);
    first.set(1500);
    const joined = history.join(() => {
      second.set(0.5);
      return { error: "refused", ok: false as const };
    });
    expect(joined.ok).toBe(false);
    expect([first.get(), second.get()]).toEqual([1500, 0.2]);
    expect(history.entries().map((entry) => entry.value)).toEqual([1500]);
    expect(history.undo()).toBe(true);
    expect(first.get()).toBe(1000);
    expect(history.canUndo()).toBe(false);
  });
});

describe("the models' history, over the loop", () => {
  it("makes a drag of the loop's edges one step, and none of switching it", () => {
    const history = createModelHistory();
    const transport = createTransport();
    const loop = loopOf(transport);
    history.track(loop);
    transport.loop("2.1", "3.1");
    loop.begin({ source: "mouse" });
    transport.loop("2.1", "4.1", { reason: "drag", source: "mouse" });
    transport.loop("2.1", "5.1", { reason: "drag", source: "mouse" });
    loop.end();
    transport.loop(false);
    expect(history.entries()).toHaveLength(2);
    expect(history.undo()).toBe(true);
    // The edges go back, the loop still off.
    expect(transport.state().loop).toEqual({ end: 8, on: false, start: 4 });
    expect(history.undo()).toBe(true);
    expect(transport.state().loop).toEqual({ end: 16, on: false, start: 0 });
  });
});
