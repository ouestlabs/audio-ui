import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { timeline } from "@/registry/primitives/timeline/core.ts";

/** What a canvas last had drawn or copied on it: each label with its x, each line with its x and top, how many times it was drawn, and how many labels were written on it itself. */
interface Drawing {
  draws: number;
  labels: { text: string; x: number }[];
  lines: { top: number; x: number }[];
  written: number;
}

const blank = (): Drawing => ({ draws: 0, labels: [], lines: [], written: 0 });

const drawings = new WeakMap<HTMLCanvasElement, Drawing>();

/** A 2D context that keeps what it is asked to draw: happy-dom has none. */
const recorder = (drawing: Drawing) => ({
  clearRect: () => {
    drawing.draws += 1;
    drawing.labels = [];
    drawing.lines = [];
  },
  drawImage: (source: HTMLCanvasElement) => {
    const { labels, lines } = drawings.get(source) ?? blank();
    drawing.labels = [...labels];
    drawing.lines = [...lines];
  },
  fillRect: (x: number, top: number) => drawing.lines.push({ top, x }),
  fillStyle: "",
  fillText: (text: string, x: number) => {
    drawing.written += 1;
    drawing.labels.push({ text, x });
  },
  font: "",
  setTransform: () => undefined,
  textBaseline: "",
});

/** Reports an element observed so many px tall, as a browser does once it is laid out: happy-dom's observer never does. */
const resizes = new Map<Element, (height: number) => void>();

class TestResizeObserver {
  readonly #callback: ResizeObserverCallback;
  readonly #observed = new Set<Element>();
  constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
  }
  observe(el: Element) {
    this.#observed.add(el);
    resizes.set(el, (height) =>
      this.#callback(
        [{ contentRect: { height } } as ResizeObserverEntry],
        this as unknown as ResizeObserver
      )
    );
  }
  unobserve(el: Element) {
    this.#observed.delete(el);
    resizes.delete(el);
  }
  disconnect() {
    for (const el of this.#observed) {
      resizes.delete(el);
    }
    this.#observed.clear();
  }
}

const page = document.defaultView as Window & typeof globalThis;
const saved = {
  getContext: HTMLCanvasElement.prototype.getContext,
  Observer: page.ResizeObserver,
};

beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = function getContext(
    this: HTMLCanvasElement
  ) {
    const drawing = drawings.get(this) ?? blank();
    drawings.set(this, drawing);
    return recorder(drawing) as unknown as CanvasRenderingContext2D;
  } as unknown as HTMLCanvasElement["getContext"];
  page.ResizeObserver = TestResizeObserver as unknown as typeof ResizeObserver;
  globalThis.ResizeObserver = page.ResizeObserver;
});

afterEach(() => {
  HTMLCanvasElement.prototype.getContext = saved.getContext;
  page.ResizeObserver = saved.Observer;
  globalThis.ResizeObserver = saved.Observer;
  resizes.clear();
});

/** Where a label is written after its tick, in px. */
const LABEL_INSET = 5;

/** A timeline of 32 beats laid out over 800 px of lanes past 100 px of headers, its ruler 28 px tall. */
function make(options: Record<string, unknown> = {}) {
  const view = mount(
    timeline,
    { duration: 32, ...options },
    '<root aria-label="Arrangement"><ruler><bar-ticks/><ruler-input aria-label="Position"/></ruler><lane><time-ticks/></lane></root>'
  );
  const lay = (scrollStart: number, zoom: number) =>
    view.api.viewport.set({ origin: 100, scrollStart, width: 900, zoom });
  const [bars, time] = [
    ...document.querySelectorAll<HTMLElement>("[data-scale]"),
  ] as [HTMLElement, HTMLElement];
  for (const part of [bars, time]) {
    resizes.get(part)?.(28);
  }
  lay(0, 25);
  const canvasOf = (part: HTMLElement) =>
    part.querySelector("canvas") as HTMLCanvasElement;
  const drawn = (part: HTMLElement): Drawing =>
    drawings.get(canvasOf(part)) ?? blank();
  const labels = (part: HTMLElement) =>
    drawn(part).labels.map(({ text }) => text);
  /** The value at `x` px across the canvas, at 25 px a unit: it starts where it is placed. */
  const at = (part: HTMLElement, x: number) =>
    Number(canvasOf(part).style.getPropertyValue("--timeline-offset")) + x / 25;
  /** Where the label `text` is written, in units. */
  const valueOf = (part: HTMLElement, text: string) => {
    const label = drawn(part).labels.find((each) => each.text === text);
    return label ? at(part, label.x - LABEL_INSET) : undefined;
  };
  return { at, bars, canvasOf, drawn, labels, lay, time, valueOf, view };
}

