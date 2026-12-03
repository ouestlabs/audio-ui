import { describe, expect, it } from "bun:test";
import { pageTurn, selectionSpan, wheelScroll } from "./navigation";

const wheel = (
  deltaX: number,
  deltaY: number,
  keys: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean } = {}
) => ({
  ctrlKey: false,
  deltaX,
  deltaY,
  metaKey: false,
  shiftKey: false,
  ...keys,
});

describe("the wheel", () => {
  it("scrolls through time", () => {
    expect(wheelScroll(wheel(0, 40))).toEqual({ x: 40, y: 0 });
  });

  it("scrolls through the tracks with Shift, the delta where the browser put it", () => {
    expect(wheelScroll(wheel(0, 40, { shiftKey: true }))).toEqual({
      x: 0,
      y: 40,
    });
    expect(wheelScroll(wheel(40, 0, { shiftKey: true }))).toEqual({
      x: 0,
      y: 40,
    });
  });

  it("leaves a sideways swipe to the browser, and Ctrl or Cmd to the zoom", () => {
    expect(wheelScroll(wheel(30, 4))).toBeNull();
    expect(wheelScroll(wheel(0, 40, { ctrlKey: true }))).toBeNull();
    expect(wheelScroll(wheel(0, 40, { metaKey: true }))).toBeNull();
  });
});

describe("the page turned", () => {
  it("starts the window at a position that played past its end", () => {
    expect(pageTurn(15.9, 16.1, [0, 16])).toBe(16.1);
  });

  it("brings the window to a jump out of it, ahead or behind", () => {
    expect(pageTurn(4, 40, [0, 16])).toBe(40);
    expect(pageTurn(20, 2, [16, 32])).toBe(2);
  });

  it("brings the window to a jump even once a person scrolled away", () => {
    expect(pageTurn(0, 20, [40, 56])).toBe(20);
  });

  it("stays while the position is in it, or plays on out of it", () => {
    expect(pageTurn(4, 5, [0, 16])).toBeNull();
    expect(pageTurn(40, 40.1, [0, 16])).toBeNull();
  });
});

describe("the selection's span", () => {
  it("runs from the first selected clip's start to the last one's end", () => {
    expect(
      selectionSpan([
        { length: 4, selected: true, start: 8 },
        { length: 8, selected: false, start: 0 },
        { length: 2, selected: true, start: 20 },
      ])
    ).toEqual([8, 22]);
  });

  it("is none when no clip is selected", () => {
    expect(selectionSpan([{ length: 4, selected: false, start: 0 }])).toBe(
      null
    );
  });
});
