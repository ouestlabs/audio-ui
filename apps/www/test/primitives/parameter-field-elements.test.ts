import { describe, expect, test } from "bun:test";
import { flushSync, mount, unmount } from "svelte";
import { createApp, h, nextTick } from "vue";
import ParameterFieldSvelte from "@/registry/bases/audio-ui/elements/svelte/ParameterField.svelte";
import ParameterFieldVue from "@/registry/bases/audio-ui/elements/vue/ParameterField.vue";
import type { ParameterFieldElement } from "@/registry/bases/audio-ui/elements/web/parameter-field";
import { createParameter } from "@/registry/lib/models/parameter";
import { bindParameter } from "@/registry/lib/models/web";
import "@/registry/bases/audio-ui/elements/web/parameter-field";

/** A frequency typed with or without its unit, in hertz or kilohertz. */
const HERTZ = /^\s*([\d.]+)\s*(k)?\s*(?:hz)?\s*$/i;
const NOT_A_DIGIT = /\D/g;

/** A cutoff read in its unit: `2k` and `2 kHz` are 2000. */
const parseHz = (text: string) => {
  const match = HERTZ.exec(text);
  return match ? Number(match[1]) * (match[2] ? 1000 : 1) : undefined;
};

type Heard = [value: number, reason: string][];

interface Rendered {
  container: HTMLElement;
  settle: () => Promise<void>;
  unmount: () => void;
}

const renders: Record<
  string,
  (props: Record<string, unknown>, heard: Heard) => Promise<Rendered>
> = {
  Svelte: (props, heard) => {
    const container = document.body.appendChild(document.createElement("div"));
    const app = mount(ParameterFieldSvelte, {
      props: {
        ...props,
        onValueChange: (value: number, details: { reason: string }) =>
          heard.push([value, details.reason]),
      } as never,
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
  Vue: async (props, heard) => {
    const container = document.body.appendChild(document.createElement("div"));
    const app = createApp({
      render: () =>
        h(ParameterFieldVue as never, {
          ...props,
          onValueChange: (value: number, details: { reason: string }) =>
            heard.push([value, details.reason]),
        }),
    });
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

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 20));

/** The custom element with its props: the text and the numbers as attributes, the rest as properties. */
renders["a custom element"] = async (props, heard) => {
  const container = document.body.appendChild(document.createElement("div"));
  const { defaultValue, label, max, min, unit, ...properties } = props;
  const field = document.createElement(
    "audio-ui-parameter-field"
  ) as ParameterFieldElement;
  for (const [name, value] of Object.entries({
    "default-value": defaultValue,
    label,
    max,
    min,
    unit,
  })) {
    field.setAttribute(name, String(value));
  }
  Object.assign(field, properties);
  field.addEventListener("input", (event) => {
    const { reason, value } = (event as unknown as CustomEvent).detail;
    heard.push([value, reason]);
  });
  container.appendChild(field);
  await wait();
  return { container, settle: wait, unmount: () => container.remove() };
};

const CUTOFF = {
  defaultValue: 1000,
  label: "Cutoff",
  max: 20_000,
  min: 20,
  parse: parseHz,
  unit: "Hz",
};

for (const [framework, render] of Object.entries(renders)) {
  describe(`the parameter field in ${framework}`, () => {
    test("takes a value typed in its unit, and refuses text that is no value", async () => {
      const heard: Heard = [];
      const field = await render(CUTOFF, heard);
      const input = field.container.querySelector(
        "input:not([type=hidden])"
      ) as HTMLInputElement;
      expect(
        field.container.querySelector("[data-part=parameter-field]")
      ).not.toBeNull();
      input.focus();
      input.value = "nope";
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        })
      );
      await field.settle();
      expect(input.getAttribute("aria-invalid")).toBe("true");
      expect(input.title).toContain("20");
      input.value = "2k";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        })
      );
      await field.settle();
      expect(input.hasAttribute("aria-invalid")).toBe(false);
      expect(input.value.replace(NOT_A_DIGIT, "")).toBe("2000");
      field.unmount();
    });

    test("a double click on its name returns it to its default, as a reset", async () => {
      const heard: Heard = [];
      const field = await render({ ...CUTOFF, value: 440 }, heard);
      const name = field.container.querySelector(
        "[data-part=parameter-field-label]"
      ) as HTMLElement;
      name.dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true, cancelable: true })
      );
      await field.settle();
      expect(heard).toEqual([[1000, "reset"]]);
      field.unmount();
    });
  });
}

describe("the custom element, on a page", () => {
  const tempoField = async (attributes: string) => {
    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML = `<audio-ui-parameter-field label="Tempo" min="20" max="300" ${attributes}></audio-ui-parameter-field>`;
    await wait();
    const field = container.querySelector(
      "audio-ui-parameter-field"
    ) as ParameterFieldElement;
    const input = field.querySelector("input") as HTMLInputElement;
    return { container, field, input };
  };

  test("reports a step as input and change, takes a refusal, and draws again what changes", async () => {
    const { container, field, input } = await tempoField(
      'value="120" default-value="100" unit="BPM"'
    );
    const heard: [string, number][] = [];
    for (const type of ["input", "change"]) {
      field.addEventListener(type, (event) =>
        heard.push([type, (event as unknown as CustomEvent).detail.value])
      );
    }
    field
      .querySelector("[data-part=parameter-field-unit]")
      ?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await wait();
    expect(heard).toEqual([
      ["input", 100],
      ["change", 100],
    ]);
    heard.length = 0;
    const press = (name: string) => {
      for (const type of ["keydown", "keyup"]) {
        input.dispatchEvent(
          new KeyboardEvent(type, {
            bubbles: true,
            cancelable: true,
            key: name,
          })
        );
      }
    };
    press("ArrowUp");
    await wait();
    expect(heard).toEqual([
      ["input", 101],
      ["change", 101],
    ]);
    expect(input.dataset.slot).toBe("input-group-control");
    field.addEventListener("input", (event) => event.preventDefault());
    press("ArrowUp");
    await wait();
    expect(field.value).toBe(101);
    field.setAttribute("unit", "beats");
    field.setAttribute("size", "sm");
    await wait();
    expect(field.querySelectorAll("[data-slot=input-group-addon]").length).toBe(
      2
    );
    expect(field.textContent).toContain("beats");
    expect(field.classList).toContain("cn-parameter-field-size-sm");
    expect(field.querySelector("input")).toBe(input);
    container.remove();
  });

  test("a parameter bound to it shows on it, and takes what is typed in its unit", async () => {
    const { container, field, input } = await tempoField('unit="BPM"');
    const tempo = createParameter({
      default: 120,
      id: "tempo",
      kind: "number",
      label: "Tempo",
      max: 300,
      min: 20,
      step: 0.01,
      unit: "BPM",
    } as never);
    const stop = bindParameter(field, tempo, "field");
    await wait();
    expect(input.value).toBe("120.00");
    input.focus();
    input.value = "128 BPM";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "Enter",
      })
    );
    await wait();
    expect(tempo.get()).toBe(128);
    field
      .querySelector("[data-part=parameter-field-unit]")
      ?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await wait();
    expect(tempo.get()).toBe(120);
    expect(input.value).toBe("120.00");
    stop();
    container.remove();
  });
});
