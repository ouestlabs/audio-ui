/** The main track's checks of docs/daw-spec/mixer.md. */
import type { Page } from "playwright-core";
import { addFromLibrary, assert, type Checks } from "../helpers";

/** The demo song, playing, read on the main meter at its loudest over a second, in dB. */
function loudest(page: Page) {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let most = Number.NEGATIVE_INFINITY;
        const read = () => {
          for (const meter of document.querySelectorAll(
            '[data-slot="mixer-main"] [role="meter"]'
          )) {
            most = Math.max(most, Number(meter.getAttribute("aria-valuenow")));
          }
        };
        const every = setInterval(read, 80);
        setTimeout(() => {
          clearInterval(every);
          resolve(most);
        }, 1000);
      })
  );
}

export const checks: Checks = {
  "MIX-009: a device on the main track, from the mixer's Main, plays every track through it, and stays with the project":
    async (browser) => {
      const context = await browser.newContext({
        viewport: { height: 1000, width: 1440 },
      });
      const page = await context.newPage();
      const { URL } = await import("../helpers");
      await page.goto(URL);
      await page.waitForSelector("[data-track]", { timeout: 30_000 });
      await page.getByRole("tab", { name: "Mixer" }).click();
      await page
        .getByRole("button", { exact: true, name: "Play" })
        .first()
        .click();
      // The samples load first: over the network, the song sounds later.
      await page.waitForFunction(
        () =>
          [
            ...document.querySelectorAll(
              '[data-slot="mixer-main"] [role="meter"]'
            ),
          ].some((meter) => Number(meter.getAttribute("aria-valuenow")) > -40),
        undefined,
        { timeout: 30_000 }
      );
      const before = await loudest(page);
      await page.getByRole("button", { name: "Main, its devices" }).click();
      assert(
        (await page.locator('[data-slot="panel-bar"]').textContent())?.includes(
          "Main"
        ),
        "the device view shows the main track's"
      );
      await addFromLibrary(page, "Utility", "Utility");
      const gain = page.getByRole("slider", { exact: true, name: "Gain" });
      await gain.focus();
      await page.keyboard.press("Home");
      const set = await gain.getAttribute("aria-valuetext");
      await page.getByRole("tab", { name: "Mixer" }).click();
      // The meter's peak falls back first.
      await page.waitForTimeout(2500);
      const after = await loudest(page);
      assert(
        after < before - 25,
        `the main meter read ${before} dB, then ${after} dB through the Utility at ${set}`
      );
      // Kept with the project: there again after a reload.
      await page.waitForTimeout(1500);
      await page.reload();
      await page.waitForSelector("[data-track]", { timeout: 30_000 });
      await page.getByRole("tab", { name: "Mixer" }).click();
      await page.getByRole("button", { name: "Main, its devices" }).click();
      await page.getByText("Utility", { exact: true }).first().waitFor();
      await context.close();
    },
};
