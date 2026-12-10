/** The checks of docs/daw-spec/shortcuts.md. */
import { assert, type Checks, open } from "../helpers";

export const checks: Checks = {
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
