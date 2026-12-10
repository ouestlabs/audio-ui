/** The checks of docs/daw-spec/mixer.md. */
import { assert, type Checks, open } from "../helpers";

export const checks: Checks = {
  "MIX-001: the mixer has a channel for each track, the returns after them, then the main output":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("tab", { name: "Mixer" }).click();
      const channels = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '[role="tabpanel"] [role="group"][aria-label]'
          ),
        ]
          .map((group) => group.getAttribute("aria-label") ?? "")
          .filter(
            (name) =>
              name !== "Mixer" &&
              !name.endsWith(" switches") &&
              !name.endsWith(" level")
          )
      );
      assert(
        JSON.stringify(channels) ===
          JSON.stringify([
            "1 MIDI",
            "2 MIDI",
            "3 Audio",
            "4 Audio",
            "A Reverb",
            "B Delay",
            "Main",
          ]),
        `the channels are ${channels.join(", ")}`
      );
    },
};
