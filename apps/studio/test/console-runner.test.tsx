import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { act, renderHook } from "@testing-library/react";
import {
  initialState,
  problemOf,
  transition,
} from "@/lab/elements/console/runner/transitions";
import { type Run, useRuns } from "@/lab/elements/console/shared/runs";

const makeRun = (id: string): Run => ({
  at: 0,
  count: "1/1 steps",
  duration: 1,
  id,
  mode: "act",
  ok: true,
  result: null,
  source: `[${id}]`,
});

const start = initialState({ act: "[]", query: "{}" });

describe("the console's machine", () => {
  it("shows a problem in the mode it belongs to, until the input changes", () => {
    const rejected = transition(start, {
      mode: "act",
      problem: "Not JSON",
      type: "rejected",
    });
    expect(problemOf(rejected, "act")).toBe("Not JSON");
    expect(problemOf(rejected, "query")).toBe("");
    const other = transition(rejected, {
      mode: "query",
      source: "{ }",
      type: "edited",
    });
    expect(problemOf(other, "act")).toBe("Not JSON");
    const fixed = transition(rejected, {
      mode: "act",
      source: "[ ]",
      type: "edited",
    });
    expect(problemOf(fixed, "act")).toBe("");
  });

  it("never shows a problem while it runs", () => {
    const rejected = transition(start, {
      mode: "act",
      problem: "Not JSON",
      type: "rejected",
    });
    const running = transition(rejected, { type: "started" });
    expect(problemOf(running, "act")).toBe("");
    expect(running.phase.status).toBe("running");
  });

  it("keeps running while the input changes", () => {
    const running = transition(start, { type: "started" });
    const edited = transition(running, {
      mode: "act",
      source: "[ ]",
      type: "edited",
    });
    expect(edited.phase.status).toBe("running");
  });

  it("comes back to the result when a run starts or a past one opens", () => {
    const history = transition(start, { output: "history", type: "switched" });
    expect(transition(history, { type: "started" }).output).toBe("result");
    const opened = transition(history, { run: makeRun("1"), type: "opened" });
    expect([opened.output, opened.shown?.id, opened.drafts.act]).toStrictEqual([
      "result",
      "1",
      "[1]",
    ]);
  });

  it("shows the run it finished", () => {
    const running = transition(start, { type: "started" });
    const done = transition(running, { run: makeRun("1"), type: "finished" });
    expect([done.phase.status, done.shown?.id]).toStrictEqual(["idle", "1"]);
  });
});

describe("the past runs", () => {
  afterEach(() => {
    mock.restore();
    localStorage.clear();
  });

  it("keeps a history cleared while a run was going", () => {
    const { result } = renderHook(() => useRuns("cleared"));
    act(() => {
      result.current.add(makeRun("1"));
    });
    const atStart = result.current;
    act(() => {
      result.current.clear();
    });
    act(() => {
      atStart.add(makeRun("2"));
    });
    expect(result.current.runs.map((run) => run.id)).toStrictEqual(["2"]);
  });

  it("shows a new run when storage is full", () => {
    const { result } = renderHook(() => useRuns("full"));
    act(() => {
      result.current.add(makeRun("1"));
    });
    spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    act(() => {
      result.current.add(makeRun("2"));
    });
    expect(result.current.runs.map((run) => run.id)).toStrictEqual(["2", "1"]);
  });
});
