import { expect, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { SHIPPED_PRIMITIVES } from "@/registry/bases/primitives";
import { Timeline } from "@/registry/primitives/timeline/react/index.tsx";
import { Waveform } from "@/registry/primitives/waveform/react/index.tsx";
import { assist } from "./helpers.ts";

type Slots = Record<string, { on?: Record<string, unknown> }>;

test("every part that hears a native input's change hears its input too, the one React lets through", async () => {
  const deaf: string[] = [];
  let hearing = 0;
  for (const name of SHIPPED_PRIMITIVES) {
    // biome-ignore lint/performance/noAwaitInLoops: thirteen small modules
    const module = await import(`@/registry/primitives/${name}/core.ts`);
    const primitives = Object.values(module).filter(
      (value): value is { slots: Slots } =>
        typeof value === "function" && "slots" in value
    );
    expect([name, primitives.length]).not.toEqual([name, 0]);
    for (const [slot, { on }] of primitives.flatMap(({ slots }) =>
      Object.entries(slots)
    )) {
      if (on?.change) {
        hearing += 1;
        if (!on.input) {
          deaf.push(`${name} ${slot}`);
        }
      }
    }
  }
  expect(hearing).toBeGreaterThan(20);
  expect(deaf).toEqual([]);
});

test("in React, a scrollbar's input shows where assistive technology scrolled, though nothing renders", async () => {
  const width = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "clientWidth"
  );
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 800,
  });
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  try {
    await act(async () => {
      root.render(
        <>
          <Timeline.Root duration={16} zoom={200}>
            <Timeline.Scrollbar aria-label="Scroll the tracks" />
            <Timeline.Viewport>
              <Timeline.Lane />
            </Timeline.Viewport>
          </Timeline.Root>
          <Waveform.Root defaultRange={[0, 4]} duration={16} zoomable>
            <Waveform.Scrollbar aria-label="Scroll the sound" />
          </Waveform.Root>
        </>
      );
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    for (const slot of ["timeline-scroll-input", "waveform-scroll-input"]) {
      const input = container.querySelector(
        `[data-slot="${slot}"]`
      ) as HTMLInputElement;
      for (const asked of [3, 6]) {
        // biome-ignore lint/performance/noAwaitInLoops: one value after the other
        await act(async () => assist(input, asked));
        expect([slot, input.value]).toEqual([slot, String(asked)]);
      }
    }
  } finally {
    act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
    if (width) {
      Object.defineProperty(HTMLElement.prototype, "clientWidth", width);
    }
  }
});
