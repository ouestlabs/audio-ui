import type { Glyph } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import { minus, plus, width } from "@audio-ui/icons/glyphs";
import { numberInput } from "@ui-sdk/core/number-input";
import { createParts } from "@ui-sdk/web";
import {
  dress,
  moveName,
  piece,
} from "@/registry/bases/audio-ui/elements/dress";
import {
  bindAddons,
  parameterFieldFormat,
  parameterFieldParts,
  parameterFieldSizes,
  parameterFieldSteppers,
} from "@/registry/bases/audio-ui/elements/parameter-field-parts";
import { cn } from "@/registry/lib/utils";
import {
  bindReset,
  bindTypedValue,
  typedValueOf,
} from "@/registry/primitives/typed-value";

/**
 * The parameter field as a custom element: ui-sdk's number input on a tag of
 * its own, `audio-ui-parameter-field`, drawn as the React field is. Its
 * attributes are the React field's props: `label`, `short-label`,
 * `hide-label`, `unit`, `size`, `min`, `max`, `step`, `large-step`,
 * `small-step`, `precision`, `scrub` (`horizontal`, `vertical` or `false`),
 * `scrub-sensitivity`, `steppers`, `disabled`, `locale` and `default-value`.
 * `value`, `format` and `parse` are properties. It reports each change as
 * `input` and the end of a gesture as `change`, with the value and the reason
 * in `detail`; `preventDefault()` refuses a change.
 */

/** The field on the page, with the properties a script sets. */
export interface ParameterFieldElement extends HTMLElement {
  defaultValue?: number;
  disabled: boolean;
  format?: Intl.NumberFormatOptions;
  locale?: string;
  max?: number;
  min?: number;
  /** Reads a value typed in its unit (`2k`, `2 kHz`), or returns `undefined` for text that is no value. */
  parse?: (text: string) => number | undefined;
  step?: number;
  value: number | null;
}

/** What the field draws from, beside the number input's own options. */
const DRAWN = [
  "disabled",
  "hide-label",
  "label",
  "scrub",
  "scrub-sensitivity",
  "short-label",
  "size",
  "steppers",
  "unit",
];

const numberOf = (el: Element, name: string) => {
  const text = el.getAttribute(name);
  return text === null ? undefined : Number(text);
};

const shownOf = (el: ParameterFieldElement) =>
  parameterFieldFormat(
    numberOf(el, "step") ?? 1,
    numberOf(el, "precision"),
    el.format
  );

/**
 * A native element the number input binds, under the `data-slot` shadcn's
 * styles find it by: the number input writes its own name over it, which is
 * put back before the page is painted.
 */
function bound(
  tag: string,
  slot: string,
  attributes: Record<string, string> = {}
) {
  const element = piece(tag, slot, attributes);
  new MutationObserver(() => {
    if (element.dataset.slot !== slot) {
      element.dataset.slot = slot;
    }
  }).observe(element, { attributeFilter: ["data-slot"] });
  return element;
}

/** An addon of the input group, at the field's start or its end. */
function addon(align: "inline-end" | "inline-start", ...held: Element[]) {
  const element = piece("div", "input-group-addon", {
    "data-align": align,
    "data-generated": "",
    role: "group",
  });
  for (const each of held) {
    element.appendChild(each);
  }
  return element;
}

/** A word of the field, its name or its unit, in a strip a drag scrubs the number from. */
function word(
  el: ParameterFieldElement,
  part: "parameter-field-label" | "parameter-field-unit",
  text: string
) {
  const span = document.createElement("span");
  span.setAttribute("data-part", part);
  span.className = cn(
    parameterFieldParts[part],
    part === "parameter-field-label" &&
      el.getAttribute("size") === "sm" &&
      parameterFieldSizes[part].sm
  );
  span.textContent = text;
  const scrub = el.getAttribute("scrub") ?? "horizontal";
  if (scrub === "false" || el.hasAttribute("disabled")) {
    return span;
  }
  const area = document.createElement("audio-ui-parameter-field-scrub-area");
  area.setAttribute("orientation", scrub);
  area.setAttribute(
    "pixels-per-step",
    el.getAttribute("scrub-sensitivity") ?? "4"
  );
  const cursor = document.createElement(
    "audio-ui-parameter-field-scrub-area-cursor"
  );
  cursor.className = "drop-shadow-sm";
  cursor.appendChild(iconElement(width, { className: "size-5" }));
  area.appendChild(span);
  area.appendChild(cursor);
  return area;
}

/** A stepper: shadcn's ghost button, which the number input binds. */
function stepper(step: "decrement" | "increment", name: string, glyph: Glyph) {
  const button = bound("button", "button", {
    "aria-label": name,
    "data-size": "icon-xs",
    "data-step": step,
    type: "button",
  });
  button.appendChild(iconElement(glyph));
  return button;
}

