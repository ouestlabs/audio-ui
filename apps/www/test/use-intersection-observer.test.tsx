import { afterEach, beforeEach, expect, test } from "bun:test";
import { render } from "@testing-library/react";
import { useRef } from "react";
import { useIntersectionObserver } from "@/hooks/use-intersection-observer";

const Native = globalThis.IntersectionObserver;
let asked: IntersectionObserverInit[];

beforeEach(() => {
  asked = [];
  globalThis.IntersectionObserver = class extends Native {
    constructor(
      callback: IntersectionObserverCallback,
      options: IntersectionObserverInit = {}
    ) {
      super(callback, options);
      asked.push(options);
    }
  };
});

afterEach(() => {
  globalThis.IntersectionObserver = Native;
});

function Watched() {
  const ref = useRef<HTMLDivElement>(null);
  useIntersectionObserver(ref, { rootMargin: "7px" });
  return <div ref={ref} />;
}

/** The docs scroll in a frame, which cuts what is out of it before the window's margin counts. */
test("a margin is the frame's the page scrolls in, not the window's alone", () => {
  render(<Watched />);
  expect(asked).toEqual([
    expect.objectContaining({ rootMargin: "7px", scrollMargin: "7px" }),
  ]);
});
