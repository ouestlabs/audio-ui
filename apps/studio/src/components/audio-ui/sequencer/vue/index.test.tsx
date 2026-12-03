import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createApp, h } from "vue";
import { Sequencer as ReactSequencer } from "../react";
import { Sequencer as VueSequencer } from ".";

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

describe("the sequencer in Vue and in React, the same", () => {
  it("draws the same parts wearing the same classes", async () => {
    const react = render(
      <ReactSequencer
        aria-label="Drums"
        rowLabels={["Kick", "Snare"]}
        showVelocity
      />
    );
    const expected = anatomyOf(react.container);
    cleanup();
    const host = document.createElement("div");
    document.body.append(host);
    const app = createApp({
      render: () =>
        h(VueSequencer, {
          "aria-label": "Drums",
          rowLabels: ["Kick", "Snare"],
          showVelocity: true,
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
