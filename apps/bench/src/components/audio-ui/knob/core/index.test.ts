import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { knob } from ".";

const markup =
  '<root aria-label="Cutoff"><control><thumb><input aria-label="Cutoff"/></thumb></control><value/></root>';

describe("the knob primitive", () => {
  it("takes the arrows, Home and End on its native input, as a slider does", async () => {
    const view = mount(knob, { defaultValue: 50, max: 100, min: 0 }, markup);
    try {
      await view.keys("Tab", "ArrowUp");
      expect(view.state.value).toBe(51);
      await view.keys("End");
      expect(view.state.value).toBe(100);
      await view.keys("Home");
      expect(view.state.value).toBe(0);
      expect(view.changes.at(-1)).toMatchObject({
        key: "value",
        source: "keyboard",
      });
    } finally {
      view.unmount();
    }
  });

  // The reading direction is checked in a real browser: happy-dom takes no direction from `dir`, which fails ui-sdk's own slider too.
  it("renders on the server", () => {
    checkServer(knob, { defaultValue: 50 }, markup);
  });
});
