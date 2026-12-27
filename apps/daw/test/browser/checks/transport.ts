/** The checks of docs/daw-spec/transport.md. */
import type { Browser, Page } from "playwright-core";
import { writeMidiFile } from "@/lib/engine/files";
import {
  assert,
  type Checks,
  clipsAre,
  drag,
  dropChord,
  dropFile,
  open,
  pickClip,
  placeOn,
  started,
} from "../helpers";
import { forgetOutput, outputHeard, recordOutput } from "../recorder";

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

/** Puts the start marker at `beat` with a click on a bare lane. */
async function marker(page: Page, beat: number) {
  const there = await placeOn(page, "track-3", beat);
  await page.mouse.click(there.x, there.y);
  await page.waitForTimeout(100);
}

/** The workstation playing out loud, a note held from the start for 64 bars on a MIDI track. */
async function heldNote(browser: Browser) {
  const context = await browser.newContext({
    viewport: { height: 1000, width: 1440 },
  });
  const shared = await context.newPage();
  await recordOutput(shared);
  const page = await open(browser, { shared });
  await dropFile(page, '[data-track="track-3"]', {
    bytes: writeMidiFile(
      [{ id: 1, length: 256, pitch: 57, start: 0, velocity: 0.8 }],
      { bpm: 120 }
    ),
    name: "Held.mid",
    type: "audio/midi",
  });
  await page.waitForTimeout(1500);
  return page;
}

/** The quietest moment of what was heard, a hundredth of a second at a time, as a share of its usual level. */
function quietest({ rate, samples }: { rate: number; samples: Float32Array }) {
  const size = Math.round(rate / 100);
  const levels: number[] = [];
  for (let at = 0; at + size <= samples.length; at += size) {
    let sum = 0;
    for (const value of samples.subarray(at, at + size)) {
      sum += value * value;
    }
    levels.push(Math.sqrt(sum / size));
  }
  const usual = levels.toSorted((a, b) => a - b)[levels.length >> 1] ?? 0;
  return usual > 0 ? Math.min(...levels) / usual : 0;
}

