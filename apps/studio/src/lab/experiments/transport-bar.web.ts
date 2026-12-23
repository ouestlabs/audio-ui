import { iconElement } from "@audio-ui/icons/dom";
import { check } from "@audio-ui/icons/glyphs";
import "@/components/audio-ui/parameter-field/element";
import "@/components/audio-ui/transport/element";
import type { TransportShortcuts } from "@/components/audio-ui/transport/core";
import { transportChrome } from "@/components/audio-ui/transport-parts";
import { transportOptionsOf } from "@/lib/models/arrangement/transport-options";
import type { Meter } from "@/lib/models/meter";
import type { Parameter } from "@/lib/models/parameter";
import type { Recording } from "@/lib/models/recording";
import type { Transport } from "@/lib/models/transport";
import { bindParameter } from "@/lib/models/web";

/** What the bar's element says of a switch pressed: the value asked for, why and by whom; refused with `preventDefault`. */
const askedOf = (event: Event) => {
  const { detail } = event as CustomEvent<{
    reason: string;
    source?: string;
    value: never;
  }>;
  return { ...detail, cancel: () => event.preventDefault() };
};

/** How long a count-in may be, in bars. */
const COUNT_BARS = [1, 2, 4] as const;

/** An element made with its attributes. */
function made(tag: string, attributes: Record<string, string> = {}) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

/** A parameter's field in the bar, as React's: its name, its number, its unit. */
export function barField(parameter: Parameter) {
  const { unit } = parameter.descriptor as { unit?: string };
  return made("audio-ui-parameter-field", {
    label: parameter.label,
    ...(unit === undefined ? {} : { unit }),
  });
}

/** The count-in's length in the ⋯ menu, as React's bar draws it: one picked switches it on. Returns the group, and how to show the length the transport holds. */
export function countInBars(transport: Transport) {
  const group = made("ui-menu-group", { slot: "menu" });
  const label = made("ui-menu-group-label", {
    class: transportChrome["menu-label"],
  });
  label.textContent = "Count-in";
  const radios = made("ui-menu-radio-group") as HTMLElement & {
    value: string;
  };
  for (const bars of COUNT_BARS) {
    const item = made("ui-menu-radio-item", {
      class: transportChrome["menu-radio-item"],
      value: String(bars),
    });
    const indicator = made("span", {
      class: transportChrome["menu-indicator"],
    });
    const mark = made("ui-menu-item-indicator");
    mark.appendChild(iconElement(check, { className: "size-4" }));
    indicator.appendChild(mark);
    item.appendChild(indicator);
    item.appendChild(
      document.createTextNode(bars === 1 ? "1 bar" : `${bars} bars`)
    );
    radios.appendChild(item);
  }
  radios.addEventListener("valuechange", (event) => {
    const { value } = (event as CustomEvent<{ value: string }>).detail;
    transport.countIn(Number(value), { source: "pointer" });
  });
  group.appendChild(label);
  group.appendChild(radios);
  const show = () => {
    radios.value = String(transport.state().countIn.bars);
  };
  show();
  return { group, show };
}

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
      const field = barField(parameter);
      const holder = document.createElement("div");
      holder.className = "w-44";
      holder.append(field);
      fields.append(holder);
      return bindParameter(field, parameter, "field");
    }
  );
  element.append(fields);
  const count = countable ? countInBars(transport) : undefined;
  if (count) {
    element.appendChild(count.group);
  }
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
  const show = () => {
    Object.assign(element, bar.held());
    count?.show();
  };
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
