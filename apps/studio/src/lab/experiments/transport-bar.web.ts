import "@/components/audio-ui/transport/web";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
import type { TransportShortcuts } from "@/components/audio-ui/transport/core";
import type { Meter } from "@/lib/models/meter";
import type { Parameter } from "@/lib/models/parameter";
import type { Recording } from "@/lib/models/recording";
import type { Transport } from "@/lib/models/transport";
import { bindParameter } from "@/lib/models/web";
import { transportOptionsOf } from "@/lib/models/arrangement/transport-options";

/** What the bar's element says of a switch pressed: the value asked for, why and by whom; refused with `preventDefault`. */
const askedOf = (event: Event) => {
  const { detail } = event as CustomEvent<{
    reason: string;
    source?: string;
    value: never;
  }>;
  return { ...detail, cancel: () => event.preventDefault() };
};

/**
 * The Transport primitive's element over the models, as React's
 * `TransportBar` draws it: play, the loop, the position in the meter's bars
 * and the tempo's field; with a `recording`, its record button; with
 * `metronomable`, `countable`, `punchable` and `automatable`, those switches;
 * with a `volume`, its field beside the tempo. What the models hold is
 * written onto it as they change. Returns the element and how to stop.
 */
export function transportBarElement({
  automatable = false,
  countable = false,
  meter,
  metronomable = false,
  punchable = false,
  recording,
  shortcuts,
  transport,
  volume,
}: {
  automatable?: boolean;
  countable?: boolean;
  meter: Meter;
  metronomable?: boolean;
  punchable?: boolean;
  recording?: Pick<Recording, "get" | "record" | "stop" | "subscribe">;
  /** The keys the app answers for the switches, said in their hints. */
  shortcuts?: TransportShortcuts;
  transport: Transport;
  volume?: Parameter;
}) {
  const bar = transportOptionsOf(transport, meter, recording);
  const element = document.createElement("audio-ui-transport") as HTMLElement &
    Record<string, unknown>;
  const switches = {
    automatable,
    countable,
    metronomable,
    punchable,
    recordable: recording !== undefined,
  };
  for (const [name, on] of Object.entries(switches)) {
    element.toggleAttribute(name, on);
  }
  element.setAttribute("extra", volume ? "Tempo and volume" : "Tempo");
  if (shortcuts) {
    element.setAttribute(
      "shortcuts",
      Object.entries(shortcuts)
        .map(([slot, key]) => `${slot}: ${key}`)
        .join("; ")
    );
  }
  const {
    onAutomationArmChange,
    onCountInChange,
    onLoopChange,
    onMetronomeChange,
    onPunchChange,
    onRecordingChange,
    ...options
  } = bar.options;
  Object.assign(element, options, bar.held());
  const fields = document.createElement("div");
  fields.className = "flex items-center gap-3 @max-sm/transport:flex-col";
  const unbind = [transport.tempo, ...(volume ? [volume] : [])].map(
    (parameter) => {
      const field = parameterField(parameter.label, {
        unit: (parameter.descriptor as { unit?: string }).unit,
      });
      const holder = document.createElement("div");
      holder.className = "w-44";
      holder.append(field);
      fields.append(holder);
      return bindParameter(field, parameter, "field");
    }
  );
  element.append(fields);
  const handlers: Record<
    string,
    (value: never, details: ReturnType<typeof askedOf>) => void
  > = {
    automationarmchange: onAutomationArmChange,
    countinchange: onCountInChange,
    loopchange: onLoopChange,
    metronomechange: onMetronomeChange,
    punchchange: onPunchChange,
    recordingchange: onRecordingChange,
  };
  const listeners = Object.entries(handlers).map(([type, handle]) => {
    const listener = (event: Event) => {
      const details = askedOf(event);
      handle(details.value, details);
    };
    element.addEventListener(type, listener);
    return () => element.removeEventListener(type, listener);
  });
  const show = () => Object.assign(element, bar.held());
  const stops = [
    transport.subscribe(show),
    recording?.subscribe(show) ?? (() => undefined),
  ];
  return {
    element,
    remove: () => {
      for (const stop of [...stops, ...listeners, ...unbind]) {
        stop();
      }
      element.remove();
    },
  };
}
