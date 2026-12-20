import "@/components/audio-ui/knob/element";
import "@/components/audio-ui/meter/element";
import type { Parameter } from "@/lib/models/parameter";
import type { Levels } from "@/lib/models/signal/levels";
import { bindParameter } from "@/lib/models/web";
import {
  CONTROL_CLASS,
  CONTROL_LABEL_CLASS,
  KNOB_CLASS,
  METER_CLASS,
  OUTPUT_METER,
  VOLUME_CLASS,
  VOLUME_COLUMN_CLASS,
} from "./panel-look";

/** An element of `tag` with `classes`, holding `children`. */
function tag(name: string, classes: string, children: (Node | string)[] = []) {
  const element = document.createElement(name);
  element.className = classes;
  element.append(...children);
  return element;
}

/** A control of a device's panel on a knob, as in React: `label` over it, its value under it, a number by its value and a choice by its detents. Returns it and how to unbind it. */
export function knobControl(
  parameter: Parameter,
  label = parameter.label,
  className = CONTROL_CLASS
) {
  const name = tag("span", CONTROL_LABEL_CLASS, [label]);
  name.setAttribute("aria-hidden", "true");
  name.title = parameter.label;
  const knob = tag("audio-ui-knob", KNOB_CLASS);
  knob.setAttribute("aria-label", parameter.label);
  knob.setAttribute("editable", "");
  knob.setAttribute("size", "sm");
  knob.setAttribute("value-label", "always");
  const stop = bindParameter(
    knob,
    parameter,
    parameter.descriptor.kind === "choice" ? "travel" : "control"
  );
  return { element: tag("div", className, [name, knob]), stop };
}

/** The volume on a knob with the output's meter beside its dial, as in React: each channel's level and peak drawn from the levels' source. Returns it and how to unbind it. */
export function volumeControl(volume: Parameter, levels: Levels) {
  const meter = tag("audio-ui-meter", METER_CLASS) as HTMLElement & {
    source?: Levels["source"];
  };
  for (const [name, value] of Object.entries({
    "aria-label": levels.label,
    "data-agent-hidden": "",
    max: String(OUTPUT_METER.max),
    min: String(OUTPUT_METER.min),
    scale: OUTPUT_METER.scale,
    size: "sm",
    "warn-threshold": String(OUTPUT_METER.warnThreshold),
  })) {
    meter.setAttribute(name, value);
  }
  meter.source = levels.source;
  const { element, stop } = knobControl(
    volume,
    volume.label,
    VOLUME_COLUMN_CLASS
  );
  return { element: tag("div", VOLUME_CLASS, [element, meter]), stop };
}
