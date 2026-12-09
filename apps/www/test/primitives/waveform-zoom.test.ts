import { describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import {
  type PositionSource,
  shownOf,
  waveform,
} from "@/registry/primitives/waveform/core.ts";

const markup =
  '<root aria-label="Take"><control><input aria-label="Position"/></control><scrollbar><scroll-input aria-label="Scroll"/><scroll-thumb/></scrollbar></root>';

type Details = { cancel: () => void; reason: string };

/** A zoomable waveform of 100 seconds, 200 px wide, that records where its window goes. */
function make(options: Record<string, unknown> = {}) {
  const windows: { range: readonly [number, number]; reason: string }[] = [];
  const view = mount(
    waveform,
    {
      defaultValue: 50,
      duration: 100,
      onRangeChange: (range: readonly [number, number], details: Details) => {
        windows.push({ range, reason: details.reason });
      },
      zoomable: true,
      ...options,
    },
    markup
  );
  const control = document.querySelector("[data-slot$=control]");
  if (control) {
    control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 80);
  }
  return { view, windows };
}

/** A wheel event with the modifiers and the pointer asked for, which happy-dom's own constructor leaves out. */
function wheel({ clientX = 0, ctrlKey = false, ...init }: WheelEventInit) {
  const event = new WheelEvent("wheel", { cancelable: true, ...init });
  Object.defineProperties(event, {
    clientX: { value: clientX },
    ctrlKey: { value: ctrlKey },
  });
  return event;
}

const shown = (view: ReturnType<typeof make>["view"]) =>
  shownOf(view.state).map((time) => Math.round(time * 100) / 100);

describe("the window of a zoomable waveform", () => {
  it("shows the whole sound until it is moved", () => {
    const { view } = make();
    try {
      expect(shown(view)).toStrictEqual([0, 100]);
    } finally {
      view.unmount();
    }
  });

  it("leaves the wheel to the page while the whole sound is shown", () => {
    const { view, windows } = make();
    try {
      const event = wheel({ deltaY: 50 });
      expect(view.api.wheel(event)).toBe(false);
      expect(event.defaultPrevented).toBe(false);
      expect(windows).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("scrolls with the wheel, up and down as across, by pixels of the surface", () => {
    const { view, windows } = make({ defaultRange: [0, 20] });
    try {
      view.api.wheel(wheel({ deltaY: 100 }));
      expect(shown(view)).toStrictEqual([10, 30]);
      view.api.wheel(wheel({ deltaX: -50 }));
      expect(shown(view)).toStrictEqual([5, 25]);
      expect(windows.at(-1)?.reason).toBe("wheel");
    } finally {
      view.unmount();
    }
  });

  it("zooms with Ctrl and the wheel, keeping the time under the pointer", () => {
    const { view } = make();
    try {
      view.api.wheel(wheel({ clientX: 50, ctrlKey: true, deltaY: -100 }));
      const [start, end] = shownOf(view.state);
      expect(end - start).toBeLessThan(100);
      // A quarter of the way across was second 25, and still is.
      expect(start + (end - start) / 4).toBeCloseTo(25);
    } finally {
      view.unmount();
    }
  });

  it("zooms and goes back with + and 0 on its input", () => {
    const { view } = make();
    try {
      // The test helper reads "+" as joining keys, so the event is made here.
      expect(view.api.keyDown(new KeyboardEvent("keydown", { key: "+" }))).toBe(
        true
      );
      const [start, end] = shownOf(view.state);
      expect(end - start).toBeLessThan(100);
      view.api.keyDown(new KeyboardEvent("keydown", { key: "0" }));
      expect(shown(view)).toStrictEqual([0, 100]);
    } finally {
      view.unmount();
    }
  });

  it("follows the keys out of the window", async () => {
    const { view } = make({ defaultRange: [40, 60], defaultValue: 60 });
    try {
      await view.keys("Tab", "ArrowRight");
      expect(view.state.value).toBe(61);
      expect(shown(view)).toStrictEqual([41, 61]);
    } finally {
      view.unmount();
    }
  });

  it("keeps its window when the app refuses the change", () => {
    const { view } = make({
      defaultRange: [0, 20],
      onRangeChange: (_range: unknown, details: Details) => details.cancel(),
    });
    try {
      view.api.wheel(wheel({ deltaY: 100 }));
      expect(shown(view)).toStrictEqual([0, 20]);
    } finally {
      view.unmount();
    }
  });

  it("does nothing for a waveform that is not zoomable", () => {
    const { view } = make({ range: [0, 20], zoomable: false });
    try {
      expect(view.api.wheel(wheel({ deltaY: 100 }))).toBe(false);
      expect(shown(view)).toStrictEqual([0, 20]);
    } finally {
      view.unmount();
    }
  });

  it("scrolls from the scrollbar's keys: a tenth of the window, a window, an end", async () => {
    const { view } = make({ defaultRange: [20, 40] });
    try {
      await view.keys("Tab", "Tab", "ArrowRight");
      expect(shown(view)).toStrictEqual([22, 42]);
      await view.keys("PageUp");
      expect(shown(view)).toStrictEqual([42, 62]);
      await view.keys("End");
      expect(shown(view)).toStrictEqual([80, 100]);
      await view.keys("Home");
      expect(shown(view)).toStrictEqual([0, 20]);
    } finally {
      view.unmount();
    }
  });

  it("turns the page when a playing position runs off the window, not when the window was scrolled off it", () => {
    let position = 10;
    const listeners = new Set<() => void>();
    const source: PositionSource = {
      getSnapshot: () => position,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    const move = (next: number) => {
      position = next;
      for (const listener of listeners) {
        listener();
      }
    };
    const { view } = make({ defaultRange: [0, 20], source });
    try {
      move(19);
      move(21);
      expect(shown(view)).toStrictEqual([21, 41]);
      view.api.scrollTo(60, "drag");
      move(22);
      expect(shown(view)).toStrictEqual([60, 80]);
    } finally {
      view.unmount();
    }
  });

  it("seeks a finger's tap on lifting, not on landing", async () => {
    const { view } = make({ defaultValue: 10 });
    try {
      const control = document.querySelector("[data-slot$=control]");
      const finger = (type: string) =>
        new PointerEvent(type, {
          bubbles: true,
          button: 0,
          clientX: 100,
          pointerId: 7,
          pointerType: "touch",
        });
      control?.dispatchEvent(finger("pointerdown"));
      expect(view.state.value).toBe(10);
      window.dispatchEvent(finger("pointerup"));
      control?.dispatchEvent(finger("pointerup"));
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(view.state.value).toBe(50);
    } finally {
      view.unmount();
    }
  });
});
