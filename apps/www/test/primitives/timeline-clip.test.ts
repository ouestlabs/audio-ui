import { describe, expect, it } from "bun:test";
import {
  type ClipValue,
  clipEnd,
  copyRange,
  coverClips,
  duplicateClip,
  fadeGain,
  insertTime,
  moveClip,
  nextFadeShape,
  removeTime,
  setClipFadeIn,
  setClipFadeOut,
  setClipFadeShape,
  splitClip,
  trimClipEnd,
  trimClipStart,
} from "@/registry/primitives/timeline/clip.ts";

const limits = { duration: 16, minLength: 0.5 };

const clip = (start: number, length: number, offset = 0): ClipValue => ({
  fadeIn: 0,
  fadeOut: 0,
  length,
  offset,
  start,
});

type Item = { id: string; value: ClipValue };
const item = (id: string, value: ClipValue): Item => ({ id, value });
const split = (from: Item, value: ClipValue): Item => ({
  id: `${from.id}-2`,
  value,
});
const spans = (items: readonly Item[]) =>
  items.map((each) => [each.id, each.value.start, clipEnd(each.value)]);

describe("fades", () => {
  it("goes through the shapes in order and comes back round", () => {
    expect(nextFadeShape()).toBe("fast");
    expect(nextFadeShape("fast")).toBe("slow");
    expect(nextFadeShape("slow")).toBe("smooth");
    expect(nextFadeShape("smooth")).toBe("linear");
  });

  it("starts silent and ends full, whatever the shape", () => {
    for (const shape of ["fast", "linear", "slow", "smooth"] as const) {
      expect(fadeGain(shape, 0)).toBe(0);
      expect(fadeGain(shape, 1)).toBe(1);
    }
  });

  it("rises quickly then slowly for fast, and the other way for slow", () => {
    expect(fadeGain("fast", 0.5)).toBeGreaterThan(0.5);
    expect(fadeGain("slow", 0.5)).toBeLessThan(0.5);
    expect(fadeGain("linear", 0.5)).toBe(0.5);
    expect(fadeGain("smooth", 0.5)).toBe(0.5);
  });

  it("holds progress within 0 to 1", () => {
    expect(fadeGain("linear", -1)).toBe(0);
    expect(fadeGain("linear", 3)).toBe(1);
  });

  it("gives a fade its length without running into the other", () => {
    const base = { ...clip(0, 4), fadeOut: 1 };
    expect(setClipFadeIn(base, 10).fadeIn).toBe(3);
    expect(setClipFadeOut({ ...base, fadeIn: 3 }, 10).fadeOut).toBe(1);
    expect(setClipFadeIn(base, -2).fadeIn).toBe(0);
  });

  it("gives a fade a shape on one edge only", () => {
    const shaped = setClipFadeShape(clip(0, 4), "in", "slow");
    expect(shaped.fadeInShape).toBe("slow");
    expect(shaped.fadeOutShape).toBeUndefined();
    expect(setClipFadeShape(clip(0, 4), "out", "fast").fadeOutShape).toBe(
      "fast"
    );
  });
});

describe("moving and trimming a clip", () => {
  it("moves it keeping its length, inside the timeline", () => {
    expect(moveClip(clip(2, 4), 5, limits).start).toBe(5);
    expect(moveClip(clip(2, 4), 100, limits).start).toBe(12);
    expect(moveClip(clip(2, 4), -3, limits).start).toBe(0);
    expect(moveClip(clip(2, 4), Number.NaN, limits).start).toBe(0);
  });

  it("trims the start so the content stays where it is on the timeline", () => {
    const trimmed = trimClipStart(clip(4, 4, 2), 5, limits);
    expect(trimmed).toMatchObject({ length: 3, offset: 3, start: 5 });
    expect(clipEnd(trimmed)).toBe(8);
  });

  it("stops trimming the start back at the beginning of the source", () => {
    expect(trimClipStart(clip(4, 4, 2), 0, limits)).toMatchObject({
      length: 6,
      offset: 0,
      start: 2,
    });
  });

  it("stops trimming the start at the minimum length", () => {
    expect(trimClipStart(clip(4, 4), 100, limits)).toMatchObject({
      length: 0.5,
      start: 7.5,
    });
  });

  it("trims the end, to the timeline and the source", () => {
    expect(trimClipEnd(clip(4, 4), 6, limits).length).toBe(2);
    expect(trimClipEnd(clip(4, 4), 100, limits).length).toBe(12);
    expect(
      trimClipEnd(clip(4, 4, 1), 100, { ...limits, sourceLength: 6 }).length
    ).toBe(5);
    expect(trimClipEnd(clip(4, 4), 0, limits).length).toBe(0.5);
  });

  it("trims a reversed clip's start against the source's end, and its end against the source's start, which moves with it", () => {
    const backwards = { ...limits, reversed: true, sourceLength: 10 };
    expect(trimClipStart(clip(4, 4, 2), 0, backwards)).toMatchObject({
      length: 8,
      offset: 2,
      start: 0,
    });
    expect(
      trimClipStart(clip(4, 4, 2), 0, { ...backwards, sourceLength: 7 })
    ).toMatchObject({ length: 5, offset: 2, start: 3 });
    expect(trimClipEnd(clip(4, 4, 2), 100, backwards)).toMatchObject({
      length: 6,
      offset: 0,
      start: 4,
    });
    expect(trimClipEnd(clip(4, 4, 2), 7, backwards)).toMatchObject({
      length: 3,
      offset: 3,
    });
  });

  it("shortens the fades that no longer fit", () => {
    const faded = { ...clip(0, 4), fadeIn: 2, fadeOut: 2 };
    const trimmed = trimClipEnd(faded, 3, limits);
    expect(trimmed.fadeIn + trimmed.fadeOut).toBeLessThanOrEqual(3);
    expect(trimmed.fadeIn).toBe(2);
    expect(trimmed.fadeOut).toBe(1);
  });
});

