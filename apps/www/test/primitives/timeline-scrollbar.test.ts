import { describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { timeline } from "@/registry/primitives/timeline/core.ts";

/** A timeline of 16 units showing 4 of them from 0, its scrollbar 160 px wide: 10 px a unit. */
function make(options: Record<string, unknown> = {}) {
  const view = mount(
    timeline,
    { duration: 16, ...options },
    '<root aria-label="Arrangement"><scrollbar><scroll-thumb/><scroll-input aria-label="Scroll"/></scrollbar></root>'
  );
  const lay = (scrollStart: number, zoom = 200) =>
    view.api.viewport.set({ origin: 100, scrollStart, width: 900, zoom });
  view.api.scrollerTo.current = (left: number) => lay(left);
  lay(0);
  const input = document.querySelector(
    'input[aria-label="Scroll"]'
  ) as HTMLInputElement;
  const bar = input.parentElement as HTMLElement;
  const thumb = bar.firstElementChild as HTMLElement;
  bar.getBoundingClientRect = () => new DOMRect(0, 0, 160, 8);
  const pointer = (type: string, clientX: number, pointerId = 1) =>
    bar.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        cancelable: true,
        clientX,
        isPrimary: pointerId === 1,
        pointerId,
      })
    );
  const press = (key: string) => {
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key,
    });
    input.dispatchEvent(event);
    return event;
  };
  return { bar, input, lay, pointer, press, thumb, view };
}

describe("the scrollbar", () => {
  it("stays with the finger that drags it, another one on it or not", async () => {
    const { pointer, view, lay, thumb } = make();
    try {
      lay(0);
      pointer("pointerdown", 20);
      pointer("pointerdown", 140, 2);
      pointer("pointerup", 140, 2);
      pointer("pointermove", 60);
      await new Promise((resolve) => setTimeout(resolve, 40));
      expect(thumb.style.left).toBe("25%");
      pointer("pointerup", 60);
    } finally {
      view.unmount();
    }
  });

  it("shows where the window is, and nothing to hold while all of it is shown", () => {
    const { bar, input, lay, thumb, view } = make();
    try {
      expect(thumb.style.width).toBe("25%");
      lay(800);
      expect(thumb.style.left).toBe("25%");
      expect(input.value).toBe("4");
      expect(input.max).toBe("12");
      expect(bar.hasAttribute("data-whole")).toBe(false);
      lay(0, 50);
      expect(bar.hasAttribute("data-whole")).toBe(true);
    } finally {
      view.unmount();
    }
  });

  it("brings the window under a press off its thumb, and drags on from there", async () => {
    const { pointer, view } = make();
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    try {
      pointer("pointerdown", 100);
      expect(view.state.range).toEqual([8, 12]);
      pointer("pointermove", 120);
      await frame();
      expect(view.state.range).toEqual([10, 14]);
      pointer("pointermove", 400);
      await frame();
      expect(view.state.range).toEqual([12, 16]);
      pointer("pointerup", 400);
    } finally {
      view.unmount();
    }
  });

  it("holds the window still under a press on its thumb", () => {
    const { pointer, view } = make();
    try {
      pointer("pointerdown", 20);
      expect(view.state.range).toEqual([0, 4]);
      pointer("pointerup", 20);
    } finally {
      view.unmount();
    }
  });

  it("scrolls from the keys, as the waveform's: a tenth, a page and to the ends", () => {
    const { press, view } = make();
    try {
      expect(press("PageUp").defaultPrevented).toBe(true);
      expect(view.state.range).toEqual([4, 8]);
      press("ArrowRight");
      expect(view.state.range[0]).toBeCloseTo(4.4, 6);
      press("End");
      expect(view.state.range).toEqual([12, 16]);
      press("Home");
      expect(view.state.range).toEqual([0, 4]);
      expect(press("a").defaultPrevented).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("stays where it is while disabled", () => {
    const { pointer, press, view } = make({ disabled: true });
    try {
      press("End");
      pointer("pointerdown", 100);
      expect(view.state.range).toEqual([0, 4]);
    } finally {
      view.unmount();
    }
  });
});

describe("the tracks' scrollbar", () => {
  /** Tracks 400 px tall in a viewport of `shown` px, the bar as tall as it. */
  const tracks = (shown: number) => {
    const view = mount(
      timeline,
      { duration: 16 },
      '<root aria-label="Arrangement"><viewport><lane/></viewport><track-scrollbar/></root>'
    );
    const viewport = view.api.viewportEl.current as HTMLElement;
    const bar = document.querySelector(
      '[data-slot="timeline-track-scroll-thumb"]'
    )?.parentElement as HTMLElement;
    const thumb = bar.lastElementChild as HTMLElement;
    Object.defineProperties(viewport, {
      clientHeight: { configurable: true, value: shown },
      scrollHeight: { configurable: true, value: 400 },
    });
    bar.getBoundingClientRect = () => new DOMRect(0, 0, 8, shown);
    viewport.dispatchEvent(new Event("scroll"));
    const pointer = (type: string, clientY: number) =>
      bar.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
          cancelable: true,
          clientY,
          isPrimary: true,
          pointerId: 1,
        })
      );
    return { bar, pointer, thumb, view, viewport };
  };

  it("reads the tracks on the next frame, not while the page mounts", async () => {
    const view = mount(
      timeline,
      { duration: 16 },
      '<root aria-label="Arrangement"><viewport><lane/></viewport><track-scrollbar/></root>'
    );
    try {
      const bar = document.querySelector(
        '[data-slot="timeline-track-scroll-thumb"]'
      )?.parentElement as HTMLElement;
      // A read while the page mounts would lay it out again: the viewport's observer, or the next frame, tells it.
      expect(bar.hasAttribute("hidden")).toBe(false);
      await new Promise((done) => requestAnimationFrame(done));
      // Nothing is laid out here: the tracks all fit, and the bar goes.
      expect(bar.hasAttribute("hidden")).toBe(true);
    } finally {
      view.unmount();
    }
  });

  it("shows how much of the tracks is seen, and goes while they all fit", () => {
    const some = tracks(100);
    try {
      expect(some.bar.hasAttribute("hidden")).toBe(false);
      expect(some.thumb.style.height).toBe("25%");
      some.viewport.scrollTop = 200;
      some.viewport.dispatchEvent(new Event("scroll"));
      expect(some.thumb.style.top).toBe("50%");
    } finally {
      some.view.unmount();
    }
    const all = tracks(400);
    try {
      expect(all.bar.hasAttribute("hidden")).toBe(true);
    } finally {
      all.view.unmount();
    }
  });

  it("brings the tracks under a press off its thumb, and drags on from there", async () => {
    const { pointer, view, viewport } = tracks(100);
    try {
      pointer("pointerdown", 10);
      expect(viewport.scrollTop).toBe(0);
      pointer("pointerup", 10);
      pointer("pointerdown", 50);
      expect(viewport.scrollTop).toBe(150);
      pointer("pointermove", 60);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      expect(viewport.scrollTop).toBe(190);
      pointer("pointerup", 60);
    } finally {
      view.unmount();
    }
  });
});
