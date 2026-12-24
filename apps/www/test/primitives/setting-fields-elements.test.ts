import { describe, expect, test } from "bun:test";
import { lfo } from "@audio-ui/icons/glyphs";
import {
  flushSync,
  mount,
  type Component as SvelteComponent,
  unmount,
} from "svelte";
import { type Component, createApp, h, nextTick } from "vue";
import ActionFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/ActionField.svelte";
import AngleFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/AngleField.svelte";
import ChoiceFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/ChoiceField.svelte";
import ColorFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/ColorField.svelte";
import MonitorFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/MonitorField.svelte";
import RangeFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/RangeField.svelte";
import SelectFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/SelectField.svelte";
import SettingsPanelSvelte from "@/registry/bases/audio-ui/elements/svelte/SettingsPanel.svelte";
import SliderFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/SliderField.svelte";
import SwitchFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/SwitchField.svelte";
import TextFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/TextField.svelte";
import VectorFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/VectorField.svelte";
import XYFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/XYField.svelte";
import ActionFieldVue from "@/registry/bases/audio-ui/elements/vue/ActionField.vue";
import AngleFieldVue from "@/registry/bases/audio-ui/elements/vue/AngleField.vue";
import ChoiceFieldVue from "@/registry/bases/audio-ui/elements/vue/ChoiceField.vue";
import ColorFieldVue from "@/registry/bases/audio-ui/elements/vue/ColorField.vue";
import MonitorFieldVue from "@/registry/bases/audio-ui/elements/vue/MonitorField.vue";
import RangeFieldVue from "@/registry/bases/audio-ui/elements/vue/RangeField.vue";
import SelectFieldVue from "@/registry/bases/audio-ui/elements/vue/SelectField.vue";
import SettingsPanelVue from "@/registry/bases/audio-ui/elements/vue/SettingsPanel.vue";
import SliderFieldVue from "@/registry/bases/audio-ui/elements/vue/SliderField.vue";
import SwitchFieldVue from "@/registry/bases/audio-ui/elements/vue/SwitchField.vue";
import TextFieldVue from "@/registry/bases/audio-ui/elements/vue/TextField.vue";
import VectorFieldVue from "@/registry/bases/audio-ui/elements/vue/VectorField.vue";
import XYFieldVue from "@/registry/bases/audio-ui/elements/vue/XYField.vue";
import { createSource } from "@/registry/primitives/primitive";
import { mockRect, onPageIn, pointer } from "./helpers";

