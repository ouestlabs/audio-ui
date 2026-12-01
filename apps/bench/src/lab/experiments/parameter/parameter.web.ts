import "@/components/audio-ui/fader/web";
import "@/components/audio-ui/knob/web";
import { dress } from "@/components/audio-ui/dress";
import { faderParts, faderSizes } from "@/components/audio-ui/fader";
import { knobParts, knobSizes } from "@/components/audio-ui/knob";
import { numberInput } from "@/lab/experiments/web-number-input";
import type { Parameter } from "@/models/parameter";
import { bindParameter } from "@/models/web";

/** An element with its children, as a page writes it. */
function tag(
  name: string,
  attributes: Record<string, string> = {},
  children: Element[] = []
) {
  const element = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  element.append(...children);
  return element;
}

/**
 * The cutoff as custom elements: audio/ui's knob and fader, and ui-sdk's
 * number input, each bound to the parameter. Returns them, and how to take
 * them away.
 */
export function mountParameterElements(into: Element, parameter: Parameter) {
  const name = { "aria-label": parameter.label };
  const knob = tag(
    "audio-ui-knob",
    { "data-readout": "always", "data-size": "lg" },
    [
      tag("audio-ui-knob-control", {}, [
        tag("audio-ui-knob-track"),
        tag("audio-ui-knob-indicator"),
        tag("audio-ui-knob-thumb", name),
      ]),
      tag("audio-ui-knob-value"),
    ]
  );
  const fader = tag("audio-ui-fader", { "data-readout": "auto" }, [
    tag("audio-ui-fader-control", {}, [
      tag("audio-ui-fader-track", {}, [tag("audio-ui-fader-indicator")]),
      tag("audio-ui-fader-thumb", name),
    ]),
    tag("audio-ui-fader-value"),
  ]);
  const field = numberInput(parameter.label, {
    unit:
      parameter.descriptor.kind === "toggle" ||
      parameter.descriptor.kind === "choice"
        ? undefined
        : parameter.descriptor.unit,
  });
  const stage = tag("div", { class: "h-44" }, [fader]);
  const sized = tag("div", { class: "w-36" }, [field]);
  const row = tag("div", { class: "flex items-end gap-10" }, [
    knob,
    stage,
    sized,
  ]);
  into.append(row);
  const unbind = [
    dress(knob, knobParts, knobSizes, "lg"),
    dress(fader, faderParts, faderSizes),
    bindParameter(knob, parameter),
    bindParameter(fader, parameter, "travel"),
    bindParameter(field, parameter, "field"),
  ];
  return {
    elements: { fader, field, knob },
    remove: () => {
      for (const each of unbind) {
        each();
      }
      row.remove();
    },
  };
}
