import { afterEach, describe, expect, it } from "bun:test";
import "@/components/audio-ui/fader/web";
import "@/components/audio-ui/knob/web";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
import type { NumberParameter } from "@/lib/engine/device";
import { createModelAgent } from "@/models/agent";
import type { ModelChange } from "@/models/model";
import { createParameter, type Parameter } from "@/models/parameter";
import { bindParameter } from "@/models/web";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

let page: HTMLElement | undefined;
afterEach(() => {
  page?.remove();
});

/** A filter's cutoff, on a log scale in Hz: a parameter in the three elements. */
const CUTOFF: NumberParameter = {
  default: 1000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
};

/** The cutoff as custom elements on `into`: audio/ui's knob and fader, and ui-sdk's number input, each bound to it. */
function mountParameterElements(into: Element, parameter: Parameter) {
  const knob = document.createElement("audio-ui-knob");
  knob.setAttribute("aria-label", parameter.label);
  knob.setAttribute("editable", "");
  knob.setAttribute("value-label", "always");
  const fader = document.createElement("audio-ui-fader");
  fader.setAttribute("aria-label", parameter.label);
  fader.setAttribute("editable", "");
  const field = parameterField(parameter.label, { unit: CUTOFF.unit });
  into.append(knob, fader, field);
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
      knob.remove();
      fader.remove();
      field.remove();
    },
  };
}

/** The three elements on a page, bound to `cutoff`. */
async function mount(cutoff: Parameter) {
  page = document.createElement("div");
  document.body.append(page);
  const { elements, remove } = mountParameterElements(page, cutoff);
  await settle();
  return {
    element: (name: keyof typeof elements) => elements[name],
    shown: () => [
      elements.knob.querySelector("input")?.value,
      elements.fader.querySelector("audio-ui-fader-value")?.textContent,
      elements.field.querySelector("input")?.value,
    ],
    unbind: remove,
  };
}

const toTwoKilohertz = {
  steps: [{ action: "set", args: ["2 kHz"], ref: "Cutoff" }],
};

describe("Parameter in custom elements", () => {
  it("shows the parameter in a knob, a fader and a ui-sdk number input", async () => {
    const { shown } = await mount(createParameter(CUTOFF, { locale: "en" }));
    expect(shown()).toStrictEqual(["1000", "1 kHz", "1000"]);
  });

  it("the agent sets Cutoff to 2 kHz, and every element follows", async () => {
    const cutoff = createParameter(CUTOFF, { locale: "en" });
    const agent = createModelAgent();
    agent.register(cutoff);
    const { shown } = await mount(cutoff);
    expect((await agent.act(toTwoKilohertz)).ok).toBe(true);
    await settle();
    expect(shown()).toStrictEqual(["2000", "2 kHz", "2000"]);
  });

  it("a key pressed and let go on the knob changes the parameter, as the keyboard, in one commit", async () => {
    const cutoff = createParameter(CUTOFF, { locale: "en" });
    const commits: ModelChange[] = [];
    cutoff.subscribe(
      (change) => change.type === "commit" && commits.push(change)
    );
    const { element, shown } = await mount(cutoff);
    const input = element("knob").querySelector("input");
    input?.focus();
    // A person's key is trusted: a script's event is "programmatic" to ui-sdk.
    for (const type of ["keydown", "keyup"]) {
      const key = new KeyboardEvent(type, { bubbles: true, key: "ArrowUp" });
      Object.defineProperty(key, "isTrusted", { value: true });
      input?.dispatchEvent(key);
    }
    await settle();
    expect(cutoff.get()).toBeGreaterThan(1000);
    expect(commits.map((change) => change.source)).toStrictEqual(["keyboard"]);
    expect(shown()[2]).toBe(String(cutoff.get()));
  });

  it("a number typed in the field and committed with Enter changes the parameter, in one commit", async () => {
    const cutoff = createParameter(CUTOFF, { locale: "en" });
    const commits: ModelChange[] = [];
    cutoff.subscribe(
      (change) => change.type === "commit" && commits.push(change)
    );
    const { element, shown } = await mount(cutoff);
    const input = element("field").querySelector("input");
    input?.focus();
    if (input) {
      input.value = "2500";
    }
    input?.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await settle();
    // Typed, it is the field's own: the parameter takes it once it is committed.
    expect(cutoff.get()).toBe(1000);
    input?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "Enter" })
    );
    await settle();
    expect(cutoff.get()).toBe(2500);
    expect(commits).toHaveLength(1);
    expect(shown()).toStrictEqual(["2500", "2.5 kHz", "2500"]);
  });

  it("the guard's refusal keeps every element at the value", async () => {
    const cutoff = createParameter(CUTOFF, { locale: "en" });
    cutoff.guard((_, details) => details.cancel());
    const { element, shown } = await mount(cutoff);
    const input = element("knob").querySelector("input");
    input?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "ArrowUp" })
    );
    await settle();
    expect(cutoff.get()).toBe(1000);
    expect(shown()).toStrictEqual(["1000", "1 kHz", "1000"]);
  });

  it("the agent sets it with the elements gone, and new ones show it", async () => {
    const cutoff = createParameter(CUTOFF, { locale: "en" });
    const agent = createModelAgent();
    agent.register(cutoff);
    const first = await mount(cutoff);
    first.unbind();
    expect((await agent.act(toTwoKilohertz)).ok).toBe(true);
    const second = await mount(cutoff);
    expect(second.shown()).toStrictEqual(["2000", "2 kHz", "2000"]);
  });
});

describe("A choice in a custom element", () => {
  const CHORUS = {
    default: "I",
    id: "chorus",
    kind: "choice" as const,
    label: "Chorus",
    options: [
      { label: "Off", value: "Off" },
      { label: "I", value: "I" },
      { label: "II", value: "II" },
    ],
  };
  const ticks = (knob: Element) =>
    knob.querySelectorAll('[data-slot="knob-mark-tick"]').length;

  it("a knob bound by its travel has a tick at each option, bound before it is on the page or after", async () => {
    page = document.createElement("div");
    document.body.append(page);
    const before = document.createElement("audio-ui-knob");
    bindParameter(before, createParameter(CHORUS), "travel");
    page.append(before);
    const after = document.createElement("audio-ui-knob");
    page.append(after);
    await settle();
    bindParameter(after, createParameter(CHORUS), "travel");
    await settle();
    for (const knob of [before, after]) {
      expect(knob.getAttribute("marks")).toBe("[0,0.5,1]");
      expect(knob.getAttribute("data-marks")).toBe("ticks");
      expect(ticks(knob)).toBe(3);
      expect(knob.querySelector('[data-slot="knob-control"]')).not.toBeNull();
    }
  });
});
