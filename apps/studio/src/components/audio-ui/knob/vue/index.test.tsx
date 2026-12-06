import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createApp, h } from "vue";
import { Knob as ReactKnob } from "../react";
import { Knob as VueKnob } from ".";

afterEach(cleanup);

/** Each `data-slot` of what was drawn, with its classes. */
function anatomyOf(root: ParentNode) {
  const found = new Map<string, string>();
  for (const element of root.querySelectorAll("[data-slot]")) {
    found.set(
      element.getAttribute("data-slot") ?? "",
      [...element.classList].sort().join(" ")
    );
  }
  return found;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("the knob in Vue and in React, the same", () => {
  it("draws the same parts wearing the same classes", async () => {
    const react = render(
      <ReactKnob
        aria-label="Cutoff"
        defaultValue={40}
        size="lg"
        valueLabel="always"
      />
    );
    const expected = anatomyOf(react.container);
    cleanup();
    const host = document.createElement("div");
    document.body.append(host);
    const app = createApp({
      render: () =>
        h(VueKnob, {
          "aria-label": "Cutoff",
          defaultValue: 40,
          size: "lg",
          valueLabel: "always",
        }),
    });
    app.mount(host);
    await wait(50);
    const drawn = anatomyOf(host);
    app.unmount();
    host.remove();
    expect([...drawn.keys()].sort()).toStrictEqual([...expected.keys()].sort());
    for (const [slot, classes] of expected) {
      expect(drawn.get(slot)).toBe(classes);
    }
  });

  it("draws the same marks: a tick each, a label where one is given", async () => {
    const marks = [0, { label: "50", value: 50 }, 100];
    const react = render(
      <ReactKnob aria-label="Cutoff" defaultValue={40} marks={marks} />
    );
    const expected = anatomyOf(react.container);
    const scale = react.container
      .querySelector('[data-slot="knob"]')
      ?.getAttribute("data-marks");
    cleanup();
    const host = document.createElement("div");
    document.body.append(host);
    const app = createApp({
      render: () =>
        h(VueKnob, { "aria-label": "Cutoff", defaultValue: 40, marks }),
    });
    app.mount(host);
    await wait(50);
    const drawn = anatomyOf(host);
    const counts = [
      host.querySelectorAll('[data-slot="knob-mark-tick"]').length,
      host.querySelectorAll('[data-slot="knob-mark-label"]').length,
    ];
    const vueScale = host
      .querySelector('[data-slot="knob"]')
      ?.getAttribute("data-marks");
    app.unmount();
    host.remove();
    expect(counts).toStrictEqual([3, 1]);
    expect(vueScale).toBe(scale ?? "");
    expect(scale).toBe("labels");
    expect([...drawn.keys()].sort()).toStrictEqual([...expected.keys()].sort());
    for (const [slot, classes] of expected) {
      expect(drawn.get(slot)).toBe(classes);
    }
  });
});
