import { expect, test } from "bun:test";
import { act, Profiler } from "react";
import { createRoot } from "react-dom/client";
import { Waveform } from "@/registry/primitives/waveform/react/index.tsx";

let renders = 0;
const onRender = () => {
  renders += 1;
};
const sound = [new Float32Array(1000)];
const window = [20, 60] as const;

test("a move of the window renders no part of the scrollbar, which follows it", () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const part = <Found extends HTMLElement>(slot: string) =>
    container.querySelector<Found>(`[data-slot="waveform-${slot}"]`) as Found;
  try {
    act(() =>
      root.render(
        <Waveform.Root
          aria-label="Take"
          channels={sound}
          defaultRange={window}
          duration={100}
          zoomable
        >
          <Waveform.Control />
          <Profiler id="scrollbar" onRender={onRender}>
            <Waveform.Scrollbar aria-label="Scroll">
              <Waveform.ScrollThumb style={{ opacity: 0.5 }} />
            </Waveform.Scrollbar>
          </Profiler>
        </Waveform.Root>
      )
    );
    const thumb = part("scroll-thumb");
    const input = part<HTMLInputElement>("scroll-input");
    expect([thumb.style.left, thumb.style.width]).toEqual(["20%", "40%"]);
    expect(input.value).toBe("20");
    renders = 0;
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "End",
        })
      );
    });
    expect([thumb.style.left, thumb.style.width]).toEqual(["60%", "40%"]);
    expect(thumb.style.opacity).toBe("0.5");
    expect(input.value).toBe("60");
    expect(input.getAttribute("aria-valuetext")).toContain("60");
    expect(renders).toBe(0);
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});
