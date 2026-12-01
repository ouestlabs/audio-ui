import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { envelope } from ".";

const points = [
  { x: 0, y: 0.2 },
  { x: 0.5, y: 0.8 },
  { x: 1, y: 0.2 },
];

const markup = '<root aria-label="Amp"><graph/></root>';

/** A key a person presses: trusted, as ui-sdk reads the source of one. */
function pressed(key: string) {
  const event = new KeyboardEvent("keydown", { key });
  Object.defineProperty(event, "isTrusted", { value: true });
  return event;
}

// The harness keys the parts of one slot by a single prop, and takes every point for the first: the points are reached through the api, which their keys call.
describe("the envelope primitive", () => {
  it("moves a point with the arrows, and says it was the keyboard", () => {
    const view = mount(envelope, { defaultValue: points }, markup);
    try {
      expect(view.api.keyPoint(0, pressed("ArrowUp"))).toBe(true);
      expect(view.state.value[0]?.y).toBeCloseTo(0.21, 5);
      expect(view.changes.at(-1)).toMatchObject({
        key: "value",
        source: "keyboard",
      });
    } finally {
      view.unmount();
    }
  });

  it("keeps the least number of points it must have", () => {
    const view = mount(envelope, { defaultValue: points }, markup);
    try {
      view.api.removePoint(0, new MouseEvent("click"));
      expect(view.state.value.length).toBe(2);
      view.api.removePoint(0, new MouseEvent("click"));
      expect(view.state.value.length).toBe(2);
    } finally {
      view.unmount();
    }
  });

  it("keeps the points when the app refuses a change", () => {
    const view = mount(
      envelope,
      {
        defaultValue: points,
        onValueChange: (_value: unknown, details: { cancel: () => void }) =>
          details.cancel(),
      },
      markup
    );
    try {
      view.api.keyPoint(0, pressed("ArrowUp"));
      expect(view.state.value[0]?.y).toBe(0.2);
    } finally {
      view.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(envelope, { defaultValue: points }, markup);
  });
});
