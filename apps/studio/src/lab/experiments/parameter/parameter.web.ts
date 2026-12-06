import "@/components/audio-ui/fader/web";
import "@/components/audio-ui/knob/web";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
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
  // A knob written with no parts draws the React knob's own.
  const knob = tag("audio-ui-knob", {
    ...name,
    editable: "",
    size: "lg",
    "value-label": "always",
  });
  const fader = tag("audio-ui-fader", { ...name, editable: "" });
  const field = parameterField(parameter.label, {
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
