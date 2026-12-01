import { dress } from "@/components/audio-ui/dress";
import { meterParts, meterSizes } from "@/components/audio-ui/meter";
import "@/components/audio-ui/meter/web";
import type { MeterFrame } from "@/components/audio-ui/meter/core";
import type { Signal } from "@/models/signal";

/** One channel of `audio-ui-meter`, as a page writes it. */
function channel(index: number, name: string) {
  const element = document.createElement("audio-ui-meter-channel");
  element.setAttribute("index", String(index));
  element.setAttribute("aria-label", name);
  const track = document.createElement("audio-ui-meter-track");
  track.append(
    document.createElement("audio-ui-meter-indicator"),
    document.createElement("audio-ui-meter-peak")
  );
  element.append(track, document.createElement("audio-ui-meter-value"));
  return element;
}

/** The levels as `audio-ui-meter`, drawn from the signal's source. Returns it, and how to take it away. */
export function mountSignalElements(into: Element, signal: Signal<MeterFrame>) {
  const meter = document.createElement("audio-ui-meter") as HTMLElement & {
    source?: unknown;
  };
  meter.setAttribute("data-size", "default");
  meter.setAttribute("data-agent-hidden", "");
  meter.append(channel(0, "Left"), channel(1, "Right"));
  meter.source = signal.source;
  const stop = dress(meter, meterParts, meterSizes);
  into.append(meter);
  return {
    elements: { meter },
    remove: () => {
      stop();
      meter.remove();
    },
  };
}