export const checks: Checks = {
  "TRN-001: Space plays from the start marker, and Stop goes back there":
    async (browser) => {
      const page = await open(browser);
      await marker(page, 8);
      assert(
        (await position(page)) === "3.1.1",
        `stopped, it waits at the marker: ${await position(page)}`
      );
      await page.keyboard.press("Space");
      await started(page);
      await page.waitForTimeout(1200);
      const moved = await position(page);
      assert(moved !== "3.1.1", `it plays on from the marker: ${moved}`);
      await page.getByRole("button", { exact: true, name: "Stop" }).click();
      await page.getByRole("button", { exact: true, name: "Play" }).waitFor();
      assert(
        (await position(page)) === "3.1.1",
        `Stop goes back to the marker: ${await position(page)}`
      );
    },

  "TRN-002: Shift+Space plays on from where it stopped": async (browser) => {
    const page = await open(browser);
    await page.keyboard.press("Space");
    // The page's first play wakes the audio first, which takes a machine more or less long.
    const barTwo = async (left: number): Promise<void> => {
      if (left > 0 && ((await position(page)) ?? "") < "2.1.1") {
        await page.waitForTimeout(50);
        await barTwo(left - 1);
      }
    };
    await barTwo(200);
    await page.keyboard.press("Space");
    await page.keyboard.press("Shift+Space");
    await page.waitForTimeout(100);
    const resumed = await position(page);
    assert(
      resumed !== undefined && resumed >= "2.1.1",
      `it goes on from about the second bar: ${resumed}`
    );
    await page.keyboard.press("Space");
    assert(
      (await position(page)) === "1.1.1",
      `a stop still goes back to the marker: ${await position(page)}`
    );
  },

  "TRN-003: the marker moved while it plays is where the next play starts, and Home puts it at the start":
    async (browser) => {
      const page = await open(browser);
      await page.keyboard.press("Space");
      await started(page);
      await marker(page, 16);
      await page.waitForTimeout(300);
      await page.keyboard.press("Space");
      assert(
        (await position(page)) === "5.1.1",
        `a stop goes to the marker moved while it played: ${await position(page)}`
      );
      await page.keyboard.press("Home");
      await page.keyboard.press("Space");
      await started(page);
      await page.waitForTimeout(300);
      await page.keyboard.press("Space");
      assert(
        (await position(page)) === "1.1.1",
        `after Home, a stop goes to the start: ${await position(page)}`
      );
    },

  "TRN-014: zoomed in, the view turns with the playhead as it plays, stops turning once scrolled by hand, and Follow is in the View menu":
    async (browser) => {
      const page = await open(browser);
      const there = await placeOn(page, "track-4", 0);
      await page.mouse.click(there.x, there.y);
      // About a bar in view: each press shows a fifth less.
      await Array.from({ length: 20 }).reduce<Promise<void>>(
        (pressed) => pressed.then(() => page.keyboard.press("=")),
        Promise.resolve()
      );
      await page.waitForTimeout(300);
      const viewport = page.locator("[data-slot=timeline-viewport]");
      const left = () => viewport.evaluate((view) => view.scrollLeft);
      await page.getByRole("button", { exact: true, name: "Play" }).click();
      await started(page);
      // Playing from the start marker, the view shows it first.
      await page.waitForTimeout(200);
      const before = await left();
      assert(before < 20, `playing from the start, the view is at ${before}`);
      await page.waitForFunction(
        (from) =>
          (document.querySelector("[data-slot=timeline-viewport]")
            ?.scrollLeft ?? 0) >
          from + 10,
        before,
        { timeout: 15_000 }
      );
      // Scrolled back by hand: it stays there while it plays on.
      await viewport.evaluate((view) => {
        view.scrollLeft = 0;
      });
      await page.waitForTimeout(1500);
      const held = await left();
      assert(held < 20, `scrolled by hand, the view moved on to ${held}`);
      await page.getByRole("button", { exact: true, name: "Stop" }).click();
      await page.getByRole("menuitem", { exact: true, name: "View" }).click();
      const follow = page.getByRole("menuitemcheckbox", { name: "Follow" });
      assert(
        (await follow.getAttribute("aria-checked")) === "true",
        "Follow is on"
      );
      // A switch of the menu leaves it open, showing it changed.
      await follow.click();
      assert(
        (await follow.getAttribute("aria-checked")) === "false",
        "pressed, it is off"
      );
    },

  "TRN-017: a held note sounds on while the loop is dragged and the count-in switched":
    async (browser) => {
      const page = await heldNote(browser);
      const loop = page.getByRole("button", { exact: true, name: "Loop" });
      if ((await loop.getAttribute("aria-pressed")) !== "true") {
        await loop.click();
      }
      await page.getByRole("button", { exact: true, name: "Play" }).click();
      await started(page);
      await page.waitForTimeout(1500);
      await forgetOutput(page);
      await page.waitForTimeout(500);
      const end = await page
        .locator(
          "#arrangement [data-slot=timeline-region] [data-slot=timeline-region-end]"
        )
        .first()
        .boundingBox();
      assert(end, "the loop's end is drawn");
      const y = end.y + end.height / 2;
      await page.mouse.move(end.x + end.width / 2, y);
      await page.mouse.down();
      // Slowly, as a hand drags: the loop changes on every move.
      await Array.from({ length: 10 }, (_, step) => step + 1).reduce(
        async (done, step) => {
          await done;
          await page.mouse.move(end.x + step * 20, y);
          await page.waitForTimeout(80);
        },
        Promise.resolve()
      );
      await page.mouse.up();
      await page.getByRole("button", { exact: true, name: "Count-in" }).click();
      await page.waitForTimeout(800);
      const quiet = quietest(await outputHeard(page));
      assert(
        quiet > 0.6,
        `the note drops to ${Math.round(quiet * 100)}% of its level`
      );
    },

  "MID-003: a jump into a held note plays the rest of it": async (browser) => {
    const page = await heldNote(browser);
    await page.getByRole("button", { exact: true, name: "Play" }).click();
    await started(page);
    await page.waitForTimeout(2500);
    await page.keyboard.press("Home");
    await page.waitForTimeout(300);
    await forgetOutput(page);
    await page.waitForTimeout(1000);
    const quiet = quietest(await outputHeard(page));
    assert(
      quiet > 0.6,
      `after the jump it drops to ${Math.round(quiet * 100)}%`
    );
  },

  "TRN-007: Cmd+L puts the loop around the time selected or the clips selected, and turns it on":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "chord", 4);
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
    await page.getByRole("button", { exact: true, name: "Stop" }).waitFor();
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
      await started(page);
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
