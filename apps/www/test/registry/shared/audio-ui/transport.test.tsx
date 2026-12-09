import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { act, render } from "@testing-library/react";
import { Transport } from "@/registry/bases/shared/audio-ui/elements/transport";
import { installFrames } from "../../../primitives/helpers.ts";

/** The observers made while a test runs, each with the elements it observes. */
let observers: { callback: ResizeObserverCallback; targets: Element[] }[] = [];
let frames: ReturnType<typeof installFrames>;
const original = globalThis.ResizeObserver;

beforeEach(() => {
  observers = [];
  globalThis.ResizeObserver = class {
    readonly targets: Element[] = [];
    constructor(callback: ResizeObserverCallback) {
      observers.push({ callback, targets: this.targets });
    }
    disconnect = () => undefined;
    observe = (target: Element) => {
      this.targets.push(target);
    };
    unobserve = () => undefined;
  } as unknown as typeof ResizeObserver;
  frames = installFrames();
});

afterEach(() => {
  frames.restore();
  globalThis.ResizeObserver = original;
});

/** A bar with a tempo at its end, which needs 600px: it starts 400px wide. */
function setup() {
  const view = render(
    <Transport aria-label="Transport" extra="Tempo">
      <span>120 BPM</span>
    </Transport>
  );
  const bar = view.container.querySelector(
    '[data-slot="transport"]'
  ) as HTMLElement;
  const size = { width: 400 };
  Object.defineProperty(bar, "clientWidth", { get: () => size.width });
  Object.defineProperty(bar, "scrollWidth", { get: () => 600 });
  /** Delivers a resize of the bar, as the browser does in its layout pass. */
  const resize = (width: number) => {
    size.width = width;
    act(() => {
      for (const { callback, targets } of observers) {
        if (targets.includes(bar)) {
          callback([], {} as ResizeObserver);
        }
      }
    });
  };
  const folded = () => bar.hasAttribute("data-extra-folded");
  return { folded, resize, view };
}

describe("Transport", () => {
  test("folds and unfolds what the app put in the bar on the next frame, not inside the observer's callback", () => {
    const { folded, resize } = setup();
    resize(400);
    expect(folded()).toBe(false);
    act(() => frames.fire(16));
    expect(folded()).toBe(true);

    resize(700);
    expect(folded()).toBe(true);
    act(() => frames.fire(32));
    expect(folded()).toBe(false);
  });

  test("leaves the bar as it is once unmounted, with a frame still to come", () => {
    const { folded, resize, view } = setup();
    resize(400);
    view.unmount();
    act(() => frames.fire(16));
    expect(folded()).toBe(false);
  });
});
