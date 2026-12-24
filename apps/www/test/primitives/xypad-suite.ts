import { describe, expect, test } from "bun:test";
import { key, mockRect, onPageIn, pointer } from "./helpers.ts";

/**
 * One suite for the XY pad in every framework: it writes no markup of its own,
 * only drives the DOM a framework renders from the same `xypad.ts`, and finds
 * each part by its `data-slot`.
 */

interface Point {
  x: number;
  y: number;
}

type Recorded = [value: Point, reason: string][];

interface ChangeDetails {
  cancel: () => void;
  reason: string;
}

export interface XYPadOptions {
  onValueChange?: (value: Point, details: ChangeDetails) => void;
  [option: string]: unknown;
}

/** What the suite asks a framework to render. */
export interface XYPadTree {
  label?: string;
  options: XYPadOptions & {
    onValueChange: (value: Point, details: ChangeDetails) => void;
    onValueCommit: (value: Point, details: { reason: string }) => void;
  };
  thumbLabel?: string;
}

/** An XY pad a framework rendered. */
export interface Mounted {
  act: (interact: () => void) => Promise<void>;
  container: HTMLElement;
  unmount: () => void;
}

export type MountXYPad = (tree: XYPadTree) => Promise<Mounted>;

/** Where the root places the point on each axis, as a share of the pad. */
const SHARE = {
  x: /--xy-pad-x:\s*([-\d.]+)%/,
  y: /--xy-pad-y:\s*([-\d.]+)%/,
};

async function render(
  mount: MountXYPad,
  options: XYPadOptions = {},
  tree: Omit<XYPadTree, "options"> = { thumbLabel: "Cursor" }
) {
  const changes: Recorded = [];
  const commits: Recorded = [];
  const mounted = await mount({
    ...tree,
    options: {
      ...options,
      onValueChange: (value, details) => {
        changes.push([{ ...value }, details.reason]);
        options.onValueChange?.(value, details);
      },
      onValueCommit: (value, details) => {
        commits.push([{ ...value }, details.reason]);
      },
    },
  });
  const part = (slot: string) =>
    mounted.container.querySelector(
      `[data-slot="${slot ? `xypad-${slot}` : "xypad"}"]`
    ) as HTMLElement;
  const control = part("control");
  // A 100×100 pad at the origin: x runs left to right, y from the bottom.
  mockRect(control, { bottom: 100, height: 100, right: 100, width: 100 });
  const root = part("");
  return {
    ...mounted,
    /** The point the root places, from its `--xy-pad-x` and `--xy-pad-y` on a 0 to 100 pad. */
    at: (): Point => {
      const style = root.getAttribute("style") ?? "";
      const share = (axis: "x" | "y") =>
        Number.parseFloat(SHARE[axis].exec(style)?.[1] ?? "NaN");
      return { x: share("x"), y: 100 - share("y") };
    },
    changes,
    commits,
    control,
    label: part("label"),
    root,
    thumb: part("thumb"),
    value: part("value"),
  };
}

