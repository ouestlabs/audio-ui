import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { piano } from "@/registry/primitives/piano/core.ts";

/** A key a person presses: trusted, as ui-sdk reads the source of one. */
function pressed(key: string) {
  const event = new KeyboardEvent("keydown", { key });
  Object.defineProperty(event, "isTrusted", { value: true });
  return event;
}

const markup =
  '<root aria-label="Keys"><key pitch="60">C4</key><key pitch="62">D4</key></root>';

describe("the piano primitive", () => {
  // The harness keys a part by one prop, and takes both keys here for the same pitch: the strike is made through the api, which a key's keys call.
  it("strikes a key with its pitch, and says who struck it", () => {
    const struck: { pitch: number; source?: string }[] = [];
    const view = mount(
      piano,
      {
        maxPitch: 62,
        minPitch: 60,
        onNoteOn: (pitch: number, details: { source?: string }) =>
          struck.push({ pitch, source: details.source }),
        pitches: [60, 62],
      },
      markup
    );
    try {
      view.api.keyOn(62, pressed("Enter"));
      expect(struck).toStrictEqual([{ pitch: 62, source: "keyboard" }]);
    } finally {
      view.unmount();
    }
  });

  it("refuses a strike the app cancels: nothing is held", () => {
    const view = mount(
      piano,
      {
        maxPitch: 62,
        minPitch: 60,
        onNoteOn: (_pitch: number, details: { cancel: () => void }) =>
          details.cancel(),
        pitches: [60, 62],
      },
      markup
    );
    try {
      view.api.keyOn(60, pressed("Enter"));
      expect(view.state.pressed.size).toBe(0);
    } finally {
      view.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(
      piano,
      { maxPitch: 62, minPitch: 60, pitches: [60, 62] },
      markup
    );
  });
});
