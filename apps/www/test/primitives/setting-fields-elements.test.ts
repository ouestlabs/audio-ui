import { describe, expect, test } from "bun:test";
import {
  flushSync,
  mount,
  type Component as SvelteComponent,
  unmount,
} from "svelte";
import { type Component, createApp, h, nextTick } from "vue";
import ActionFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/ActionField.svelte";
import ChoiceFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/ChoiceField.svelte";
import ColorFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/ColorField.svelte";
import RangeFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/RangeField.svelte";
import SelectFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/SelectField.svelte";
import SliderFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/SliderField.svelte";
import SwitchFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/SwitchField.svelte";
import TextFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/TextField.svelte";
import ActionFieldVue from "@/registry/bases/audio-ui/elements/vue/ActionField.vue";
import ChoiceFieldVue from "@/registry/bases/audio-ui/elements/vue/ChoiceField.vue";
import ColorFieldVue from "@/registry/bases/audio-ui/elements/vue/ColorField.vue";
import RangeFieldVue from "@/registry/bases/audio-ui/elements/vue/RangeField.vue";
import SelectFieldVue from "@/registry/bases/audio-ui/elements/vue/SelectField.vue";
import SliderFieldVue from "@/registry/bases/audio-ui/elements/vue/SliderField.vue";
import SwitchFieldVue from "@/registry/bases/audio-ui/elements/vue/SwitchField.vue";
import TextFieldVue from "@/registry/bases/audio-ui/elements/vue/TextField.vue";

type Field =
  | "action"
  | "choice"
  | "color"
  | "range"
  | "select"
  | "slider"
  | "switch"
  | "text";

interface Rendered {
  container: HTMLElement;
  settle: () => Promise<void>;
  unmount: () => void;
}

type Render = (
  field: Field,
  props: Record<string, unknown>
) => Promise<Rendered>;

const SVELTE: Record<Field, SvelteComponent<never>> = {
  action: ActionFieldSvelte as never,
  choice: ChoiceFieldSvelte as never,
  color: ColorFieldSvelte as never,
  range: RangeFieldSvelte as never,
  select: SelectFieldSvelte as never,
  slider: SliderFieldSvelte as never,
  switch: SwitchFieldSvelte as never,
  text: TextFieldSvelte as never,
};

const VUE: Record<Field, Component> = {
  action: ActionFieldVue as never,
  choice: ChoiceFieldVue as never,
  color: ColorFieldVue as never,
  range: RangeFieldVue as never,
  select: SelectFieldVue as never,
  slider: SliderFieldVue as never,
  switch: SwitchFieldVue as never,
  text: TextFieldVue as never,
};

// The same props in both: a Vue listener is the `on` prop of its event, as a Svelte callback is.
const renders: Record<string, Render> = {
  Svelte: (field, props) => {
    const container = document.body.appendChild(document.createElement("div"));
    const app = mount(SVELTE[field], {
      props: props as never,
      target: container,
    });
    flushSync();
    return Promise.resolve({
      container,
      settle: () => {
        flushSync();
        return Promise.resolve();
      },
      unmount: () => {
        unmount(app);
        container.remove();
      },
    });
  },
  Vue: async (field, props) => {
    const container = document.body.appendChild(document.createElement("div"));
    const app = createApp({ render: () => h(VUE[field], props) });
    app.mount(container);
    await nextTick();
    return {
      container,
      settle: () => nextTick(),
      unmount: () => {
        app.unmount();
        container.remove();
      },
    };
  },
};

/** A pan, centred or so far to the left or the right. */
const pan = (value: number) =>
  value === 0 ? "C" : `${Math.abs(value)}${value < 0 ? "L" : "R"}`;

const key = (target: Element, name: string) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: name })
  );

const SLOPES = [
  { label: "12", value: "12" },
  { label: "24", value: "24" },
];

const TYPES = [
  { label: "lowpass", value: "lowpass" },
  { label: "highpass", value: "highpass" },
];

