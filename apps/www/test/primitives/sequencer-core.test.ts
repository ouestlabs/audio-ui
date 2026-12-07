import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { sequencer } from "@/registry/primitives/sequencer/core.ts";

const pattern = [
  [false, false, false],
  [false, false, false],
];

const markup = '<root aria-label="Drums"/>';

/** A key a person presses: trusted, as ui-sdk reads the source of one. */
function pressed(key: string) {
  const event = new KeyboardEvent("keydown", { key });
  Object.defineProperty(event, "isTrusted", { value: true });
  return event;
}

// The harness keys the parts of one slot by a single prop, and takes every cell for the first: the cells are reached through the api, which their keys call.
describe("the sequencer primitive", () => {
  it("flips a step and says it was the keyboard", () => {
    const view = mount(sequencer, { defaultValue: pattern }, markup);
    try {
      view.api.toggleCell({ row: 0, step: 0 }, pressed(" "));
      expect(view.state.value[0]?.[0]).toBe(true);
      view.api.toggleCell({ row: 0, step: 0 }, pressed(" "));
      expect(view.state.value[0]?.[0]).toBe(false);
      expect(view.changes.at(-1)).toMatchObject({
        key: "value",
        source: "keyboard",
      });
    } finally {
      view.unmount();
    }
  });

  it("clears the steps of a selected block in one change", () => {
    const view = mount(
      sequencer,
      {
        defaultValue: [
          [true, true, true],
          [true, true, true],
        ],
      },
      markup
    );
    try {
      view.api.range.select({
        anchor: { col: 0, row: 0 },
        end: { col: 1, row: 0 },
      });
      const before = view.changes.length;
      view.api.clearRange(pressed("Delete"));
      expect(view.state.value[0]).toStrictEqual([false, false, true]);
      expect(view.state.value[1]).toStrictEqual([true, true, true]);
      expect(view.changes.length).toBe(before + 1);
    } finally {
      view.unmount();
    }
  });

  it("keeps the pattern when the app refuses a change", () => {
    const view = mount(
      sequencer,
      {
        defaultValue: pattern,
        onValueChange: (_value: unknown, details: { cancel: () => void }) =>
          details.cancel(),
      },
      markup
    );
    try {
      view.api.toggleCell({ row: 0, step: 0 }, pressed(" "));
      expect(view.state.value[0]?.[0]).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(sequencer, { defaultValue: pattern }, markup);
  });
});
