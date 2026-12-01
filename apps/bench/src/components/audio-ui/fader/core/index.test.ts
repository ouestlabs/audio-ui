import { describe, expect, it } from "bun:test";
import { checkPattern, checkServer, mount } from "@ui-sdk/core/testing";
import { fader } from ".";

const markup =
  '<root aria-label="Level"><control><track><indicator/></track><thumb><input aria-label="Level"/></thumb></control><value/></root>';

describe("the fader primitive", () => {
  it("takes the arrows, Home, End and Page keys on its native input", async () => {
    const view = mount(fader, { defaultValue: 50, max: 100, min: 0 }, markup);
    try {
      await view.keys("Tab", "ArrowUp");
      expect(view.state.value).toBe(51);
      await view.keys("End");
      expect(view.state.value).toBe(100);
      await view.keys("Home");
      expect(view.state.value).toBe(0);
      await view.keys("PageUp");
      expect(view.state.value).toBe(10);
      // The primitive's own key handler reports "keyboard"; the input's native step would report "input-change".
      expect(view.changes.at(-1)).toMatchObject({
        key: "value",
        reason: "keyboard",
        source: "keyboard",
      });
    } finally {
      view.unmount();
    }
  });

  it("is a slider: its role, name, value and keys", async () => {
    const view = mount(fader, { defaultValue: 50, max: 100, min: 0 }, markup);
    try {
      await checkPattern(view.root, "slider");
    } finally {
      view.unmount();
    }
  });

  it("keeps the value when the app refuses a change", async () => {
    const view = mount(
      fader,
      {
        defaultValue: 50,
        max: 100,
        min: 0,
        onValueChange: (_value: number, details: { cancel: () => void }) =>
          details.cancel(),
      },
      markup
    );
    try {
      await view.keys("Tab", "ArrowUp");
      expect(view.state.value).toBe(50);
    } finally {
      view.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(fader, { defaultValue: 50 }, markup);
  });
});
