/** The checks of docs/daw-spec/transport.md. */
import type { Page } from "playwright-core";
import { assert, type Checks, open } from "../helpers";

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
};
