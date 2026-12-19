import { afterEach, beforeEach, describe, expect, it, jest } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { pianoRoll } from "@/registry/primitives/piano-roll/core.ts";
import { createSource } from "@/registry/primitives/primitive";

const DURATION = 100;
const NOTE = { id: "a", length: 1, pitch: 60, start: 4 };

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

/** A roll laid out at `zoom`, with its notes in the grid and in the velocity lane. */
function rollAt(zoom: number | null) {
  const source = createSource<number | null>(zoom);
  const view = mount(
    pianoRoll,
    {
      defaultValue: [NOTE],
      duration: DURATION,
      maxPitch: 72,
      minPitch: 48,
      zoomSource: source,
    },
    `<root aria-label="Melody">
      <grid aria-label="Notes"><div data-lane-stretch></div><notes><note note="a"/></notes></grid>
      <velocity-lane><notes/></velocity-lane>
    </root>`
  );
  const boxIn = (lane: "grid" | "velocity-lane") =>
    (view.part(lane) as HTMLElement).querySelector<HTMLElement>(
      "[data-lane-notes]"
    ) as HTMLElement;
  /** The box's width and stretch while it is stretched, or that it covers its lane. */
  const said = (box: HTMLElement) =>
    box.style.transform
      ? [box.style.width, box.style.transform]
      : [box.style.width || "covers", ""];
  const grid = view.part("grid") as HTMLElement;
  return {
    bars: () => said(boxIn("velocity-lane")),
    /** What else the grid stretches, such as its lines: as its notes, and on a layer while the zoom goes on. */
    lines: () => {
      const lines = grid.querySelector<HTMLElement>("[data-lane-stretch]");
      return lines ? [...said(lines), lines.style.willChange] : [];
    },
    notes: () => said(boxIn("grid")),
    unit: () => boxIn("grid").style.getPropertyValue("--timeline-unit"),
    unmount: () => view.unmount(),
    view,
    zoomTo: (next: number | null) => source.set(next),
  };
}

describe("the notes of a roll that zooms", () => {
  it("are stretched by a step, then laid out again once the zoom rests", () => {
    const roll = rollAt(20);
    try {
      expect(roll.notes()).toEqual(["covers", ""]);
      roll.zoomTo(22);
      expect(roll.notes()).toEqual(["2000px", "scaleX(1.1)"]);
      // Its notes are placed in it as they were in the lane, whatever unit the lane has now.
      expect(roll.unit()).toBe(`calc(100% / ${DURATION})`);
      expect(roll.bars()).toEqual(["2000px", "scaleX(1.1)"]);
      expect(roll.lines()).toEqual(["2000px", "scaleX(1.1)", "transform"]);
      jest.advanceTimersByTime(100);
      roll.zoomTo(21);
      jest.advanceTimersByTime(100);
      expect(roll.notes()).toEqual(["2000px", "scaleX(1.05)"]);
      jest.advanceTimersByTime(30);
      expect(roll.notes()).toEqual(["covers", ""]);
      expect(roll.bars()).toEqual(["covers", ""]);
      expect(roll.lines()).toEqual(["covers", "", ""]);
      expect(roll.unit()).toBe("");
    } finally {
      roll.unmount();
    }
  });

  it("are laid out again past the stretch that shows, the bars sooner than the notes, in and out", () => {
    const roll = rollAt(20);
    try {
      for (const [zoom, said] of [
        [25, ["covers", ""]],
        [20, ["covers", ""]],
        [21, ["2000px", "scaleX(1.05)"]],
      ] as const) {
        roll.zoomTo(zoom);
        expect(roll.bars()).toEqual([...said]);
      }
      expect(roll.notes()).toEqual(["2000px", "scaleX(1.05)"]);
      roll.zoomTo(20);
      roll.zoomTo(40);
      expect(roll.notes()).toEqual(["covers", ""]);
      roll.zoomTo(10);
      expect(roll.notes()).toEqual(["covers", ""]);
    } finally {
      roll.unmount();
    }
  });

  it("stay stretched through a render of the roll in the middle of the zoom", () => {
    const roll = rollAt(20);
    try {
      roll.zoomTo(22);
      roll.view.api.setValue([{ ...NOTE, start: 8 }]);
      expect(roll.notes()).toEqual(["2000px", "scaleX(1.1)"]);
      expect(
        roll.view.root
          .querySelector<HTMLElement>("[data-note=a]")
          ?.style.getPropertyValue("--timeline-offset")
      ).toBe("8");
    } finally {
      roll.unmount();
    }
  });

  it("follow the lane's unit when the roll fits its time, from a zoom and back", () => {
    const roll = rollAt(null);
    try {
      expect(roll.notes()).toEqual(["covers", ""]);
      roll.zoomTo(12);
      expect(roll.notes()).toEqual(["covers", ""]);
      roll.zoomTo(null);
      expect(roll.notes()).toEqual(["covers", ""]);
    } finally {
      roll.unmount();
    }
  });
});