describe("the ruler's ticks", () => {
  it("draws the bars and beats of the window, labelled by bar", () => {
    const { at, bars, drawn, labels, view } = make();
    try {
      expect(bars.dataset.scale).toBe("bars");
      expect(labels(bars).slice(0, 4)).toEqual(["1", "2", "3", "4"]);
      // A bar's line takes the ruler's height, a beat's stands at its foot.
      expect(
        drawn(bars)
          .lines.slice(0, 2)
          .map(({ top, x }) => ({ top, value: at(bars, x) }))
      ).toEqual([
        { top: 0, value: 0 },
        { top: 24, value: 1 },
      ]);
    } finally {
      view.unmount();
    }
  });

  it("draws the time at the tempo", () => {
    const quick = make();
    try {
      expect(quick.labels(quick.time).slice(0, 2)).toEqual(["0:00", "0:02"]);
    } finally {
      quick.view.unmount();
    }
    const slow = make({ tempo: 60 });
    try {
      expect(slow.labels(slow.time).slice(0, 2)).toEqual(["0:00", "0:05"]);
    } finally {
      slow.view.unmount();
    }
  });

  it("follows the window as it scrolls and zooms", () => {
    const { bars, labels, lay, view } = make();
    try {
      lay(1600, 200);
      expect(labels(bars)).toContain("3.2");
      expect(labels(bars)).not.toContain("1");
    } finally {
      view.unmount();
    }
  });

  it("places its canvas over the window and half a window either side", () => {
    const { bars, canvasOf, lay, view } = make();
    try {
      lay(400, 100);
      const style = canvasOf(bars).getAttribute("style");
      expect(style).toContain("--timeline-offset: 0");
      expect(style).toContain("--timeline-length: 16");
      // Two windows long at any zoom: a canvas keeps its size, and its font.
      const { width } = canvasOf(bars);
      lay(400, 50);
      expect(canvasOf(bars).width).toBe(width);
    } finally {
      view.unmount();
    }
  });

  it("draws again on a zoom, and on a scroll once the window leaves what it drew", () => {
    const { bars, drawn, lay, view } = make();
    try {
      lay(0, 100);
      const zoomed = drawn(bars).draws;
      lay(200, 100);
      expect(drawn(bars).draws).toBe(zoomed);
      lay(800, 100);
      expect(drawn(bars).draws).toBe(zoomed + 1);
      lay(800, 120);
      expect(drawn(bars).draws).toBeGreaterThan(zoomed + 1);
    } finally {
      view.unmount();
    }
  });

  it("writes its labels out of the page, which a text drawn in it would have laid out", () => {
    const { bars, drawn, labels, lay, view } = make();
    try {
      lay(0, 100);
      expect(labels(bars)).toContain("1");
      expect(drawn(bars).written).toBe(0);
    } finally {
      view.unmount();
    }
  });

  it("draws nothing before it knows its height", () => {
    const view = mount(
      timeline,
      { duration: 32 },
      '<root aria-label="Arrangement"><ruler><bar-ticks/></ruler></root>'
    );
    try {
      view.api.viewport.set({
        origin: 100,
        scrollStart: 0,
        width: 900,
        zoom: 25,
      });
      const bars = document.querySelector<HTMLElement>("[data-scale]");
      const canvas = bars?.querySelector("canvas") as HTMLCanvasElement;
      expect(drawings.get(canvas)?.draws ?? 0).toBe(0);
      if (bars) {
        resizes.get(bars)?.(28);
      }
      expect(drawings.get(canvas)?.draws).toBe(1);
    } finally {
      view.unmount();
    }
  });

  it("counts the bars of the signature", () => {
    const { bars, labels, valueOf, view } = make({
      signature: { beatsPerBar: 3, beatUnit: 4 },
    });
    try {
      expect(labels(bars)[1]).toBe("2");
      expect(valueOf(bars, "2")).toBe(3);
    } finally {
      view.unmount();
    }
  });

  it("counts the bars and reads the time through the changes it is given", () => {
    const { bars, labels, time, valueOf, view } = make({
      signatures: [{ at: 8, beatUnit: 4, beatsPerBar: 3 }],
      tempi: [{ at: 8, bpm: 60 }],
    });
    try {
      // 25 px a quarter note: bars 1 and 2 of 4/4, then bars of three.
      expect(valueOf(bars, "3")).toBe(8);
      expect(valueOf(bars, "4")).toBe(11);
      // 4 s to bar 3, then a second a quarter note.
      expect(labels(time)).toContain("0:08");
      expect(valueOf(time, "0:08")).toBe(12);
    } finally {
      view.unmount();
    }
  });
});
