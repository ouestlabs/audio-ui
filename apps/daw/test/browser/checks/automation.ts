/** The checks of docs/daw-spec/automation.md. */
import type { Browser, Page } from "playwright-core";
import { addFromLibrary, assert, type Checks, open } from "../helpers";

/** The first track with a Utility on it, its gain shown as an automation lane by the lane's menu. */
async function withGainLane(browser: Browser) {
  const page = await open(browser);
  await page.getByText("Pocket Synth", { exact: true }).first().waitFor();
  await addFromLibrary(page, "Utility", "Utility");
  await page.locator("[data-track-label]").first().click();
  await page.keyboard.press("a");
  const label = page.locator("[data-automation-label]").first();
  await label.click();
  await page
    .locator("ui-menu-sub-trigger:visible", { hasText: "Utility" })
    .click();
  await page.locator("ui-menu-radio-item:visible", { hasText: "Gain" }).click();
  await page
    .locator("[data-automation-label]", { hasText: "Utility Gain" })
    .waitFor();
  return page;
}

/** What the lane's header says plays, in dB. */
const played = async (page: Page) =>
  Number.parseFloat(
    (
      (await page.locator("[data-automation-value]").first().textContent()) ??
      ""
    ).replace(",", ".")
  );

/** The line pressed and dragged to the lane's bottom: a point put there. */
async function dragLineDown(page: Page) {
  const line = await page
    .locator("[data-automation-line]")
    .first()
    .evaluate((element) => element.getBoundingClientRect().toJSON());
  const x = line.x + 60;
  await page.mouse.move(x, line.y);
  await page.mouse.down();
  await page.mouse.move(x, line.y + 80, { steps: 8 });
  await page.mouse.up();
  await page.locator("[data-automation-point]").first().waitFor();
  // The keys go back to the arrangement on the next frame.
  await page.waitForTimeout(100);
}

export const checks: Checks = {
  "AUT-001: a device's parameter is picked in a lane's menu, stands where the device has it, and takes a line":
    async (browser) => {
      const page = await withGainLane(browser);
      assert(
        (await played(page)) === 0,
        `the gain is ${await played(page)} dB`
      );
      await dragLineDown(page);
      assert(
        (await played(page)) === -35,
        `dragged down, the gain plays at ${await played(page)} dB`
      );
    },
  "AUT-003: a device's knob turned by hand plays in place of its line, until Re-enable automation":
    async (browser) => {
      const page = await withGainLane(browser);
      await dragLineDown(page);
      const knob = page.getByRole("slider", { exact: true, name: "Gain" });
      await knob.focus();
      await page.keyboard.press("End");
      await page.waitForFunction(
        () =>
          !document
            .querySelector("[data-automation-value]")
            ?.textContent?.startsWith("-")
      );
      const byHand = await played(page);
      assert(byHand > 0, `by hand, the gain plays at ${byHand} dB`);
      await page
        .getByRole("button", { name: "Re-enable automation" })
        .first()
        .click();
      // Drawn on the next frame.
      await page
        .locator("[data-automation-value]", { hasText: "-35" })
        .first()
        .waitFor();
    },
  "AUT-006: a device's knob moves with its line as it plays, and another one turned keeps its own value alone":
    async (browser) => {
      const page = await withGainLane(browser);
      // From the gain's own 0 dB down to -35 over the first bars: what it plays between is off its steps.
      const line = await page
        .locator("[data-automation-line]")
        .first()
        .evaluate((element) => element.getBoundingClientRect().toJSON());
      await page.mouse.click(line.x + 2, line.y);
      await dragLineDown(page);
      const value = (name: string) =>
        page
          .getByRole("slider", { exact: true, name })
          .inputValue()
          .then(Number);
      await page
        .getByRole("button", { exact: true, name: "Play" })
        .first()
        .click();
      const seen = new Set<number>();
      const turn = async (left: number): Promise<void> => {
        await page.waitForTimeout(100);
        seen.add(await value("Gain"));
        await page
          .getByRole("slider", { exact: true, name: "Width" })
          .press("ArrowDown");
        return left > 1 ? turn(left - 1) : undefined;
      };
      await turn(10);
      await page
        .getByRole("button", { exact: true, name: "Pause" })
        .first()
        .click();
      assert(seen.size > 3, `the gain was seen at ${[...seen].join(", ")}`);
      assert(
        (await value("Width")) === 90,
        `the width is ${await value("Width")}`
      );
      // Its line gone, the gain is back where it was set.
      await page.locator("[data-automation-label]").first().focus();
      await page.keyboard.press("ControlOrMeta+Delete");
      await page.waitForTimeout(400);
      assert(
        (await value("Gain")) === 0,
        `set at 0 dB, the gain is at ${await value("Gain")} dB`
      );
    },
  "AUT-006: a track's fader follows its volume's line as it plays, and a move of it takes over":
    async (browser) => {
      const page = await open(browser);
      await page.locator("[data-track-label]").first().click();
      await page.keyboard.press("a");
      await page
        .locator("[data-automation-line]")
        .first()
        .waitFor({ state: "attached" });
      await dragLineDown(page);
      await page.getByRole("tab", { name: "Mixer" }).click();
      const fader = page
        .locator('[data-slot="mixer-strip"]')
        .first()
        .getByRole("slider", { exact: true, name: "Volume" });
      const said = async () =>
        (await fader.getAttribute("aria-valuetext")) ?? "";
      await page.waitForTimeout(300);
      const followed = await said();
      assert(
        followed.startsWith("-"),
        `the fader says ${followed}, its line at the bottom`
      );
      await fader.focus();
      await page.keyboard.press("End");
      await page.waitForTimeout(300);
      const byHand = await said();
      assert(byHand !== followed, `moved, the fader still says ${byHand}`);
      assert(
        (await played(page)) > 0,
        `moved, the volume plays at ${await played(page)} dB`
      );
    },
};
