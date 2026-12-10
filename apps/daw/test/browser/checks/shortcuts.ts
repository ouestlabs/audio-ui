/** The checks of docs/daw-spec/shortcuts.md. */
import { assert, type Checks, laneIds, open } from "../helpers";

/** Whether the transport's loop is on, as its switch says. */
const loopOn = (page: Awaited<ReturnType<typeof open>>) =>
  page.locator('button[aria-label="Loop"]').getAttribute("aria-pressed");

export const checks: Checks = {
  "KEY-006 to KEY-008: Ctrl+T, Ctrl+Shift+T and Cmd+Option+T make an audio, a MIDI and a return track":
    async (browser) => {
      const page = await open(browser);
      const before = (await laneIds(page)).length;
      await page.keyboard.press("Control+t");
      await page.keyboard.press("Control+Shift+t");
      await page.keyboard.press("ControlOrMeta+Alt+t");
      await page.waitForFunction(
        (count) => document.querySelectorAll("[data-track]").length === count,
        before + 3
      );
    },

  "KEY-004 and KEY-021: Cmd+L switches the loop, Cmd+Option+B folds the library":
    async (browser) => {
      const page = await open(browser);
      const lane = await page.locator('[data-track="track-1"]').boundingBox();
      assert(lane, "the lane is there");
      await page.mouse.click(lane.x + 300, lane.y + lane.height / 2);
      const before = await loopOn(page);
      await page.keyboard.press("ControlOrMeta+l");
      await page.waitForFunction(
        (was) =>
          document
            .querySelector('button[aria-label="Loop"]')
            ?.getAttribute("aria-pressed") !== was,
        before
      );
      const search = page.getByPlaceholder("Search");
      await page.keyboard.press("ControlOrMeta+Alt+b");
      await search.waitFor({ state: "hidden" });
      await page.keyboard.press("ControlOrMeta+Alt+b");
      await search.waitFor();
    },

  "KEY-035: Cmd+Shift+Comma opens the settings, which list every key and switch the theme":
    async (browser) => {
      const page = await open(browser);
      await page.keyboard.press("ControlOrMeta+Shift+Comma");
      const settings = page.getByRole("dialog", { name: "Settings" });
      await settings.waitFor();
      await settings.getByRole("tab", { name: "Shortcuts" }).click();
      await settings.getByText("Play or stop", { exact: true }).waitFor();
      await settings.getByRole("tab", { name: "General" }).click();
      await settings.getByRole("button", { name: "Dark" }).click();
      assert(
        await page.evaluate(() =>
          document.documentElement.classList.contains("dark")
        ),
        "the page turns dark"
      );
      await settings.getByRole("button", { name: "Light" }).click();
      assert(
        await page.evaluate(
          () => !document.documentElement.classList.contains("dark")
        ),
        "and light again"
      );
    },
};