/** Waits for the frame a drag reports its moves on. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

const BOX = {
  bottom: 100,
  height: 100,
  left: 0,
  right: 100,
  top: 0,
  width: 100,
};

type Field =
  | "action"
  | "angle"
  | "choice"
  | "color"
  | "monitor"
  | "range"
  | "select"
  | "slider"
  | "switch"
  | "text"
  | "vector"
  | "xy";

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
  angle: AngleFieldSvelte as never,
  choice: ChoiceFieldSvelte as never,
  color: ColorFieldSvelte as never,
  monitor: MonitorFieldSvelte as never,
  range: RangeFieldSvelte as never,
  select: SelectFieldSvelte as never,
  slider: SliderFieldSvelte as never,
  switch: SwitchFieldSvelte as never,
  text: TextFieldSvelte as never,
  vector: VectorFieldSvelte as never,
  xy: XYFieldSvelte as never,
};

const VUE: Record<Field, Component> = {
  action: ActionFieldVue as never,
  angle: AngleFieldVue as never,
  choice: ChoiceFieldVue as never,
  color: ColorFieldVue as never,
  monitor: MonitorFieldVue as never,
  range: RangeFieldVue as never,
  select: SelectFieldVue as never,
  slider: SliderFieldVue as never,
  switch: SwitchFieldVue as never,
  text: TextFieldVue as never,
  vector: VectorFieldVue as never,
  xy: XYFieldVue as never,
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

const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: name,
      ...init,
    })
  );

const SLOPES = [
  { label: "12", value: "12" },
  { label: "24", value: "24" },
];

const TYPES = [
  { label: "lowpass", value: "lowpass" },
  { label: "highpass", value: "highpass" },
];

/** What each field needs beyond its name, to be drawn. */
const LEAST: Record<Field, Record<string, unknown>> = {
  action: {},
  angle: {},
  choice: { options: SLOPES },
  color: {},
  monitor: { source: createSource(0) },
  range: {},
  select: { options: TYPES },
  slider: {},
  switch: {},
  text: {},
  vector: {},
  xy: {},
};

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

    test("a text field commits its text once it is left, or on Enter, once it changed", async () => {
      const committed: string[] = [];
      const field = await render("text", {
        defaultValue: "Bass",
        label: "Name",
        onValueCommit: (text: string) => committed.push(text),
      });
      const input = field.container.querySelector("input") as HTMLInputElement;
      input.dispatchEvent(new FocusEvent("focus"));
      input.dispatchEvent(new FocusEvent("blur"));
      expect(committed).toEqual([]);
      input.dispatchEvent(new FocusEvent("focus"));
      input.value = "Lead";
      key(input, "Enter");
      input.dispatchEvent(new FocusEvent("blur"));
      await field.settle();
      expect(committed).toEqual(["Lead"]);
      field.unmount();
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
    test("a vector field is a group, each axis named by its letter, the link keeping their proportions", async () => {
      const heard: number[][] = [];
      const field = await render("vector", {
        defaultValue: [100, 50],
        label: "Size",
        labels: ["W", "H"],
        linkable: true,
        onValueChange: (value: number[]) => heard.push(value),
        step: 10,
      });
      const group = field.container.querySelector(
        "[role=group]"
      ) as HTMLElement;
      expect(group.getAttribute("aria-label")).toBe("Size");
      const [width, height] = field.container.querySelectorAll(
        "[data-slot=number-input-control]"
      ) as unknown as HTMLInputElement[];
      expect(width?.getAttribute("aria-label")).toBe("Size W");
      expect(height?.value).toBe("50");
      width?.focus();
      key(width as HTMLInputElement, "ArrowUp");
      await field.settle();
      expect(heard.at(-1)).toEqual([110, 50]);
      (
        field.container.querySelector("[aria-label='Link Size']") as HTMLElement
      ).click();
      await field.settle();
      // Linked at 110 by 50: the height follows on its step of 10, from those proportions, so it does not drift.
      key(width as HTMLInputElement, "ArrowUp");
      await field.settle();
      expect(heard.at(-1)).toEqual([120, 50]);
      key(width as HTMLInputElement, "ArrowUp");
      await field.settle();
      expect(heard.at(-1)).toEqual([130, 60]);
      field.unmount();
    });

    test("an XY field names its thumb after its name, an arrow moving the point", async () => {
      const heard: { x: number; y: number }[] = [];
      const field = await render("xy", {
        defaultValue: { x: 0.5, y: 0.5 },
        label: "Pan",
        onValueChange: (value: { x: number; y: number }) => heard.push(value),
        stepX: 0.1,
        stepY: 0.1,
      });
      const thumb = field.container.querySelector(
        "[data-slot=xypad-thumb]"
      ) as HTMLElement;
      expect(thumb.getAttribute("aria-label")).toBe("Pan");
      thumb.focus();
      key(thumb, "ArrowRight");
      await field.settle();
      expect(heard.at(-1)?.x).toBeCloseTo(0.6);
      field.unmount();
    });

    test("an angle field writes its angle in degrees, a step under 0° going round to 359°", async () => {
      const heard: number[] = [];
      const field = await render("angle", {
        label: "Azimuth",
        onValueChange: (angle: number) => heard.push(angle),
      });
      const input = field.container.querySelector(
        "input[type=range]"
      ) as HTMLInputElement;
      const readout = field.container.querySelector(
        "[data-slot=knob-value]"
      ) as HTMLElement;
      expect(input.getAttribute("aria-label")).toBe("Azimuth");
      expect(readout.textContent).toBe("0°");
      key(input, "ArrowDown");
      await field.settle();
      expect(heard).toEqual([359]);
      expect(readout.textContent).toBe("359°");
      field.unmount();
    });

    test("Enter on a slider field opens its value for typing: Enter takes a number on the step, Escape leaves it", async () => {
      const heard: number[] = [];
      const commits: number[] = [];
      const field = await render("slider", {
        defaultValue: 20,
        label: "Gain",
        onValueChange: (value: number) => heard.push(value),
        onValueCommit: (value: number) => commits.push(value),
        step: 5,
      });
      const slider = field.container.querySelector(
        "[data-slot=slider-thumb-input]"
      ) as HTMLInputElement;
      const typing = () =>
        field.container.querySelector(
          "[data-slot=slider-field-input]"
        ) as HTMLInputElement | null;
      // Vue drops an event stamped in the millisecond its listener was bound: a press comes later.
      await new Promise((resolve) => setTimeout(resolve, 5));
      slider.focus();
      key(slider, "Enter");
      await field.settle();
      const input = typing() as HTMLInputElement;
      expect(input.getAttribute("aria-label")).toBe("Gain");
      expect(input.value).toBe("20");
      expect(document.activeElement).toBe(input);
      input.value = "loud";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      key(input, "Enter");
      await field.settle();
      expect(typing()?.getAttribute("aria-invalid")).toBe("true");
      key(typing() as HTMLInputElement, "Escape");
      await field.settle();
      expect(typing()).toBeNull();
      expect(document.activeElement).toBe(slider);
      expect(commits).toEqual([]);
      key(slider, "F2");
      await field.settle();
      const again = typing() as HTMLInputElement;
      again.value = "43";
      again.dispatchEvent(new Event("input", { bubbles: true }));
      key(again, "Enter");
      await field.settle();
      expect(heard.at(-1)).toBe(45);
      expect(commits).toEqual([45]);
      expect(typing()).toBeNull();
      expect(slider.value).toBe("45");
      field.unmount();
    });

    for (const [lang, opens] of [
      ["en", "1.125"],
      ["de", "1,125"],
    ] as const) {
      test(`a slider field opens and reads a decimal as a page in ${lang} writes it, 2,5 and 2.5 being the same`, () =>
        onPageIn(lang, async () => {
          const commits: number[] = [];
          const field = await render("slider", {
            defaultValue: 1.125,
            label: "Gain",
            max: 100,
            onValueCommit: (value: number) => commits.push(value),
            step: 0.125,
          });
          const slider = field.container.querySelector(
            "[data-slot=slider-thumb-input]"
          ) as HTMLInputElement;
          // Vue drops an event stamped in the millisecond its listener was bound: a press comes later.
          await new Promise((resolve) => setTimeout(resolve, 5));
          /** Opens the value, types over it when there is a text, and takes it. */
          const type = async (text?: string) => {
            key(slider, "Enter");
            await field.settle();
            const input = field.container.querySelector(
              "[data-slot=slider-field-input]"
            ) as HTMLInputElement;
            const shown = input.value;
            if (text !== undefined) {
              input.value = text;
              input.dispatchEvent(new Event("input", { bubbles: true }));
            }
            key(input, "Enter");
            await field.settle();
            return shown;
          };
          expect(await type()).toBe(opens);
          expect(slider.value).toBe("1.125");
          expect(commits).toEqual([]);
          await type("2,5");
          expect(slider.value).toBe("2.5");
          await type("7");
          await type("2.5");
          expect(commits).toEqual([2.5, 7, 2.5]);
          field.unmount();
        }));
    }

    test("a slider field types in the text format writes, which parse reads", async () => {
      const commits: number[] = [];
      const divisions = ["1/4", "1/8", "1/16"];
      const field = await render("slider", {
        defaultValue: 0,
        format: (at: number) => divisions[at] ?? "",
        label: "Rate",
        max: 2,
        onValueCommit: (value: number) => commits.push(value),
        parse: (text: string) => {
          const at = divisions.indexOf(text);
          return at < 0 ? undefined : at;
        },
      });
      const slider = field.container.querySelector(
        "[data-slot=slider-thumb-input]"
      ) as HTMLInputElement;
      // Vue drops an event stamped in the millisecond its listener was bound: a press comes later.
      await new Promise((resolve) => setTimeout(resolve, 5));
      key(slider, "Enter");
      await field.settle();
      const input = field.container.querySelector(
        "[data-slot=slider-field-input]"
      ) as HTMLInputElement;
      expect(input.value).toBe("1/4");
      input.value = "1/16";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      key(input, "Enter");
      await field.settle();
      expect(commits).toEqual([2]);
      field.unmount();
    });

    test("Shift moves an angle field ten of its steps", async () => {
      const heard: number[] = [];
      const field = await render("angle", {
        defaultValue: 15,
        label: "Azimuth",
        onValueChange: (angle: number) => heard.push(angle),
        step: 15,
      });
      const input = field.container.querySelector(
        "input[type=range]"
      ) as HTMLInputElement;
      key(input, "ArrowRight", { shiftKey: true });
      await field.settle();
      expect(heard.at(-1)).toBe(165);
      field.unmount();
    });

    test("Escape gives up a vector field's scrub: the axes back, nothing committed", async () => {
      const heard: number[][] = [];
      const commits: number[][] = [];
      const field = await render("vector", {
        defaultValue: [0.1, 0],
        label: "Offset",
        max: 1,
        min: 0.1,
        onValueChange: (value: number[]) => heard.push([...value]),
        onValueCommit: (value: number[]) => commits.push([...value]),
        step: 0.2,
      });
      const scrub = field.container.querySelector(
        "[data-slot=number-input-scrub-area]"
      ) as HTMLElement;
      pointer(scrub, "pointerdown", { clientX: 10, clientY: 5, pointerId: 1 });
      pointer(scrub, "pointermove", {
        clientX: 60,
        clientY: 5,
        movementX: 50,
        pointerId: 1,
      });
      await frame();
      await field.settle();
      expect(heard.at(-1)?.[0]).toBeGreaterThan(0.1);
      key(document.body, "Escape");
      await field.settle();
      expect(heard.at(-1)).toEqual([0.1, 0]);
      expect(
        (
          field.container.querySelector(
            "[data-slot=number-input-control]"
          ) as HTMLInputElement
        ).value
      ).toBe("0.1");
      pointer(scrub, "pointerup", { pointerId: 1 });
      await field.settle();
      expect(commits).toEqual([]);
      field.unmount();
    });

    test("Escape gives up an XY field's drag: the point back, nothing committed", async () => {
      const heard: { x: number; y: number }[] = [];
      const commits: { x: number; y: number }[] = [];
      const field = await render("xy", {
        defaultValue: { x: 0, y: 0 },
        label: "Pan",
        onValueChange: (value: { x: number; y: number }) => heard.push(value),
        onValueCommit: (value: { x: number; y: number }) => commits.push(value),
      });
      const control = field.container.querySelector(
        "[data-slot=xypad-control]"
      ) as HTMLElement;
      mockRect(control, BOX);
      pointer(control, "pointerdown", {
        clientX: 50,
        clientY: 50,
        pointerId: 1,
      });
      pointer(control, "pointermove", {
        clientX: 90,
        clientY: 10,
        pointerId: 1,
      });
      await frame();
      await field.settle();
      expect(heard.at(-1)?.x).toBeGreaterThan(0);
      key(document.body, "Escape");
      await field.settle();
      expect(heard.at(-1)).toEqual({ x: 0, y: 0 });
      pointer(control, "pointerup", { pointerId: 1 });
      await field.settle();
      expect(commits).toEqual([]);
      field.unmount();
    });

    test("a monitor field writes the latest reading of its source, without a render", async () => {
      const level = createSource(0.25);
      const field = await render("monitor", { label: "LFO", source: level });
      const value = field.container.querySelector(
        "[data-slot=monitor-field-value]"
      ) as HTMLElement;
      const drawn = () =>
        [...field.container.querySelectorAll("path")].map(
          (path) => path.getAttribute("d") ?? ""
        );
      const [area, line] = drawn();
      expect(value.textContent).toBe("0.25");
      level.set(0.5);
      await new Promise((done) => setTimeout(done, 120));
      expect(value.textContent).toBe("0.50");
      // The area and the line are two traces of the plot: both move.
      const [areaAfter, lineAfter] = drawn();
      expect(areaAfter).not.toBe(area);
      expect(lineAfter).not.toBe(line);
      expect(areaAfter?.endsWith("Z")).toBe(true);
      field.unmount();
    });

    for (const name of Object.keys(LEAST) as Field[]) {
      test(`the ${name} field draws its glyph before its name, and its hint's info button after it`, async () => {
        const field = await render(name, {
          ...LEAST[name],
          hint: "How fast it moves.",
          icon: lfo,
          label: "Rate",
        });
        const glyph = field.container.querySelector(
          "[data-slot=setting-field-icon] svg"
        );
        const button = field.container.querySelector(
          'button[aria-label="About Rate"]'
        );
        expect(glyph).not.toBeNull();
        expect(button?.querySelector("svg")).toBeTruthy();
        field.unmount();
      });
    }

    test("a press on a hint's info button shows its tip", async () => {
      const field = await render("slider", {
        hint: "How fast it moves.",
        label: "Rate",
      });
      const button = field.container.querySelector(
        'button[aria-label="About Rate"]'
      ) as HTMLButtonElement;
      button.click();
      await field.settle();
      expect(document.body.textContent).toContain("How fast it moves.");
      field.unmount();
    });
  });
}

