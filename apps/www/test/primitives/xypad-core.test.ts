import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { xypad } from "@/registry/primitives/xypad/core.ts";

const markup =
  '<root aria-label="Filter"><control><thumb aria-label="Filter"/></control><value/></root>';

describe("the XY pad primitive", () => {
  it("moves a step on an arrow, ten with Shift, and to the ends of x with Home and End", async () => {
    const view = mount(xypad, { defaultValue: { x: 50, y: 50 } }, markup);
    try {
      await view.keys("Tab", "ArrowRight");
      expect(view.state.value).toStrictEqual({ x: 51, y: 50 });
      await view.keys("ArrowUp");
      expect(view.state.value).toStrictEqual({ x: 51, y: 51 });
      await view.keys("Shift+ArrowRight");
      expect(view.state.value).toStrictEqual({ x: 61, y: 51 });
      await view.keys("End");
      expect(view.state.value.x).toBe(100);
      await view.keys("Home");
      expect(view.state.value.x).toBe(0);
      expect(view.changes.at(-1)).toMatchObject({
        key: "value",
        source: "keyboard",
      });
    } finally {
      view.unmount();
    }
  });

  it("returns to the center on Delete", async () => {
    const view = mount(xypad, { defaultValue: { x: 50, y: 50 } }, markup);
    try {
      await view.keys("Tab", "ArrowRight", "Delete");
      expect(view.state.value).toStrictEqual({ x: 50, y: 50 });
    } finally {
      view.unmount();
    }
  });

  it("keeps the point when the app refuses a change", async () => {
    const view = mount(
      xypad,
      {
        defaultValue: { x: 50, y: 50 },
        onValueChange: (_value: unknown, details: { cancel: () => void }) =>
          details.cancel(),
      },
      markup
    );
    try {
      await view.keys("Tab", "ArrowRight");
      expect(view.state.value).toStrictEqual({ x: 50, y: 50 });
    } finally {
      view.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(xypad, { defaultValue: { x: 50, y: 50 } }, markup);
  });
});
