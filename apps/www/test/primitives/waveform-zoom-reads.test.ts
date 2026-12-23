import { describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";

const markup =
  '<root aria-label="Take"><control><grid/><wave/><take/><marker-lines/><cues/><input aria-label="Position"/></control><ruler/></root>';

/** Counts what `run` reads of the layout, each element 800 by 100. */
function countReads(run: (reads: () => number) => void) {
  let reads = 0;
  const read = <T>(value: T) => {
    reads += 1;
    return value;
  };
  const page = HTMLElement.prototype;
  const own = Object.getOwnPropertyDescriptors(page);
  const faked = {
    clientHeight: { configurable: true, get: () => read(100) },
    clientWidth: { configurable: true, get: () => read(800) },
    getBoundingClientRect: {
      configurable: true,
      value: () => read(new DOMRect(0, 0, 800, 100)),
      writable: true,
    },
  };
  Object.defineProperties(page, faked);
  try {
    run(() => reads);
  } finally {
    for (const name of Object.keys(faked) as (keyof typeof faked)[]) {
      Reflect.deleteProperty(page, name);
      if (own[name]) {
        Object.defineProperty(page, name, own[name]);
      }
    }
  }
}

const marksOf = (slot: string) => [
  ...document.querySelectorAll<HTMLElement>(`[data-slot="waveform-${slot}"]`),
];

describe("a step of the waveform's window", () => {
  it("reads no layout, and keeps the ruler's and the grid's marks still in it", () => {
    countReads((reads) => {
      const options = {
        channels: [new Float32Array(1000)],
        defaultMarkers: [{ id: "verse", time: 40 }],
        duration: 100,
        zoomable: true,
      };
      const view = mount(
        waveform,
        { ...options, defaultRange: [20, 60] },
        markup
      );
      try {
        const ticks = new Map(
          marksOf("tick").map((mark) => [mark.textContent, mark])
        );
        const lines = marksOf("grid-line");
        expect(ticks.size).toBeGreaterThan(2);
        const before = reads();
        view.api.scrollTo(25, "scroll");
        expect(reads()).toBe(before);
        const labelled = marksOf("tick").filter((mark) => mark.textContent);
        const kept = labelled.filter(
          (mark) => ticks.get(mark.textContent) === mark
        );
        expect(kept.length).toBeGreaterThan(1);
        expect(kept.length).toBeLessThanOrEqual(labelled.length);
        expect(marksOf("grid-line").some((mark) => lines.includes(mark))).toBe(
          true
        );
        // Each mark once, and none left outside the window.
        const places = marksOf("tick").map((mark) =>
          Number.parseFloat(mark.style.left)
        );
        expect(new Set(places).size).toBe(places.length);
        expect(Math.min(...places)).toBeGreaterThanOrEqual(-0.001);
        expect(Math.max(...places)).toBeLessThanOrEqual(100.001);
      } finally {
        view.unmount();
      }
    });
  });
});
