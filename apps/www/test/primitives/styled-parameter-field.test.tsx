import { afterEach, describe, expect, test } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { type Component, flushSync, mount } from "svelte";
import { createApp, h, nextTick } from "vue";
import { ParameterField } from "@/registry/bases/audio-ui/elements/parameter-field";
import ParameterFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/ParameterField.svelte";
import ParameterFieldVue from "@/registry/bases/audio-ui/elements/vue/ParameterField.vue";

// Run apart, as the other styled web elements (`test:primitives`): importing one defines it for the whole process.
await import("@/registry/bases/audio-ui/elements/web/parameter-field");

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

type Props = Pick<
  ComponentProps<typeof ParameterField>,
  | "defaultValue"
  | "disabled"
  | "hideLabel"
  | "label"
  | "max"
  | "min"
  | "precision"
  | "scrub"
  | "shortLabel"
  | "size"
  | "step"
> & { steppers?: boolean; unit?: string };

const kebab = (name: string) =>
  name.replace(CAPITAL, (letter) => `-${letter.toLowerCase()}`);

/** What only one framework draws: the scrub cursor, there in React while a number is scrubbed, and the hidden input a form reads, which a custom element is itself. */
const APART =
  '[data-slot="number-input-scrub-area-cursor"], [data-slot="number-input-hidden-input"]';

const TEXT_SLOT = /^parameter-field-(?:label|unit)$/;
const CAPITAL = /[A-Z]/g;

/** A field as nested lines: each element's slot, its state and its classes, in the order they are drawn. */
function drawn(field: Element) {
  const lines: string[] = [];
  const walk = (element: Element, depth: number) => {
    if (element.matches(APART)) {
      return;
    }
    if (element instanceof SVGElement) {
      lines.push(`${" ".repeat(depth)}svg`);
      return;
    }
    // React names the label's and the unit's text by no slot.
    const slot = (element.getAttribute("data-slot") ?? "").replace(
      TEXT_SLOT,
      ""
    );
    const said = [
      "aria-label",
      "data-align",
      "data-orientation",
      "data-part",
      "data-size",
      "role",
    ].flatMap((name) => {
      const value = element.getAttribute(name);
      return value === null ? [] : [`${name}=${value}`];
    });
    const text = element.children.length === 0 ? element.textContent : "";
    lines.push(
      `${" ".repeat(depth)}${slot} ${said.join(" ")} [${[...element.classList].sort().join(" ")}] ${text}`
    );
    for (const child of element.children) {
      walk(child, depth + 1);
    }
  };
  walk(field, 0);
  return lines;
}

const FIELD = "[data-part=parameter-field]";

async function inReact(props: Props) {
  const view = render(<ParameterField {...props} />);
  await act(settle);
  return view.container.querySelector(FIELD) as HTMLElement;
}

const others: Record<string, (props: Props) => Promise<HTMLElement>> = {
  Svelte: async (props) => {
    const target = document.body.appendChild(document.createElement("div"));
    mount(ParameterFieldSvelte as Component, { props, target });
    flushSync();
    await settle();
    return target.querySelector(FIELD) as HTMLElement;
  },
  Vue: async (props) => {
    const target = document.body.appendChild(document.createElement("div"));
    createApp({ render: () => h(ParameterFieldVue as never, props) }).mount(
      target
    );
    await nextTick();
    await settle();
    return target.querySelector(FIELD) as HTMLElement;
  },
  "a custom element": async (props) => {
    const field = document.createElement("audio-ui-parameter-field");
    for (const [name, value] of Object.entries(props)) {
      if (typeof value === "boolean" && name !== "scrub") {
        field.toggleAttribute(kebab(name), value);
      } else {
        field.setAttribute(kebab(name), String(value));
      }
    }
    document.body.appendChild(field);
    await settle();
    return field;
  },
};

const CASES: [string, Props][] = [
  ["a name and a unit", { defaultValue: 1000, label: "Cutoff", unit: "Hz" }],
  ["a name alone", { label: "Transpose", min: -12 }],
  [
    "steppers and decimals",
    {
      defaultValue: 120,
      label: "Tempo",
      precision: 2,
      steppers: true,
      unit: "BPM",
    },
  ],
  [
    "a dense field with a shorter name, scrubbed up and down",
    {
      label: "Clip start",
      scrub: "vertical",
      shortLabel: "Start",
      size: "sm",
      unit: "s",
    },
  ],
  [
    "no name shown, no scrub",
    { hideLabel: true, label: "Gain", scrub: false, unit: "dB" },
  ],
  [
    "a disabled field",
    { disabled: true, label: "Gain", steppers: true, unit: "dB" },
  ],
];

for (const [framework, draw] of Object.entries(others)) {
  describe(`the parameter field in ${framework}`, () => {
    test.each(CASES)("%s: drawn as React's, part by part", async (_, props) => {
      const react = await inReact(props);
      const other = await draw(props);
      expect(drawn(other)).toEqual(drawn(react));
      expect(other.querySelector("input")?.value).toBe(
        react.querySelector("input")?.value as string
      );
    });

    test("a press on the unit goes to the number, one on a stepper steps it", async () => {
      const field = await draw({
        defaultValue: 5,
        label: "Gain",
        steppers: true,
        unit: "dB",
      });
      const input = field.querySelector("input") as HTMLInputElement;
      field
        .querySelector<HTMLElement>("[data-slot=parameter-field-unit]")
        ?.click();
      expect(document.activeElement).toBe(input);
      input.blur();
      field.querySelector<HTMLElement>("[aria-label='Increase Gain']")?.click();
      await settle();
      expect(input.value).toBe("6");
      expect(document.activeElement).not.toBe(input);
    });
  });
}
