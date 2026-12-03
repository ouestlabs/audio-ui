import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createApp, h } from "vue";
import { Meter as ReactMeter } from "../react";
import { Meter as VueMeter } from ".";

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

describe("the meter in Vue and in React, the same", () => {
  it("draws the same parts wearing the same classes", async () => {
    const react = render(
      <ReactMeter aria-label="Master" marks={[-60, -20, 0]} max={0} min={-60} />
    );
    const expected = anatomyOf(react.container);
    cleanup();
    const host = document.createElement("div");
    document.body.append(host);
    const app = createApp({
      render: () =>
        h(VueMeter, {
          "aria-label": "Master",
          marks: [-60, -20, 0],
          max: 0,
          min: -60,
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