/** A filter's settings, a folder among them. */
const FILTER = {
  cutoff: { defaultValue: 1000, max: 8000, min: 20, type: "slider" },
  mode: { options: TYPES, type: "choice" },
  rule: { type: "separator" },
  lfo: {
    label: "LFO",
    settings: {
      lfoRate: { defaultValue: 2, max: 10, min: 0, type: "slider" },
      bypass: { type: "switch" },
    },
    type: "folder",
  },
} as const;

type Reported = [key: string, value: unknown, values: Record<string, unknown>];

const panels: Record<
  string,
  (props: Record<string, unknown>) => Promise<Rendered>
> = {
  Svelte: (props) => {
    const container = document.body.appendChild(document.createElement("div"));
    const app = mount(SettingsPanelSvelte as never, {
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
  Vue: async (props) => {
    const container = document.body.appendChild(document.createElement("div"));
    const app = createApp({ render: () => h(SettingsPanelVue, props) });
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

for (const [framework, render] of Object.entries(panels)) {
  describe(`the settings panel in ${framework}`, () => {
    test("draws a field per entry, named from its key, a folder's fields under its name", async () => {
      const panel = await render({ settings: FILTER });
      const { container } = panel;
      expect(
        container.querySelector(
          '[data-slot=slider-thumb-input][aria-label="Cutoff"]'
        )
      ).not.toBeNull();
      expect(
        container.querySelector(
          '[data-slot=slider-thumb-input][aria-label="Lfo rate"]'
        )
      ).not.toBeNull();
      expect(container.querySelector('[role="radiogroup"]')).not.toBeNull();
      expect(container.querySelector('[role="switch"]')).not.toBeNull();
      expect(container.querySelector('[role="separator"]')).not.toBeNull();
      const folder = container.querySelector(
        "[data-slot=collapsible-trigger]"
      ) as HTMLButtonElement;
      expect(folder.textContent).toContain("LFO");
      expect(folder.getAttribute("aria-expanded")).toBe("true");
      folder.click();
      await panel.settle();
      expect(folder.getAttribute("aria-expanded")).toBe("false");
      panel.unmount();
    });

    test("says each change and commit by key, with every value, a folder's beside the others", async () => {
      const changes: Reported[] = [];
      const commits: Reported[] = [];
      const panel = await render({
        onValueChange: (...change: Reported) => changes.push(change),
        onValueCommit: (...commit: Reported) => commits.push(commit),
        settings: FILTER,
      });
      const rate = panel.container.querySelector(
        '[data-slot=slider-thumb-input][aria-label="Lfo rate"]'
      ) as HTMLInputElement;
      rate.focus();
      key(rate, "ArrowRight");
      await panel.settle();
      // A key's step is done once the key is up.
      rate.dispatchEvent(
        new KeyboardEvent("keyup", { bubbles: true, key: "ArrowRight" })
      );
      await panel.settle();
      expect(changes.at(-1)?.[0]).toBe("lfoRate");
      expect(changes.at(-1)?.[1]).toBe(3);
      expect(changes.at(-1)?.[2]).toMatchObject({
        bypass: false,
        cutoff: 1000,
        lfoRate: 3,
        mode: "lowpass",
      });
      expect(commits.at(-1)?.[0]).toBe("lfoRate");
      const bypass = panel.container.querySelector(
        '[role="switch"]'
      ) as HTMLElement;
      bypass.click();
      await panel.settle();
      expect(commits.at(-1)?.slice(0, 2)).toEqual(["bypass", true]);
      expect(bypass.getAttribute("aria-checked")).toBe("true");
      panel.unmount();
    });

    test("shows the values held outside over its own", async () => {
      const panel = await render({
        settings: FILTER,
        values: { cutoff: 4000 },
      });
      const cutoff = panel.container.querySelector(
        '[data-slot=slider-thumb-input][aria-label="Cutoff"]'
      ) as HTMLInputElement;
      expect(cutoff.value).toBe("4000");
      panel.unmount();
    });

    test("draws a change in its own field alone", async () => {
      const drawn = { a: 0, b: 0 };
      const counted = (name: "a" | "b") => ({
        format: (value: number) => {
          drawn[name] += 1;
          return String(value);
        },
        type: "slider",
      });
      const panel = await render({
        settings: { a: counted("a"), b: counted("b") },
      });
      const a = panel.container.querySelector(
        '[data-slot=slider-thumb-input][aria-label="A"]'
      ) as HTMLInputElement;
      const before = { ...drawn };
      key(a, "ArrowRight");
      await panel.settle();
      key(a, "ArrowRight");
      await panel.settle();
      expect(drawn.a).toBeGreaterThan(before.a);
      expect(drawn.b).toBe(before.b);
      panel.unmount();
    });
  });
}
