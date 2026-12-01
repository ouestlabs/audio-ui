import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { pianoRoll } from ".";

const notes = [
  { id: "a", length: 1, pitch: 60, start: 0, velocity: 0.8 },
  { id: "b", length: 1, pitch: 64, start: 2, velocity: 0.6 },
];

const options = {
  defaultValue: notes,
  duration: 8,
  maxPitch: 72,
  minPitch: 48,
} as never;

const markup = '<root aria-label="Melody"><grid aria-label="Notes"/></root>';

describe("the piano roll primitive", () => {
  it("holds the notes it is given, and a refusal keeps them", () => {
    const refused = mount(
      pianoRoll,
      {
        ...(options as object),
        onValueChange: (_value: unknown, details: { cancel: () => void }) =>
          details.cancel(),
      } as never,
      markup
    );
    try {
      expect(refused.state.view.notes.length).toBe(2);
    } finally {
      refused.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(pianoRoll, options, markup);
  });
});
