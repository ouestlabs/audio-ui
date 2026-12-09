import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  spyOn,
} from "bun:test";
import { bindFold, FOLD_HEAD, FOLD_ITEM, keptOf, MORE_WIDTH } from "./fold";

describe("keptOf", () => {
  it("keeps every item while they all fit, the ⋯ button left out", () => {
    expect(keptOf([100, 100, 60], 3 * 16 + 260, 16)).toBe(3);
  });

  it("keeps the first items that fit beside the ⋯ button", () => {
    const room = 16 + 100 + 16 + 100 + 16 + MORE_WIDTH;
    expect(keptOf([100, 100, 60], room, 16)).toBe(2);
    expect(keptOf([100, 100, 60], room - 1, 16)).toBe(1);
    expect(keptOf([100, 100, 60], 40, 16)).toBe(0);
  });
});

describe("bindFold", () => {
  const rects: Map<Element, number> = new Map();
  // The page has no layout here: each element is as wide as `rects` says.
  const measured = spyOn(Element.prototype, "getBoundingClientRect");
  beforeAll(() => {
    measured.mockImplementation(function (this: Element) {
      return { width: rects.get(this) ?? 0 } as DOMRect;
    });
  });
  afterAll(() => measured.mockRestore());
  afterEach(() => {
    rects.clear();
    document.body.replaceChildren();
  });

  /** A row 400 px wide, its head 100 px, three items of 100 px. */
  const rowOf = () => {
    const row = document.createElement("div");
    row.style.columnGap = "10px";
    const head = document.createElement("span");
    head.setAttribute(FOLD_HEAD, "");
    const items = [0, 1, 2].map((index) => {
      const item = document.createElement("div");
      item.setAttribute(FOLD_ITEM, String(index));
      rects.set(item, 100);
      return item;
    });
    row.replaceChildren(head, ...items);
    document.body.appendChild(row);
    rects.set(row, 400);
    rects.set(head, 100);
    return { items, row };
  };

  it("tells how many items stay in the row beside its head, and nothing while all fit", () => {
    const { row } = rowOf();
    const told: number[] = [];
    const stop = bindFold(row, 3, (kept) => told.push(kept));
    // 100 + 3 × (10 + 100) is 430: two items and the ⋯ button, 100 + 2 × 110 + 10 + 32.
    expect(told).toEqual([2]);
    stop();
    rects.set(row, 500);
    const wide: number[] = [];
    bindFold(row, 3, (kept) => wide.push(kept))();
    expect(wide).toEqual([]);
  });

  it("measures the items only in the row, a folded one at the width it had there", async () => {
    const { items, row } = rowOf();
    const told: number[] = [];
    rects.set(row, 300);
    const stop = bindFold(row, 3, (kept) => told.push(kept));
    expect(told).toEqual([1]);
    // The view folds the last two into its popover, where they have no width: the row keeps one.
    const popover = document.createElement("div");
    popover.appendChild(items[1] as Element);
    popover.appendChild(items[2] as Element);
    rects.set(items[1] as Element, 0);
    rects.set(items[2] as Element, 0);
    await Promise.resolve();
    expect(told).toEqual([1]);
    // Wider, they come back, at the width they had in the row.
    rects.set(row, 440);
    row.appendChild(document.createElement("span"));
    await Promise.resolve();
    expect(told).toEqual([1, 3]);
    stop();
  });
});