/** Waits for the frame a drag reports its moves on. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

const styleOf = (element: HTMLElement) => element.getAttribute("style") ?? "";

export function xypadSuite(framework: string, mount: MountXYPad) {
  describe(`the XY pad in ${framework}`, () => {
    test("the thumb is one slider of two axes, named by its aria-label, and the pad's one tab stop", async () => {
      const p = await render(mount);
      expect(p.thumb.getAttribute("role")).toBe("slider");
      expect(p.thumb.getAttribute("aria-roledescription")).toBe("2D slider");
      expect(p.thumb.getAttribute("aria-label")).toBe("Cursor");
      expect(p.thumb.getAttribute("tabindex")).toBe("0");
      expect(p.thumb.getAttribute("aria-valuenow")).toBe("50");
      expect(
        p.container.querySelector('input:not([type="hidden"])')
      ).toBeNull();
      p.unmount();
    });

    test("starts at defaultValue, and clamps a value", async () => {
      const start = await render(mount, { defaultValue: { x: 10, y: 90 } });
      expect(start.at()).toEqual({ x: 10, y: 90 });
      start.unmount();
      const clamped = await render(mount, { value: { x: 400, y: -5 } });
      expect(clamped.at()).toEqual({ x: 100, y: 0 });
      clamped.unmount();
    });

    test("writes both axes for the value part and the thumb's aria-valuetext", async () => {
      const p = await render(mount, {
        locale: "en-US",
        value: { x: 25, y: 75 },
      });
      expect(p.value.textContent).toContain("25");
      expect(p.value.textContent).toContain("75");
      expect(p.thumb.getAttribute("aria-valuetext")).toContain("25");
      expect(p.thumb.getAttribute("aria-valuetext")).toContain("75");
      p.unmount();
    });

    test("writes both axes in the page's language, or in the one it is given", async () => {
      const options = { stepX: 0.5, stepY: 0.5, value: { x: 2.5, y: 7.5 } };
      await onPageIn("fr", async () => {
        const page = await render(mount, options);
        await page.act(() => undefined);
        expect(page.value.textContent).toContain("2,5");
        expect(page.thumb.getAttribute("aria-valuetext")).toContain("7,5");
        page.unmount();
        const own = await render(mount, { ...options, locale: "en-US" });
        await own.act(() => undefined);
        expect(own.value.textContent).toContain("2.5");
        own.unmount();
      });
    });

    test("getAriaValueText says the point in the app's words", async () => {
      const p = await render(mount, {
        getAriaValueText: ({ x, y }: Point) => `cutoff ${x}, resonance ${y}`,
        value: { x: 25, y: 75 },
      });
      expect(p.thumb.getAttribute("aria-valuetext")).toBe(
        "cutoff 25, resonance 75"
      );
      p.unmount();
    });

    test("a label part names the thumb when it has no name", async () => {
      const p = await render(mount, {}, { label: "Filter" });
      expect(p.label.id).not.toBe("");
      expect(p.thumb.getAttribute("aria-labelledby")).toBe(p.label.id);
      p.unmount();
    });

    test("a named pad puts each axis in the form, as a hidden input", async () => {
      const p = await render(mount, { name: "pad", value: { x: 25, y: 75 } });
      const field = (name: string) =>
        p.root.querySelector<HTMLInputElement>(
          `input[type="hidden"][name="${name}"]`
        );
      expect(field("pad.x")?.value).toBe("25");
      expect(field("pad.y")?.value).toBe("75");
      p.unmount();
    });

    test("the thumb sits at the point, y from the bottom, and the root carries its place", async () => {
      const p = await render(mount, { value: { x: 25, y: 75 } });
      expect(styleOf(p.thumb)).toContain("left: 25%");
      expect(styleOf(p.thumb)).toContain("top: 25%");
      expect(styleOf(p.root)).toContain("--xy-pad-x: 25%");
      expect(styleOf(p.root)).toContain("--xy-pad-y: 25%");
      p.unmount();
    });

    test("arrows move one axis a step, Shift ten, each a change and a commit", async () => {
      const p = await render(mount);
      let event: KeyboardEvent | undefined;
      await p.act(() => {
        event = key(p.thumb, "ArrowRight");
      });
      expect(event?.defaultPrevented).toBe(true);
      expect(p.at()).toEqual({ x: 51, y: 50 });
      expect(p.changes.at(-1)).toEqual([{ x: 51, y: 50 }, "step-key"]);
      expect(p.commits.at(-1)).toEqual([{ x: 51, y: 50 }, "step-key"]);
      await p.act(() => key(p.thumb, "ArrowUp", { shiftKey: true }));
      expect(p.at()).toEqual({ x: 51, y: 60 });
      p.unmount();
    });

    test("Page Up moves y by a tenth of its range, Home and End go to the ends of x", async () => {
      const p = await render(mount);
      await p.act(() => key(p.thumb, "PageUp"));
      expect(p.at().y).toBe(60);
      await p.act(() => key(p.thumb, "End"));
      expect(p.at().x).toBe(100);
      await p.act(() => key(p.thumb, "Home"));
      expect(p.at().x).toBe(0);
      p.unmount();
    });

    test("the wheel moves the point, with a wheel reason", async () => {
      const p = await render(mount);
      await p.act(() =>
        p.control.dispatchEvent(
          new WheelEvent("wheel", {
            bubbles: true,
            cancelable: true,
            deltaY: -100,
          })
        )
      );
      expect(p.changes.at(-1)?.[1]).toBe("wheel");
      p.unmount();
    });

    test("cancel() in onValueChange refuses the point", async () => {
      const p = await render(mount, {
        onValueChange: (_value, details) => details.cancel(),
      });
      await p.act(() => key(p.thumb, "ArrowRight"));
      expect(p.at()).toEqual({ x: 50, y: 50 });
      expect(p.commits).toEqual([]);
      p.unmount();
    });

    test("a press moves the point under the pointer, committed on release", async () => {
      const p = await render(mount);
      await p.act(() =>
        pointer(p.control, "pointerdown", {
          clientX: 25,
          clientY: 25,
          pointerId: 1,
        })
      );
      expect(p.changes.at(-1)).toEqual([{ x: 25, y: 75 }, "track-press"]);
      await p.act(() =>
        pointer(p.control, "pointerup", {
          clientX: 25,
          clientY: 25,
          pointerId: 1,
        })
      );
      expect(p.commits.at(-1)).toEqual([{ x: 25, y: 75 }, "track-press"]);
      p.unmount();
    });

    test("a drag follows the pointer on both axes, and every part carries data-dragging", async () => {
      const p = await render(mount);
      await p.act(() => {
        pointer(p.control, "pointerdown", {
          clientX: 50,
          clientY: 50,
          pointerId: 1,
        });
        pointer(p.control, "pointermove", {
          clientX: 80,
          clientY: 20,
          pointerId: 1,
        });
      });
      await frame();
      await p.act(() => undefined);
      expect(p.changes.at(-1)).toEqual([{ x: 80, y: 80 }, "drag"]);
      for (const part of [p.root, p.control, p.thumb]) {
        expect(part.hasAttribute("data-dragging")).toBe(true);
      }
      await p.act(() =>
        pointer(p.control, "pointerup", {
          clientX: 80,
          clientY: 20,
          pointerId: 1,
        })
      );
      expect(p.commits.at(-1)).toEqual([{ x: 80, y: 80 }, "drag"]);
      expect(p.thumb.hasAttribute("data-dragging")).toBe(false);
      p.unmount();
    });

    test("Escape gives a drag up: the point back where the press found it, told as a cancel, nothing committed", async () => {
      const p = await render(mount, { defaultValue: { x: 30, y: 70 } });
      await p.act(() => {
        pointer(p.control, "pointerdown", {
          clientX: 50,
          clientY: 50,
          pointerId: 1,
        });
        pointer(p.control, "pointermove", {
          clientX: 80,
          clientY: 20,
          pointerId: 1,
        });
      });
      await frame();
      await p.act(() => undefined);
      expect(p.at()).toEqual({ x: 80, y: 80 });
      await p.act(() => {
        key(p.thumb, "Escape");
      });
      expect(p.changes.at(-1)).toEqual([{ x: 30, y: 70 }, "cancel"]);
      expect(p.at()).toEqual({ x: 30, y: 70 });
      expect(p.commits).toEqual([]);
      expect(p.thumb.hasAttribute("data-dragging")).toBe(false);
      // The pointer that lifts after it moves nothing.
      await p.act(() =>
        pointer(p.control, "pointerup", {
          clientX: 90,
          clientY: 10,
          pointerId: 1,
        })
      );
      expect(p.commits).toEqual([]);
      expect(p.at()).toEqual({ x: 30, y: 70 });
      p.unmount();
    });

    test("a pad gone mid-drag leaves Escape to the page", async () => {
      const p = await render(mount, { defaultValue: { x: 30, y: 70 } });
      await p.act(() => {
        pointer(p.control, "pointerdown", {
          clientX: 50,
          clientY: 50,
          pointerId: 1,
        });
      });
      p.unmount();
      await frame();
      const escape = new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "Escape",
      });
      document.body.dispatchEvent(escape);
      expect(escape.defaultPrevented).toBe(false);
    });

    test("Alt + press and Delete return to defaultValue; a double click is two presses", async () => {
      const p = await render(mount, { defaultValue: { x: 30, y: 70 } });
      await p.act(() => key(p.thumb, "End"));
      await p.act(() => key(p.thumb, "Delete"));
      expect(p.at()).toEqual({ x: 30, y: 70 });
      expect(p.commits.at(-1)).toEqual([{ x: 30, y: 70 }, "reset"]);
      await p.act(() => key(p.thumb, "End"));
      await p.act(() =>
        pointer(p.control, "pointerdown", {
          altKey: true,
          clientX: 10,
          clientY: 10,
          pointerId: 3,
        })
      );
      expect(p.at()).toEqual({ x: 30, y: 70 });
      await p.act(() => key(p.thumb, "End"));
      await p.act(() =>
        p.control.dispatchEvent(
          new MouseEvent("dblclick", { bubbles: true, cancelable: true })
        )
      );
      expect(p.at()).toEqual({ x: 100, y: 70 });
      p.unmount();
    });

    test("a disabled pad takes no key, wheel or press, and says so", async () => {
      const p = await render(mount, { disabled: true });
      await p.act(() => {
        key(p.thumb, "ArrowRight");
        p.control.dispatchEvent(
          new WheelEvent("wheel", {
            bubbles: true,
            cancelable: true,
            deltaY: -100,
          })
        );
        pointer(p.control, "pointerdown", {
          clientX: 25,
          clientY: 25,
          pointerId: 1,
        });
      });
      expect(p.changes).toEqual([]);
      expect(p.thumb.getAttribute("tabindex")).toBe("-1");
      expect(p.thumb.getAttribute("aria-disabled")).toBe("true");
      expect(p.thumb.hasAttribute("data-disabled")).toBe(true);
      p.unmount();
    });
  });
}
