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

describe("a step of the waveform's window", () => {
  it("reads no layout, and makes no element", () => {
    countReads((reads) => {
      let shown: readonly number[] = [];
      const options = {
        channels: [new Float32Array(1000)],
        defaultMarkers: [{ id: "verse", time: 40 }],
        duration: 100,
        onRangeChange: (range: readonly number[]) => {
          shown = range;
        },
        zoomable: true,
      };
      const view = mount(
        waveform,
        { ...options, defaultRange: [20, 60] },
        markup
      );
      try {
        const elements = view.root.querySelectorAll("*").length;
        const before = reads();
        view.api.scrollTo(25, "scroll");
        expect(shown).toEqual([25, 65]);
        expect(reads()).toBe(before);
        expect(view.root.querySelectorAll("*").length).toBe(elements);
      } finally {
        view.unmount();
      }
    });
  });
});
