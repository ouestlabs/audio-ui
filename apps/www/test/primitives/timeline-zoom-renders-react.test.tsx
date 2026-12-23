import { expect, test } from "bun:test";
import { act, Profiler, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Timeline } from "@/registry/primitives/timeline/react/index.tsx";

/** The parts rendered since the last step, by name, through a Profiler around each. */
const renders = new Set<string>();
const onRender = (name: string) => {
  renders.add(name);
};
const counted = (name: string, node: ReactNode) => (
  <Profiler id={name} onRender={onRender}>
    {node}
  </Profiler>
);

/** A number the page holds and moves: a zoom as a time axis hands it, or the position of what plays. */
function held(initial: number) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    set: (next: number) => {
      value = next;
      for (const listener of listeners) {
        listener();
      }
    },
    source: {
      getSnapshot: () => value,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
  };
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 50));

test("a step of a zoom renders no part while it plays, and the scrollbar follows the window", async () => {
  const width = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "clientWidth"
  );
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 800,
  });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const zoom = held(100);
  const position = held(0);
  const step = (next: number) =>
    act(async () => {
      zoom.set(next);
      await settled();
    });
  const part = <Found extends HTMLElement>(slot: string) =>
    container.querySelector<Found>(`[data-slot="timeline-${slot}"]`) as Found;
  try {
    await act(async () => {
      root.render(
        <Timeline.Root
          aria-label="Arrangement"
          duration={16}
          source={position.source}
          zoomSource={zoom.source}
        >
          {counted(
            "scrollbar",
            <Timeline.Scrollbar aria-label="Scroll">
              <Timeline.ScrollThumb style={{ opacity: 0.5 }} />
            </Timeline.Scrollbar>
          )}
          <Timeline.Viewport>
            {counted(
              "track",
              <Timeline.Track track="drums">
                <Timeline.Lane />
              </Timeline.Track>
            )}
            {counted("playhead", <Timeline.Playhead />)}
          </Timeline.Viewport>
        </Timeline.Root>
      );
      await settled();
    });
    expect(part("scroll-thumb").style.width).toBe("50%");
    await step(200);
    const follows = async (next: number, shown: number) => {
      renders.clear();
      position.set(position.source.getSnapshot() + 0.02);
      await step(next);
      expect([...renders]).toEqual([]);
      const thumb = part("scroll-thumb");
      const input = part<HTMLInputElement>("scroll-input");
      expect(thumb.style.width).toBe(`${shown}%`);
      expect(thumb.style.opacity).toBe("0.5");
      expect(Number(input.max)).toBeCloseTo(16 - (16 * shown) / 100);
      expect(Number.parseFloat(thumb.style.left)).toBeCloseTo(
        (Number(input.value) / 16) * 100
      );
      expect(part("scrollbar").hasAttribute("data-whole")).toBe(false);
    };
    await follows(250, 20);
    await follows(320, 15.625);
    await step(50);
    expect(part("scrollbar").hasAttribute("data-whole")).toBe(true);
  } finally {
    act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
    if (width) {
      Object.defineProperty(HTMLElement.prototype, "clientWidth", width);
    }
  }
});