/** The addons around the number, as React draws them: drawn again when what they show changes. */
function drawAddons(el: ParameterFieldElement) {
  const input = el.querySelector(":scope > input") as HTMLInputElement;
  const label = el.getAttribute("label");
  if (label !== null) {
    input.setAttribute("aria-label", label);
  }
  for (const each of el.querySelectorAll(":scope > div[data-generated]")) {
    each.remove();
  }
  const steppers = el.hasAttribute("steppers");
  const names = parameterFieldSteppers(label ?? "", true);
  if (label !== null && !el.hasAttribute("hide-label")) {
    const shown = el.getAttribute("short-label") ?? label;
    el.insertBefore(
      addon("inline-start", word(el, "parameter-field-label", shown)),
      input
    );
  }
  if (steppers) {
    el.insertBefore(
      addon("inline-start", stepper("decrement", names.decrement, minus)),
      input
    );
  }
  const unit = el.getAttribute("unit");
  if (unit !== null || steppers) {
    el.appendChild(
      addon(
        "inline-end",
        ...(unit === null ? [] : [word(el, "parameter-field-unit", unit)]),
        ...(steppers ? [stepper("increment", names.increment, plus)] : [])
      )
    );
  }
}

/** Draws the field on its root, and binds what a number input does not do itself: a value typed in its unit, a reset. Returns how to stop. */
function drawField(
  root: HTMLElement,
  { api }: { api: ReturnType<typeof numberInput>["api"] }
) {
  const el = root as ParameterFieldElement;
  el.setAttribute("data-part", "parameter-field");
  const writeSize = () =>
    el.setAttribute("data-size", el.getAttribute("size") ?? "default");
  writeSize();
  let input = el.querySelector<HTMLInputElement>(":scope > input");
  if (!input) {
    input = bound("input", "input-group-control") as HTMLInputElement;
    moveName(el, input);
    for (const type of ["input", "change"]) {
      input.addEventListener(type, (event) => event.stopPropagation());
    }
    el.appendChild(input);
  }
  drawAddons(el);
  const undress = dress(el, parameterFieldParts, parameterFieldSizes);
  const attributes = new MutationObserver(() => {
    writeSize();
    drawAddons(el);
  });
  attributes.observe(el, { attributeFilter: DRAWN });
  // A form's control says its changes in plain events too: the field's own, of the same names, say the value and the reason, so those stop before any listener of the page.
  const hush = (event: Event) => {
    if (event.target === el && !(event instanceof CustomEvent)) {
      event.stopImmediatePropagation();
    }
  };
  for (const type of ["input", "change"]) {
    el.addEventListener(type, hush, true);
  }
  const stops = [
    ...["input", "change"].map(
      (type) => () => el.removeEventListener(type, hush, true)
    ),
    bindAddons(el),
    bindTypedValue(el, () =>
      el.parse
        ? typedValueOf({
            format: shownOf(el),
            host: el,
            locale: el.locale,
            max: numberOf(el, "max"),
            min: numberOf(el, "min"),
            parse: el.parse,
            unit: el.getAttribute("unit") ?? undefined,
            value: el.value ?? 0,
          })
        : undefined
    ),
    bindReset(el, () =>
      el.value === null
        ? undefined
        : {
            defaultValue: numberOf(el, "default-value"),
            disabled: el.hasAttribute("disabled"),
            onValueChange: (value, { cancel, event }) => {
              // The number input tells the change, which a listener may refuse, but not its end.
              if (!api.setValue(value, { event, reason: "reset" })) {
                cancel();
              }
            },
            onValueCommit: (value) =>
              el.dispatchEvent(
                new CustomEvent("change", {
                  detail: { reason: "reset", value },
                })
              ),
            value: el.value,
          }
    ),
  ];
  return () => {
    attributes.disconnect();
    undress();
    for (const stop of stops) {
      stop();
    }
  };
}

const stepperOf = (step: string) => (el: HTMLElement) =>
  el.querySelector<HTMLElement>(`button[data-step="${step}"]`);

/** The field's tag, and the strips a drag scrubs it from. */
export const parts = createParts(numberInput, {
  root: {
    api: ["getValue", "setValue", "increment", "decrement", "focus"],
    // The input and the buttons fill their slots as they are, with no wrapper, so shadcn's input group finds them where React puts them.
    children: {
      control: (el) => el.querySelector<HTMLElement>(":scope > input"),
      decrement: stepperOf("decrement"),
      increment: stepperOf("increment"),
    },
    events: { onValueChange: "input", onValueCommit: "change" },
    formAssociated: true,
    host: { role: "group" },
    kinds: { controlId: null },
    optionalChildren: ["control", "decrement", "increment"],
    options: (el) => {
      const step = numberOf(el, "step") ?? 1;
      return {
        // It starts at its value, or as in React at its default, its lowest or 0; a reset reads `default-value` itself.
        defaultValue:
          numberOf(el, "value") ??
          numberOf(el, "default-value") ??
          numberOf(el, "min") ??
          0,
        format: shownOf(el as ParameterFieldElement),
        largeStep: numberOf(el, "large-step") ?? step * 10,
        smallStep: numberOf(el, "small-step") ?? step / 10,
        wheel: false,
      };
    },
    // The scrub cursor is fixed to the viewport, so it moves to the body while shown.
    portal: { container: () => document.body, slots: ["scrub-area-cursor"] },
    properties: ["parse"],
    render: drawField,
    state: {
      value: {
        get: (api) => api.getValue(),
        set: (api, value: number | null) => api.setValue(value),
      },
    },
    tag: "audio-ui-parameter-field",
  },
  "scrub-area": "audio-ui-parameter-field-scrub-area",
  "scrub-area-cursor": {
    display: "block",
    tag: "audio-ui-parameter-field-scrub-area-cursor",
  },
});
