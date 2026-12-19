import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { pianoRoll } from "@/registry/primitives/piano-roll/core.ts";
import { createSource } from "@/registry/primitives/primitive";

const DURATION = 100;
const SHARE = `calc(100% / ${DURATION})`;

type Measured = (entries: { contentRect: { width: number } }[]) => void;
const measuring = new Set<Measured>();
const Native = globalThis.ResizeObserver;

/** An observer that measures when the test lays the lane out. */
class Observer {
  private readonly measured: Measured;
  constructor(measured: Measured) {
    this.measured = measured;
  }
  disconnect() {
    measuring.delete(this.measured);
  }
  observe() {
    measuring.add(this.measured);
  }
  unobserve() {
    measuring.delete(this.measured);
  }
}

beforeEach(() => {
  globalThis.ResizeObserver = Observer as unknown as typeof ResizeObserver;
});
afterEach(() => {
  measuring.clear();
  globalThis.ResizeObserver = Native;
});

/** A roll whose zoom is held outside, laid out in a room of `width` px. */
function rollIn(width: number) {
  const zoom = createSource<number | null>(null);
  const room = { width };
  const view = mount(
    pianoRoll,
    { duration: DURATION, maxPitch: 72, minPitch: 48, zoomSource: zoom },
    '<root aria-label="Melody"><grid aria-label="Notes"/></root>'
  );
  const grid = view.part("grid") as HTMLElement;
  const unit = () => grid.style.getPropertyValue("--timeline-unit");
  /** The browser lays the lane out: as wide as its room, or as its units when they take more. */
  const layOut = () => {
    const units = Number.parseFloat(grid.style.minWidth) || 0;
    for (const measured of measuring) {
      measured([{ contentRect: { width: Math.max(room.width, units) } }]);
    }
  };
  layOut();
  return {
    grid,
    layOut,
    room,
    unit,
    unmount: () => view.unmount(),
    /** Zooms, and says the unit as the zoom wrote it, then as it is painted. */
    zoomTo: (next: number | null) => {
      zoom.set(next);
      const written = unit();
      layOut();
      return [written, unit()];
    },
  };
}

describe("the unit of a roll that zooms", () => {
  it("stays a share of the lane while the units fill the room, in and out: only the lane's width changes", () => {
    const roll = rollIn(1000);
    try {
      for (const zoom of [10, 14, 20, 31, 20, 14, 10]) {
        expect(roll.zoomTo(zoom)).toEqual([SHARE, SHARE]);
        expect(roll.grid.style.minWidth).toBe(`${DURATION * zoom}px`);
      }
    } finally {
      roll.unmount();
    }
  });

  it("is in px when the units leave some of the room, and a share again when they do not", () => {
    const roll = rollIn(1000);
    try {
      expect(roll.zoomTo(20)).toEqual([SHARE, SHARE]);
      expect(roll.zoomTo(6)).toEqual(["6px", "6px"]);
      expect(roll.zoomTo(12)).toEqual([SHARE, SHARE]);
      expect(roll.zoomTo(null)).toEqual([SHARE, SHARE]);
      expect(roll.grid.style.minWidth).toBe("");
    } finally {
      roll.unmount();
    }
  });

  it("follows a room that grows past the units", () => {
    const roll = rollIn(1000);
    try {
      roll.zoomTo(12);
      roll.room.width = 1500;
      roll.layOut();
      expect(roll.unit()).toBe("12px");
      expect(roll.zoomTo(16)).toEqual([SHARE, SHARE]);
    } finally {
      roll.unmount();
    }
  });
});
