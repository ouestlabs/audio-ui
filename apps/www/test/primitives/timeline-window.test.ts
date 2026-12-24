import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { timeline } from "@/registry/primitives/timeline/core.ts";
import {
  cameraOf,
  visibleRange,
  windowAt,
  windowOfCamera,
  zoomFor,
} from "@/registry/primitives/timeline/window.ts";

/** A timeline of 16 units, laid out as a viewport 900 px wide past 100 px of headers. */
function make(options: Record<string, unknown> = {}) {
  const ranges: { range: readonly [number, number]; reason: string }[] = [];
  const zooms: { reason: string; value: number }[] = [];
  const scrolls: number[] = [];
  const view = mount(
    timeline,
    {
      defaultZoom: 50,
      duration: 16,
      onRangeChange: (
        range: readonly [number, number],
        details: { reason: string }
      ) => {
        ranges.push({ range, reason: details.reason });
      },
      onZoomChange: (value: number, details: { reason: string }) => {
        zooms.push({ reason: details.reason, value });
      },
      ...options,
    },
    '<root aria-label="Arrangement"><ruler><ruler-input aria-label="Position"/></ruler></root>'
  );
  const lay = (scrollStart: number, zoom = 50) =>
    view.api.viewport.set({ origin: 100, scrollStart, width: 900, zoom });
  view.api.scrollerTo.current = (left: number) => {
    scrolls.push(left);
    lay(left, view.api.viewport.get().zoom);
  };
  lay(0);
  return { lay, ranges, scrolls, view, zooms };
}

describe("the window's arithmetic", () => {
  it("reads the stretch the lanes show, past the headers", () => {
    const metrics = { origin: 100, scrollStart: 200, width: 900, zoom: 100 };
    expect(visibleRange(metrics, 16)).toEqual([2, 10]);
    expect(visibleRange({ ...metrics, width: 0 }, 16)).toEqual([0, 16]);
    expect(zoomFor(metrics, 4)).toBe(200);
  });

  it("turns a window into ui-sdk's camera and back, past the headers", () => {
    const metrics = { origin: 100, scrollStart: 0, width: 900, zoom: 50 };
    const camera = cameraOf([4, 8], 16, metrics);
    expect(camera).toEqual({ x: -700, y: 0, zoom: 4 });
    expect(windowOfCamera(camera, 16, metrics)).toEqual([4, 8]);
    expect(windowOfCamera({ x: 100, zoom: 1 }, 16, metrics)).toEqual([0, 16]);
  });

  it("holds a window inside the timeline at its own length", () => {
    expect(windowAt(14, 4, 16)).toEqual([12, 16]);
    expect(windowAt(-2, 4, 16)).toEqual([0, 4]);
    expect(windowAt(0, 40, 16)).toEqual([0, 16]);
  });
});

