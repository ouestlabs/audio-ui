import "@/components/audio-ui/meter/web";
import type { MeterFrame } from "@/components/audio-ui/meter/core";
import type { Signal } from "@/models/signal";

/** The levels as `audio-ui-meter`, drawn from the signal's source. Returns it, and how to take it away. */
export function mountSignalElements(
  into: Element,
  signal: Signal<MeterFrame>,
  range: { marks: readonly number[]; max: number; min: number }
) {
  // A meter written with no parts draws a channel for each level of its source.
  const meter = document.createElement("audio-ui-meter") as HTMLElement & {
    source?: unknown;
  };
  meter.setAttribute("aria-label", signal.label);
  meter.setAttribute("data-agent-hidden", "");
  // The React meter's default scale.
  meter.setAttribute("scale", "iec");
  meter.setAttribute("marks", JSON.stringify(range.marks));
  meter.setAttribute("max", String(range.max));
  meter.setAttribute("min", String(range.min));
  meter.source = signal.source;
  into.append(meter);
  return {
    elements: { meter },
    remove: () => meter.remove(),
  };
}
