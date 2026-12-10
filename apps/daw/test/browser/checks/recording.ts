/** The checks of docs/daw-spec/recording.md. */
import { assert, type Checks, open } from "../helpers";

export const checks: Checks = {
  "REC-002: with the computer keyboard on, its keys play and record an armed MIDI track, and are no shortcuts":
    async (browser) => {
      const page = await open(browser);
      await page.keyboard.press("ControlOrMeta+Shift+Comma");
      const settings = page.getByRole("dialog", { name: "Settings" });
      await settings.getByRole("tab", { name: "MIDI" }).click();
      await settings
        .getByRole("switch", { name: "Play with the computer keyboard" })
        .click();
      await page.keyboard.press("Escape");
      await settings.waitFor({ state: "hidden" });
      await page.getByRole("button", { name: "Arm 1 MIDI" }).click();
      // The keys go to the page, not to the switch pressed last.
      const lane = await page.locator("[data-track]").first().boundingBox();
      assert(lane, "the lanes are there");
      await page.mouse.click(lane.x + 600, lane.y + lane.height / 2);
      await page.keyboard.press("F9");
      await page
        .getByRole("button", { exact: true, name: "Record" })
        .and(page.locator('[aria-pressed="true"]'))
        .waitFor();
      // Each key held a moment, as a note is played.
      const strike = async (key: string) => {
        await page.keyboard.down(key);
        await page.waitForTimeout(120);
        await page.keyboard.up(key);
      };
      await strike("a");
      await strike("s");
      await strike("d");
      await page.keyboard.press("Space");
      await page
        .locator("[data-slot=timeline-clip-header]", {
          hasText: "1 MIDI take",
        })
        .first()
        .waitFor();
      assert(
        (await page
          .getByRole("button", { name: "Solo 1 MIDI" })
          .first()
          .getAttribute("aria-pressed")) !== "true",
        "S played a note, and soloed nothing"
      );
    },
};
