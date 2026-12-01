import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createApp, h } from "vue";
import { Fader as ReactFader } from "./react";
import { Fader as VueFader } from "./vue";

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

describe("the fader in Vue and in React, the same", () => {
  it("draws the same parts wearing the same classes", async () => {
    const react = render(
      <ReactFader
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
        h(VueFader, {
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
});
