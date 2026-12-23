import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { render } from "@testing-library/react";
import { act, useEffect, useRef } from "react";

// The elements draw their icons through the registry, which a test has no bundler for.
mock.module("@/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}));
mock.module("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));

const { useFolded } = await import(
  "@/registry/bases/audio-ui/elements/transport"
);
const { foldExtra } = await import(
  "@/registry/bases/audio-ui/elements/transport-common"
);

/** The bar's width, that of what the app put at its end, and what the transport's row takes: with its own end, and once it has folded it. */
const BAR = 632;
const END = 304;
const ROW = 412;
const FOLDED_ROW = 200;

const has = (selector: string) => document.querySelector(selector) !== null;
/** The room the transport has: the bar's, less what is at its end. */
const room = () => BAR - (has("[data-end]") ? END : 0);
const rowOf = () => (has("[data-extra-folded]") ? FOLDED_ROW : ROW);

/** The widths a browser would give now: the bar's, and those of the transport and of what holds it. */
const widths = {
  clientWidth: (element: Element) =>
    element.hasAttribute("data-bar") ? BAR : room(),
  scrollWidth: (element: Element) =>
    element.hasAttribute("data-bar") ? BAR : Math.max(room(), rowOf()),
};
const own = Object.keys(widths).map(
  (name) =>
    [
      name,
      Object.getOwnPropertyDescriptor(HTMLElement.prototype, name),
    ] as const
);
const {
  cancelAnimationFrame: cancel,
  requestAnimationFrame: request,
  ResizeObserver: Observer,
} = globalThis;

/** The observers a page has, told as a browser tells them: once at first, then when a size changed. */
let observers: { look: () => void }[] = [];
class Resizes {
  seen = "";
  readonly told: () => void;
  constructor(told: () => void) {
    this.told = told;
    observers.push(this);
  }
  look() {
    // A row folded or not is as wide and not as tall.
    const size = `${room()} ${rowOf()}`;
    if (size !== this.seen) {
      this.seen = size;
      this.told();
    }
  }
  observe() {
    this.seen = "";
  }
  disconnect() {
    observers = observers.filter((observer) => observer !== this);
  }
}

/** What was asked for the next frame, by its number. */
let asked = new Map<number, () => void>();
let count = 0;

beforeEach(() => {
  observers = [];
  asked = new Map();
  Reflect.set(globalThis, "ResizeObserver", Resizes);
  Reflect.set(globalThis, "requestAnimationFrame", (run: () => void) => {
    count += 1;
    asked.set(count, run);
    return count;
  });
  Reflect.set(globalThis, "cancelAnimationFrame", (id: number) =>
    asked.delete(id)
  );
  for (const [name, read] of Object.entries(widths)) {
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      get(this: Element) {
        return read(this);
      },
    });
  }
});
afterEach(() => {
  Object.assign(globalThis, {
    cancelAnimationFrame: cancel,
    requestAnimationFrame: request,
    ResizeObserver: Observer,
  });
  for (const [name, descriptor] of own) {
    if (descriptor) {
      Object.defineProperty(HTMLElement.prototype, name, descriptor);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, name);
    }
  }
});

/** A bar with a transport, which folds its own end, and what the app put beside it. */
function Bar() {
  const bar = useRef<HTMLDivElement>(null);
  const transport = useRef<HTMLDivElement>(null);
  const folded = useFolded(bar);
  useEffect(
    () => (transport.current ? foldExtra(transport.current) : undefined),
    []
  );
  return (
    <div data-bar="" ref={bar}>
      <div>
        <div data-slot="transport" ref={transport} />
      </div>
      {folded ? null : <div data-end="" />}
    </div>
  );
}

/** One frame of a browser: what was asked for it, then the observers told of what that changed, and React after both. */
const frame = () =>
  act(() => {
    const now = [...asked];
    for (const [id, run] of now) {
      if (asked.delete(id)) {
        run();
      }
    }
    for (const observer of [...observers]) {
      observer.look();
    }
  });

describe("a bar with a transport and no room for what is at its end", () => {
  test("folds it once, and leaves it there", () => {
    render(<Bar />);
    const shown = Array.from({ length: 16 }, () => {
      frame();
      return has("[data-end]");
    });
    // A frame to see the bar, one to fold its end.
    expect(shown).toEqual(shown.map((_, index) => index === 0));
    // The transport has the room its neighbor left: nothing of its own is folded.
    expect(has("[data-extra-folded]")).toBe(false);
    expect(asked.size).toBe(0);
  });
});
