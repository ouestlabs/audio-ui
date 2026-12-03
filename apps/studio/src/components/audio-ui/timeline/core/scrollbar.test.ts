import { describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { timeline } from ".";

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
  const pointer = (type: string, clientX: number) =>
    bar.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        cancelable: true,
        clientX,
        isPrimary: true,
        pointerId: 1,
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