describe("cutting a clip", () => {
  it("splits in two that play the same source, the right piece picking up where the left stops", () => {
    const cut = splitClip({ ...clip(2, 6, 1), fadeIn: 1, fadeOut: 1 }, 5);
    expect(cut).not.toBeNull();
    const [left, right] = cut ?? [];
    expect(left).toMatchObject({
      fadeIn: 1,
      fadeOut: 0,
      length: 3,
      offset: 1,
      start: 2,
    });
    expect(right).toMatchObject({
      fadeIn: 0,
      fadeOut: 1,
      length: 3,
      offset: 4,
      start: 5,
    });
  });

  it("gives the cut no fade shape, and each piece keeps its outer one", () => {
    const shaped = {
      ...clip(0, 4),
      fadeInShape: "slow",
      fadeOutShape: "fast",
    } as const;
    const cut = splitClip(shaped, 2);
    if (!cut) {
      throw new Error("No cut.");
    }
    const [left, right] = cut;
    expect(left.fadeInShape).toBe("slow");
    expect(left.fadeOutShape).toBeUndefined();
    expect(right.fadeOutShape).toBe("fast");
    expect(right.fadeInShape).toBeUndefined();
  });

  it("does not split at an edge, or leaving a piece under the minimum", () => {
    expect(splitClip(clip(2, 4), 2)).toBeNull();
    expect(splitClip(clip(2, 4), 6)).toBeNull();
    expect(splitClip(clip(2, 4), 2.2, 0.5)).toBeNull();
    expect(splitClip(clip(2, 4), 3, 0.5)).not.toBeNull();
  });

  it("copies a clip right after itself, or as late as there is room", () => {
    expect(duplicateClip(clip(2, 4), limits).start).toBe(6);
    expect(duplicateClip(clip(10, 4), limits).start).toBe(12);
  });
});

describe("laying a clip over others", () => {
  it("removes the clips it lies over, and leaves those apart from it", () => {
    const items = [
      item("a", clip(0, 2)),
      item("b", clip(3, 2)),
      item("c", clip(8, 2)),
    ];
    const next = coverClips(items, clip(2.5, 3), limits, split);
    expect(spans(next)).toStrictEqual([
      ["a", 0, 2],
      ["c", 8, 10],
    ]);
  });

  it("trims the clips it overlaps by an edge", () => {
    const items = [item("a", clip(0, 4)), item("b", clip(5, 4))];
    const next = coverClips(items, clip(3, 3), limits, split);
    expect(spans(next)).toStrictEqual([
      ["a", 0, 3],
      ["b", 6, 9],
    ]);
    expect(next[1]?.value.offset).toBe(1);
  });

  it("cuts a clip in two around one that lies inside it, the second piece made by the app", () => {
    const next = coverClips(
      [item("a", clip(0, 10))],
      clip(4, 2),
      limits,
      split
    );
    expect(spans(next)).toStrictEqual([
      ["a", 0, 4],
      ["a-2", 6, 10],
    ]);
    expect(next[1]?.value.offset).toBe(6);
  });
});

describe("working on time", () => {
  const items = [item("a", clip(0, 4)), item("b", clip(6, 2))];

  it("copies the part of each clip in a stretch, moved to start at 0", () => {
    const parts = copyRange(items, 2, 7, limits);
    expect(spans(parts)).toStrictEqual([
      ["a", 0, 2],
      ["b", 4, 5],
    ]);
    expect(parts[0]?.value.offset).toBe(2);
  });

  it("copies nothing from a stretch with no clip", () => {
    expect(copyRange(items, 4, 6, limits)).toStrictEqual([]);
  });

  it("takes a stretch out and closes the gap", () => {
    const next = removeTime(items, 2, 6, limits, split);
    expect(spans(next)).toStrictEqual([
      ["a", 0, 2],
      ["b", 2, 4],
    ]);
  });

  it("changes nothing for a stretch with no length", () => {
    expect(removeTime(items, 3, 3, limits, split)).toStrictEqual(items);
  });

  it("opens a gap, cutting a clip across it in two", () => {
    const next = insertTime(items, 2, 3, limits, split);
    expect(spans(next)).toStrictEqual([
      ["a", 0, 2],
      ["a-2", 5, 7],
      ["b", 9, 11],
    ]);
  });

  it("cuts off what then runs past the end, and drops what starts after it", () => {
    const next = insertTime(
      [item("a", clip(13, 2)), item("b", clip(15, 1))],
      12,
      2,
      limits,
      split
    );
    expect(spans(next)).toStrictEqual([["a", 15, 16]]);
  });

  it("opens nothing for a gap with no length", () => {
    expect(insertTime(items, 2, 0, limits, split)).toStrictEqual(items);
  });
});
