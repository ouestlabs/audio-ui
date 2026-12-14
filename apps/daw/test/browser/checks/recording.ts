/** The checks of docs/daw-spec/recording.md. */
import type { Page } from "playwright-core";
import { assert, type Checks, open } from "../helpers";

/** The main output's level, in dB, until it is over `db`, or under it with `under`. */
const mainReaches = (page: Page, db: number, under = false) =>
  page.waitForFunction(
    ([limit, below]) => {
      const levels = [
        ...document.querySelectorAll('[data-slot="mixer-main"] [role="meter"]'),
      ].map((meter) => Number(meter.getAttribute("aria-valuenow")));
      return (
        levels.length > 0 &&
        levels.every((level) => (below ? level < limit : level > limit))
      );
    },
    [db, under] as const,
    { timeout: 15_000 }
  );

/** Switches Monitor input in the settings, and closes them. */
async function switchMonitor(page: Page) {
  await page.keyboard.press("ControlOrMeta+Shift+Comma");
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("tab", { name: "Audio" }).click();
  await settings.getByRole("switch", { name: "Monitor input" }).click();
  await page.keyboard.press("Escape");
  await settings.waitFor({ state: "hidden" });
}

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

  "REC-003: with Monitor input on, an armed audio track plays its input through its strip, stopped, and shares it with a take":
    async (browser) => {
      const context = await browser.newContext({
        viewport: { height: 1000, width: 1440 },
      });
      const shared = await context.newPage();
      // The input granted late, as after a prompt, and every stream the page asks for kept to look at.
      await shared.addInitScript(() => {
        const devices = navigator.mediaDevices;
        const ask = devices.getUserMedia.bind(devices);
        const scope = window as unknown as { streams: MediaStream[] };
        scope.streams = [];
        devices.getUserMedia = async (constraints) => {
          const stream = await ask(constraints);
          scope.streams.push(stream);
          await new Promise((resolve) => setTimeout(resolve, 500));
          return stream;
        };
      });
      const page = await open(browser, { shared });
      const live = () =>
        page.evaluate(() =>
          (window as unknown as { streams: MediaStream[] }).streams.map(
            (stream) =>
              stream.getTracks().some((track) => track.readyState === "live")
          )
        );
      await page.getByRole("tab", { name: "Mixer" }).click();
      const arm = page.getByRole("button", { name: "Arm 3 Audio" }).first();
      await arm.click();
      await page.waitForTimeout(800);
      assert((await live()).length === 0, "armed alone, nothing is opened");
      await switchMonitor(page);
      await mainReaches(page, -40);
      const mute = page.getByRole("button", { name: "Mute 3 Audio" }).first();
      await mute.click();
      await mainReaches(page, -55, true);
      await mute.click();
      await mainReaches(page, -40);
      // A take shares the input heard, and leaves it heard.
      await page.keyboard.press("F9");
      await page.waitForTimeout(1500);
      await page.keyboard.press("F9");
      await page
        .locator("[data-slot=timeline-clip-header]", {
          hasText: "3 Audio take",
        })
        .first()
        .waitFor();
      assert(
        JSON.stringify(await live()) === "[true]",
        `one input, still open after the take: ${JSON.stringify(await live())}`
      );
      await switchMonitor(page);
      assert(
        JSON.stringify(await live()) === "[false]",
        "switched off, the input closes"
      );
    },
};