describe("the window shown", () => {
  it("is read as the viewport scrolls, and the app is told", () => {
    const { lay, ranges, view } = make();
    try {
      expect(view.state.range).toEqual([0, 16]);
      lay(100);
      expect(view.state.range).toEqual([2, 16]);
      expect(ranges.at(-1)).toEqual({ range: [2, 16], reason: "scroll" });
    } finally {
      view.unmount();
    }
  });

  it("is set by zooming so it fills the lanes, its start at theirs", () => {
    const { view, zooms } = make();
    try {
      expect(view.api.setRange([4, 8])).toBe(true);
      expect(zooms.at(-1)).toEqual({ reason: "imperative", value: 200 });
      expect(view.api.anchor.current).toEqual({ offset: 100, value: 4 });
    } finally {
      view.unmount();
    }
  });

  it("scrolls when its length is the one shown", () => {
    const { lay, scrolls, view, zooms } = make();
    try {
      lay(0, 100);
      expect(view.api.scrollTo(3)).toBe(true);
      expect(zooms).toEqual([]);
      expect(scrolls.at(-1)).toBe(300);
      expect(view.state.range).toEqual([3, 11]);
      expect(view.api.scrollTo(3)).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("zooms in and out around its middle, and shows everything", () => {
    const { lay, view, zooms } = make();
    try {
      lay(0, 100);
      expect(view.state.range).toEqual([0, 8]);
      view.api.zoomIn();
      expect(zooms.at(-1)?.value).toBe(200);
      expect(view.api.anchor.current?.value).toBe(2);
      view.api.zoomOut();
      expect(zooms.at(-1)?.value).toBe(50);
      expect(view.api.showAll()).toBe(true);
      expect(zooms.at(-1)?.value).toBe(50);
    } finally {
      view.unmount();
    }
  });

  it("refuses a range that is not a stretch, and does nothing while disabled", () => {
    const { view } = make();
    try {
      expect(() => view.api.setRange([8, 4])).toThrow("from before to");
      expect(() => view.api.scrollTo(Number.NaN)).toThrow();
    } finally {
      view.unmount();
    }
    const disabled = make({ disabled: true });
    try {
      expect(disabled.view.api.setRange([4, 8])).toBe(false);
    } finally {
      disabled.view.unmount();
    }
  });

  it("zooms from ui-sdk's keys around its middle, and shows all with 0", () => {
    const { lay, view, zooms } = make();
    const key = (name: string) =>
      view.api.cameraKey(new KeyboardEvent("keydown", { key: name }));
    try {
      lay(0, 100);
      expect(key("+")).toBe(true);
      expect(zooms.at(-1)?.reason).toBe("zoom-key");
      expect(zooms.at(-1)?.value).toBeGreaterThan(100);
      expect(key("0")).toBe(true);
      expect(zooms.at(-1)?.value).toBe(50);
      expect(key("a")).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("shows the clips selected with Z, and the window before with X", () => {
    const { lay, view } = make();
    try {
      lay(0, 100);
      const clip = (start: number, selected: boolean) => ({
        selected,
        value: { fadeIn: 0, fadeOut: 0, length: 2, offset: 0, start },
      });
      view.api.clipProps.set("a", { clip: "a", ...clip(4, true) });
      view.api.clipProps.set("b", { clip: "b", ...clip(1, false) });
      view.api.clipProps.set("c", { clip: "c", ...clip(8, true) });
      expect(view.api.zoomToSelection()).toBe(true);
      // From the first selected clip's start to the last one's end.
      expect(view.api.anchor.current?.value).toBe(4);
      lay(400, 150);
      expect(view.api.zoomBack()).toBe(true);
      expect(view.api.zoomBack()).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("does nothing with Z when no clip is selected", () => {
    const { view } = make();
    try {
      expect(view.api.zoomToSelection()).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("turns the page when the position leaves the window, and plays on out of it once a person scrolled away", () => {
    const { lay, scrolls, view } = make();
    try {
      lay(0, 100);
      view.api.setPosition(7.5);
      view.api.setPosition(8.5);
      // Played past the end: the window starts at the position, held inside the song.
      expect(scrolls.at(-1)).toBe(800);
      lay(0, 100);
      const count = scrolls.length;
      view.api.setPosition(8.5);
      view.api.setPosition(8.75);
      expect(scrolls.length).toBe(count);
      view.api.setPosition(2);
      view.api.setPosition(12);
      // A jump out of it brings the window there.
      expect(scrolls.at(-1)).toBe(800);
    } finally {
      view.unmount();
    }
  });

  it("shows the window it is asked to reveal, once laid out, and once", () => {
    const { lay, view, zooms } = make({ reveal: [4, 8] });
    try {
      // Laid out by `make`: the first window shown is the one asked for.
      expect(zooms).toEqual([{ reason: "imperative", value: 200 }]);
      lay(0, 100);
      expect(zooms.length).toBe(1);
    } finally {
      view.unmount();
    }
  });

  it("scrolls to the first window shown when it was bound before it was laid out", async () => {
    // Nothing has a width while it mounts, not even the box `mount` gives each element.
    Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
      configurable: true,
      get: () => () => new DOMRect(0, 0, 0, 0),
      set: () => undefined,
    });
    const view = mount(
      timeline,
      { duration: 16 },
      '<root aria-label="Arrangement"><viewport><lane/></viewport></root>'
    );
    Reflect.deleteProperty(HTMLElement.prototype, "getBoundingClientRect");
    try {
      const el = view.part("viewport") as HTMLElement;
      const lane = view.part("lane") as HTMLElement;
      // Then the page gives it 800 px.
      Object.defineProperty(el, "clientWidth", { value: 800 });
      lane.getBoundingClientRect = () => new DOMRect(0, 0, 800, 40);
      el.dispatchEvent(new Event("scroll"));
      view.api.setRange([8, 12]);
      await Promise.resolve();
      await view.settle();
      expect(el.scrollLeft).toBe(1600);
    } finally {
      view.unmount();
    }
  });

  it("is told once for a zoom, not again for the whole pixel the browser puts its scroll on", async () => {
    const ranges: (readonly [number, number])[] = [];
    const view = mount(
      timeline,
      {
        defaultZoom: 50,
        duration: 16,
        onRangeChange: (range: readonly [number, number]) => {
          ranges.push(range);
        },
      },
      '<root aria-label="Arrangement"><viewport><lane/></viewport></root>'
    );
    try {
      const el = view.part("viewport") as HTMLElement;
      Object.defineProperty(el, "clientWidth", { value: 800 });
      el.dispatchEvent(new Event("scroll"));
      const scrolledTo = (left: number) => {
        el.scrollLeft = left;
        el.dispatchEvent(new Event("scroll"));
      };
      ranges.length = 0;
      view.api.setRange([3.301, 7.301]);
      await Promise.resolve();
      await view.settle();
      expect(ranges).toHaveLength(1);
      scrolledTo(660);
      expect(ranges).toHaveLength(1);
      // A person's own scroll is told, however short.
      scrolledTo(659.5);
      expect(ranges).toHaveLength(2);
    } finally {
      view.unmount();
    }
  });

  it("is read and set by an agent", async () => {
    const { view, zooms } = make();
    try {
      const agent = createAgent();
      const entry = agent
        .snapshot()
        .find(({ label }) => label === "Arrangement");
      expect(entry).toMatchObject({ duration: 16, range: [0, 16] });
      await agent.act({
        steps: [{ action: "setRange", args: [[4, 8]], ref: "Arrangement" }],
      });
      expect(zooms.at(-1)?.value).toBe(200);
    } finally {
      view.unmount();
    }
  });
});
