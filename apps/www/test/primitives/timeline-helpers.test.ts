import { describe, expect, it } from "bun:test";
import { createSource, createStore } from "@/registry/primitives/primitive.ts";
import { edgeScrollStep } from "@/registry/primitives/timeline/edge-scroll.ts";
import {
  LENGTH_PROPERTY,
  OFFSET_PROPERTY,
  paintScale,
  placedAt,
  placedOver,
  UNIT_PROPERTY,
  unitLength,
} from "@/registry/primitives/timeline/layout.ts";
import { adjacentPoint } from "@/registry/primitives/timeline/locators.ts";
import {
  anchoredScroll,
  clampZoom,
  valueAtOffset,
} from "@/registry/primitives/timeline/scale.ts";

describe("zoom", () => {
  it("keeps a zoom within its bounds", () => {
    expect(clampZoom(50, 10, 100)).toBe(50);
    expect(clampZoom(500, 10, 100)).toBe(100);
    expect(clampZoom(1, 10, 100)).toBe(10);
  });

  it("refuses a zoom that is not a positive number", () => {
    expect(clampZoom(0, 10, 100)).toBeNull();
    expect(clampZoom(-5, 10, 100)).toBeNull();
    expect(clampZoom(Number.NaN, 10, 100)).toBeNull();
    expect(clampZoom(Number.POSITIVE_INFINITY, 10, 100)).toBeNull();
  });

  it("scrolls so the value under the pointer stays under it", () => {
    const anchor = { offset: 200, value: 4 };
    const scroll = anchoredScroll(anchor, 100, 0);
    expect(valueAtOffset(anchor.offset, scroll, 100, 0)).toBeCloseTo(4, 9);
  });

  it("does not scroll before the start, and counts a column of headers", () => {
    expect(anchoredScroll({ offset: 500, value: 1 }, 10, 0)).toBe(0);
    const scroll = anchoredScroll({ offset: 200, value: 4 }, 100, 120);
    expect(valueAtOffset(200, scroll, 100, 120)).toBeCloseTo(4, 9);
  });
});

describe("a lane's layout", () => {
  it("is a share of the lane when fitted, and px when zoomed", () => {
    expect(unitLength(null, 16)).toBe("calc(100% / 16)");
    expect(unitLength(40, 16)).toBe("40px");
    expect(unitLength(null, 0)).toBe("calc(100% / 1)");
  });

  it("sets the unit and the width on the lane", () => {
    const lane = document.createElement("div");
    paintScale(lane, 40, 16);
    expect(lane.style.getPropertyValue(UNIT_PROPERTY)).toBe("40px");
    expect(lane.style.minWidth).toBe("640px");
    paintScale(lane, null, 16);
    expect(lane.style.minWidth).toBe("");
  });

  it("places a part by its offset, and a span by its offset and length", () => {
    expect(placedAt(3)).toMatchObject({
      [OFFSET_PROPERTY]: "3",
      position: "absolute",
    });
    expect(placedOver(3, 2)).toMatchObject({
      [LENGTH_PROPERTY]: "2",
      [OFFSET_PROPERTY]: "3",
    });
  });
});

describe("locators", () => {
  it("finds the nearest point on either side, and none past the last", () => {
    expect(adjacentPoint([1, 4, 9], 4, 1)).toBe(9);
    expect(adjacentPoint([1, 4, 9], 4, -1)).toBe(1);
    expect(adjacentPoint([1, 4, 9], 9, 1)).toBeNull();
    expect(adjacentPoint([1, 4, 9], 0, -1)).toBeNull();
    expect(adjacentPoint([9, 1, 4], 2, 1)).toBe(4);
  });
});

describe("scrolling at an edge", () => {
  it("does not scroll away from the edges", () => {
    expect(edgeScrollStep(500, 0, 1000)).toBe(0);
  });

  it("scrolls toward the edge the pointer is near, faster the nearer", () => {
    expect(edgeScrollStep(10, 0, 1000)).toBeLessThan(0);
    expect(edgeScrollStep(990, 0, 1000)).toBeGreaterThan(0);
    expect(Math.abs(edgeScrollStep(0, 0, 1000))).toBeGreaterThan(
      Math.abs(edgeScrollStep(40, 0, 1000))
    );
  });

  it("scrolls no faster than a step, past the edge", () => {
    expect(edgeScrollStep(-5000, 0, 1000)).toBe(-24);
    expect(edgeScrollStep(9000, 0, 1000)).toBe(24);
  });
});

describe("stores and sources", () => {
  it("tells a store's listeners when the value changes, and not when it is the same", () => {
    const store = createStore(1);
    let told = 0;
    const off = store.subscribe(() => {
      told += 1;
    });
    store.set(1);
    expect(told).toBe(0);
    store.set(2);
    expect(told).toBe(1);
    expect(store.get()).toBe(2);
    off();
    store.set(3);
    expect(told).toBe(1);
  });

  it("tells a source's listeners every time, so an array updated in place can go again", () => {
    const values = [0];
    const source = createSource(values);
    let told = 0;
    const off = source.subscribe(() => {
      told += 1;
    });
    source.set(values);
    source.set(values);
    expect(told).toBe(2);
    off();
    source.set(values);
    expect(told).toBe(2);
    expect(source.getSnapshot()).toBe(values);
  });
});

describe("a unit's width", () => {
  it("is a share of the lane once its units fill the room, so a zoom changes the lane's width alone", () => {
    expect(unitLength(null, 32, 400)).toBe("calc(100% / 32)");
    expect(unitLength(20, 32, 400)).toBe("calc(100% / 32)");
    expect(unitLength(40, 32, 400)).toBe("calc(100% / 32)");
  });

  it("is in px when the units leave room, or while the room is not known", () => {
    expect(unitLength(10, 32, 400)).toBe("10px");
    expect(unitLength(20, 32)).toBe("20px");
  });
});
