/** The checks of docs/daw-spec/devices.md. */
import {
  addFromLibrary,
  assert,
  type Checks,
  deviceNames,
  open,
} from "../helpers";

const NAMES = ["Pocket Synth", "Delay"];

export const checks: Checks = {
  "DEV-003: a device picked in the library goes on the selected track, after its instrument, and undo takes it off":
    async (browser) => {
      const page = await open(browser);
      await page.getByText("Pocket Synth", { exact: true }).first().waitFor();
      await addFromLibrary(page, "Space", "Delay");
      await page.waitForFunction(() =>
        document
          .querySelector('[role="tabpanel"]')
          ?.textContent?.includes("Delay")
      );
      const added = await deviceNames(page, NAMES);
      assert(
        added.indexOf("Pocket Synth") < added.indexOf("Delay"),
        `the chain reads ${added.join(", ")}`
      );
      await page.getByRole("button", { exact: true, name: "Undo" }).click();
      await page.waitForFunction(
        () =>
          !document
            .querySelector('[role="tabpanel"]')
            ?.textContent?.includes("Delay")
      );
    },
};
