/** The checks of docs/daw-spec/transport.md. */
import type { Page } from "playwright-core";
import {
  assert,
  type Checks,
  clipsAre,
  drag,
  dropChord,
  open,
  pickClip,
  placeOn,
} from "../helpers";

const PLACE = /^\d+\.\d+\.\d+$/;

/** Where the transport is, as its bar shows it in bars, beats and sixteenths. */
const position = (page: Page) =>
  page.evaluate(
    (pattern) =>
      [...document.querySelectorAll("header *:not(:has(*))")]
        .map((element) => element.textContent?.trim() ?? "")
        .find((text) => new RegExp(pattern).test(text)),
    PLACE.source
  );

export const checks: Checks = {
  "TRN-001: Play moves the position on, and Pause holds it where it is": async (
    browser
  ) => {
    const page = await open(browser);
    const start = await position(page);
    await page.getByRole("button", { exact: true, name: "Play" }).click();
    await page.waitForTimeout(1500);
    const moved = await position(page);
    assert(
      moved && moved !== start,
      `the position moves on from ${start}: ${moved}`
    );
    await page.getByRole("button", { exact: true, name: "Pause" }).click();
    const held = await position(page);
    await page.waitForTimeout(800);
    assert((await position(page)) === held, "it holds where it was paused");
  },

  "TRN-007: Cmd+L puts the loop around the time selected or the clips selected, and turns it on":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "chord", 5);
      await clipsAre(page, "track-1", "0+8");
      const loops = (wanted: string) =>
        page.waitForFunction(
          (text) =>
            document
              .querySelector('input[aria-label="Loop"]')
              ?.getAttribute("aria-valuetext") === text &&
            document
              .querySelector('button[aria-label="Loop"]')
              ?.getAttribute("aria-pressed") === "true",
          wanted,
          { timeout: 5000 }
        );
      await drag(
        page,
        await placeOn(page, "track-2", 24.3),
        await placeOn(page, "track-2", 39.7)
      );
      await page.keyboard.press("ControlOrMeta+l");
      await loops("24 to 40");
      await pickClip(page, "track-1", 0);
      await page.keyboard.press("ControlOrMeta+l");
      await loops("0 to 8");
    },

  "TRN-008: playback stops at the end of the arrangement": async (browser) => {
    const page = await open(browser);
    const lane = await placeOn(page, "track-3", 248);
    await page.mouse.click(lane.x, lane.y);
    const tempo = page.getByRole("textbox", { name: "Tempo" });
    await tempo.fill("240");
    await tempo.press("Enter");
    await page.getByRole("button", { exact: true, name: "Play" }).click();
    await page.getByRole("button", { exact: true, name: "Pause" }).waitFor();
    await page
      .getByRole("button", { exact: true, name: "Play" })
      .waitFor({ timeout: 8000 });
  },

  "TRN-016: the metronome clicks on each beat while it is on, and stops when it is off":
    async (browser) => {
      const context = await browser.newContext({
        viewport: { height: 1000, width: 1440 },
      });
      const shared = await context.newPage();
      // A click is a source started: the arrangement is empty, so nothing else starts one.
      await shared.addInitScript(() => {
        const { prototype } = AudioBufferSourceNode;
        const { start } = prototype;
        const scope = window as unknown as { clicks: number };
        scope.clicks = 0;
        prototype.start = function click(when) {
          scope.clicks += 1;
          start.call(this, when);
        };
      });
      const page = await open(browser, { shared });
      const clicks = () =>
        page.evaluate(() => (window as unknown as { clicks: number }).clicks);
      const metronome = page.getByRole("button", {
        exact: true,
        name: "Metronome",
      });
      await page.getByRole("button", { exact: true, name: "Play" }).click();
      await page.waitForTimeout(1200);
      assert((await clicks()) === 0, "it clicks while it is off");
      await metronome.click();
      await page.waitForTimeout(2000);
      const on = await clicks();
      // At 120 BPM, a click each half second.
      assert(on >= 3 && on <= 5, `${on} clicks in 2 seconds at 120 BPM`);
      await metronome.click();
      await page.waitForTimeout(200);
      const off = await clicks();
      await page.waitForTimeout(1200);
      assert((await clicks()) === off, "it goes on clicking once off");
    },
};
