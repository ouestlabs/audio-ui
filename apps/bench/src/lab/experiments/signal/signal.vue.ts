import { createApp, h } from "vue";
import type { MeterFrame } from "@/components/audio-ui/meter/core";
import { Meter } from "@/components/audio-ui/meter/vue";
import type { Signal } from "@/models/signal";

/** The levels as a Vue meter, drawn from the signal's source. Returns how to take it away. */
export function mountSignalVue(
  into: Element,
  signal: Signal<MeterFrame>,
  range: { marks: readonly number[]; max: number; min: number }
) {
  const app = createApp({
    render: () =>
      h(Meter, {
        "aria-label": signal.label,
        "data-agent-hidden": "",
        marks: range.marks,
        max: range.max,
        min: range.min,
        source: signal.source,
      }),
  });
  app.mount(into);
  return { remove: () => app.unmount() };
}