for (const [framework, render] of Object.entries(renders)) {
  describe(`the setting fields in ${framework}`, () => {
    test("a slider field names its slider, says its value as format writes it, and fills a pan from its centre", async () => {
      const heard: number[] = [];
      const field = await render("slider", {
        defaultValue: -20,
        format: pan,
        label: "Pan",
        max: 50,
        min: -50,
        onValueChange: (value: number) => heard.push(value),
        origin: 0,
      });
      const input = field.container.querySelector(
        "[data-slot=slider-thumb-input]"
      ) as HTMLInputElement;
      expect(input.getAttribute("aria-label")).toBe("Pan");
      expect(input.getAttribute("aria-valuetext")).toBe("20L");
      const track = field.container.querySelector(
        "[data-slot=slider-track]"
      ) as HTMLElement;
      expect(track.style.getPropertyValue("--slider-field-from")).toBe("30%");
      expect(track.style.getPropertyValue("--slider-field-size")).toBe("20%");
      expect(
        (
          field.container.querySelector(
            "[data-slot=slider-field-origin]"
          ) as HTMLElement
        ).style.insetInlineStart
      ).toBe("50%");
      input.focus();
      key(input, "ArrowRight");
      await field.settle();
      expect(heard.at(-1)).toBe(-19);
      expect(track.style.getPropertyValue("--slider-field-size")).toBe("19%");
      field.unmount();
    });

    test("a choice field is a radio group named by its name, a press choosing a value", async () => {
      const heard: string[] = [];
      const field = await render("choice", {
        defaultValue: "12",
        label: "Slope",
        onValueChange: (value: string) => heard.push(value),
        options: SLOPES,
      });
      const group = field.container.querySelector(
        "[role=radiogroup]"
      ) as HTMLElement;
      expect(group.getAttribute("aria-label")).toBe("Slope");
      const [twelve, twentyFour] = field.container.querySelectorAll(
        "[role=radio]"
      ) as unknown as HTMLElement[];
      expect(twelve?.getAttribute("aria-checked")).toBe("true");
      twentyFour?.click();
      await field.settle();
      expect(heard).toEqual(["24"]);
      expect(twentyFour?.getAttribute("aria-checked")).toBe("true");
      field.unmount();
    });

    test("a switch field is named by its label, a press on its name toggling it", async () => {
      const heard: boolean[] = [];
      const field = await render("switch", {
        label: "Bypass",
        onCheckedChange: (checked: boolean) => heard.push(checked),
      });
      const toggle = field.container.querySelector(
        "[role=switch]"
      ) as HTMLElement;
      const label = field.container.querySelector(
        "[data-slot=switch-field]"
      ) as HTMLLabelElement;
      // The field is the switch's label: it holds the switch, which it names.
      expect(toggle.closest("label")).toBe(label);
      expect(toggle.getAttribute("aria-checked")).toBe("false");
      (
        field.container.querySelector(
          "[data-slot=switch-field-label]"
        ) as HTMLElement
      ).click();
      await field.settle();
      expect(toggle.getAttribute("aria-checked")).toBe("true");
      expect(heard).toEqual([true]);
      field.unmount();
    });

    test("a select field is a combobox named by its name, which writes the value it has", async () => {
      const field = await render("select", {
        defaultValue: "highpass",
        label: "Type",
        options: TYPES,
      });
      const trigger = field.container.querySelector(
        "[role=combobox]"
      ) as HTMLElement;
      expect(trigger.getAttribute("aria-label")).toBe("Type");
      expect(
        field.container.querySelector("[data-slot=select-value]")?.textContent
      ).toBe("highpass");
      expect(
        field.container.querySelector("[data-slot=select-field-icon] svg")
      ).not.toBeNull();
      field.unmount();
    });
    test("a range field names its two thumbs after its name, an arrow moving one", async () => {
      const heard: number[][] = [];
      const field = await render("range", {
        defaultValue: [200, 4000],
        label: "Band",
        max: 20_000,
        min: 20,
        onValueChange: (value: number[]) => heard.push(value),
      });
      const [start, end] = field.container.querySelectorAll(
        "[data-slot=slider-thumb-input]"
      ) as unknown as HTMLInputElement[];
      expect(start?.getAttribute("aria-label")).toBe("Band start");
      expect(end?.getAttribute("aria-label")).toBe("Band end");
      end?.focus();
      key(end as HTMLInputElement, "ArrowLeft");
      await field.settle();
      expect(heard.at(-1)).toEqual([200, 3999]);
      field.unmount();
    });

    test("a text field is a text box its name labels, one line or several", async () => {
      const line = await render("text", {
        defaultValue: "Bass",
        label: "Name",
      });
      const input = line.container.querySelector("input") as HTMLInputElement;
      const label = line.container.querySelector("label") as HTMLLabelElement;
      expect(label.htmlFor).toBe(input.id);
      expect(input.value).toBe("Bass");
      line.unmount();
      const notes = await render("text", { label: "Notes", multiline: true });
      expect(notes.container.querySelector("textarea")).not.toBeNull();
      notes.unmount();
    });

    test("a color field writes its text in the format its picker's Format row chooses", async () => {
      const field = await render("color", {
        defaultValue: "#ff0000",
        label: "Clip",
      });
      const text = field.container.querySelector(
        "[data-slot=color-picker-input]"
      ) as HTMLInputElement;
      expect(text.getAttribute("aria-label")).toBe("Clip");
      expect(text.value).toBe("#ff0000");
      const trigger = field.container.querySelector(
        "[data-slot=popover-trigger]"
      ) as HTMLElement;
      expect(trigger.getAttribute("aria-label")).toBe("Clip, picker");
      trigger.click();
      await field.settle();
      const oklch = [...document.querySelectorAll("[role=radio]")].find(
        (radio) => radio.textContent?.trim() === "OKLCH"
      ) as HTMLElement;
      oklch.click();
      await field.settle();
      await field.settle();
      expect(text.value).toStartWith("oklch(");
      field.unmount();
    });

    test("an action field runs its action, the whole field's or one of its row's", async () => {
      const heard: (string | undefined)[] = [];
      const whole = await render("action", {
        label: "Bounce",
        onAction: () => heard.push("bounce"),
      });
      (whole.container.querySelector("button") as HTMLButtonElement).click();
      whole.unmount();
      const row = await render("action", {
        actions: [
          { label: "Load", value: "load" },
          { label: "Clear", value: "clear" },
        ],
        label: "Sample",
        onAction: (value?: string) => heard.push(value),
      });
      const group = row.container.querySelector("[role=group]") as HTMLElement;
      expect(group.getAttribute("aria-label")).toBe("Sample");
      (group.querySelectorAll("button")[1] as HTMLButtonElement).click();
      await row.settle();
      expect(heard).toEqual(["bounce", "clear"]);
      row.unmount();
    });
  });
}
