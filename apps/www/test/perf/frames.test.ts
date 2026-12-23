import { describe, expect, test } from "bun:test";
import { framesOf, quantile, type TraceEvent } from "./frames";

/** An event of the page's main thread, its times in ms. */
const event = (
  name: string,
  at: number,
  lasts: number,
  rest: Partial<TraceEvent> = {}
): TraceEvent => ({
  dur: lasts * 1000,
  name,
  ph: "X",
  pid: 1,
  tid: 1,
  ts: at * 1000,
  ...rest,
});

/** The commit that ends a frame, in a task of its own. */
const commit = (at: number) => [
  event("RunTask", at, 1),
  event("Commit", at, 1),
];

describe("the frames of a trace", () => {
  test("a frame is the main thread's work from one commit to the next", () => {
    const [frame, ...others] = framesOf([
      ...commit(0),
      event("RunTask", 2, 10),
      event("FunctionCall", 2, 4),
      event("UpdateLayoutTree", 6, 2, { args: { elementCount: 12 } }),
      event("Layout", 8, 1),
      event("Paint", 9, 2),
      ...commit(15),
    ]);
    expect(others).toEqual([]);
    expect(frame).toEqual({
      elements: 12,
      forced: 0,
      layout: 1,
      paint: 3,
      script: 5,
      style: 2,
      work: 11,
    });
  });

  test("a task that crosses a commit is shared between the two frames", () => {
    const frames = framesOf([
      ...commit(0),
      event("RunTask", 10, 10),
      event("Commit", 14, 1),
      ...commit(30),
    ]);
    expect(frames.map(({ work }) => work)).toEqual([5, 6]);
  });

  test("a style or a layout a script waits for is a forced one", () => {
    const [frame] = framesOf([
      ...commit(0),
      event("RunTask", 2, 8),
      event("FunctionCall", 2, 6),
      event("UpdateLayoutTree", 3, 1),
      event("Layout", 4, 1),
      event("UpdateLayoutTree", 8, 1),
      ...commit(12),
    ]);
    expect(frame?.forced).toBe(2);
  });

  test("the style a layout asks for counts once, as layout", () => {
    const [frame] = framesOf([
      ...commit(0),
      event("RunTask", 2, 8),
      event("Layout", 2, 6),
      event("UpdateLayoutTree", 3, 2, { args: { elementCount: 5 } }),
      ...commit(12),
    ]);
    expect(frame).toMatchObject({ elements: 5, layout: 6, style: 0 });
  });

  test("another thread's work is not the page's", () => {
    const [frame] = framesOf([
      ...commit(0),
      event("RunTask", 2, 8, { tid: 2 }),
      event("Commit", 3, 1, { tid: 2 }),
      ...commit(12),
      ...commit(24),
    ]);
    expect(frame?.work).toBe(1);
  });
});

test("a quantile is the value that share of the way through", () => {
  expect(quantile([5, 1, 4, 2, 3], 0.5)).toBe(3);
  expect(quantile([5, 1, 4, 2, 3], 0.95)).toBe(5);
  expect(quantile([], 0.5)).toBe(0);
});
