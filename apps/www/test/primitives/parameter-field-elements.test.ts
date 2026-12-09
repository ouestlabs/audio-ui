import { describe, expect, test } from "bun:test";
import { flushSync, mount, unmount } from "svelte";
import { createApp, h, nextTick } from "vue";
import ParameterFieldSvelte from "@/registry/bases/shared/audio-ui/elements/svelte/ParameterField.svelte";
import ParameterFieldVue from "@/registry/bases/shared/audio-ui/elements/vue/ParameterField.vue";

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
        field.container.querySelector("[data-slot=parameter-field]")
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
        "[data-slot=parameter-field-label]"
      ) as HTMLElement;
      name.dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true, cancelable: true })
      );
      await field.settle();
      expect(heard.at(-1)).toEqual([1000, "reset"]);
      field.unmount();
    });
  });
}
