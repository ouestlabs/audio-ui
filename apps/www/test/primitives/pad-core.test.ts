import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { pad } from "@/registry/primitives/pad/core.ts";

const markup =
  '<root aria-label="Drums"><item value="kick">Kick</item><item value="snare">Snare</item></root>';

describe("the pad primitive", () => {
  it("is one tab stop, and the arrows move between pads", async () => {
    const view = mount(pad, {}, markup);
    try {
      await view.keys("Tab");
      expect(document.activeElement).toBe(view.part("item", "kick") ?? null);
      await view.keys("ArrowRight");
      expect(document.activeElement).toBe(view.part("item", "snare") ?? null);
    } finally {
      view.unmount();
    }
  });

  it("strikes a pad on Enter and says who struck it", async () => {
    const struck: { reason: string; source?: string }[] = [];
    const view = mount(
      pad,
      {
        onPadOn: (
          _value: string,
          details: { reason: string; source?: string }
        ) => struck.push(details),
      },
      markup
    );
    try {
      await view.keys("Tab", "Enter");
      expect(struck.at(0)?.source).toBe("keyboard");
    } finally {
      view.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(pad, {}, markup);
  });
});
