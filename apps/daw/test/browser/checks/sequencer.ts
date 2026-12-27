/** The checks of docs/daw-spec/midi.md for a sequencer track (MID-013) and a clip made by a double-click (MID-014). */
import type { Page } from "playwright-core";
import {
  assert,
  type Checks,
  clipsAre,
  clipsOf,
  laneIds,
  open,
  selectTime,
  started,
  waitSaved,
} from "../helpers";
import { forgetOutput, outputHeard, recordOutput } from "../recorder";

/** The loudest sample heard while the song plays from the start for two seconds. */
async function peakPlayed(page: Page) {
  // The keys go to the transport, not to the switch pressed last.
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur()
  );
  await forgetOutput(page);
  await page.keyboard.press("Home");
  await page.keyboard.press("Space");
  await started(page);
  await page.waitForTimeout(2000);
  await page.keyboard.press("Space");
  const { samples } = await outputHeard(page);
  let peak = 0;
  for (const sample of samples) {
    peak = Math.max(peak, Math.abs(sample));
  }
  return peak;
}

/** The steps on in each row of the clip view's grid, by the row's name. */
const stepsOn = (page: Page): Promise<Record<string, number[]>> =>
  page.evaluate(() =>
    Object.fromEntries(
      [
        ...document.querySelectorAll(
          '[data-clip-view] [data-slot="sequencer-row"]'
        ),
      ].map((row) => [
        row.getAttribute("aria-label"),
        [...row.querySelectorAll('[data-slot="sequencer-cell"]')].flatMap(
          (cell, at) =>
            cell.getAttribute("aria-pressed") === "true" ? [at] : []
        ),
      ])
    )
  );

/** A step of a row of the clip view's grid, pressed. */
async function press(page: Page, row: string, step: number) {
  await page
    .locator(
      `[data-clip-view] [data-slot="sequencer-row"][aria-label="${row}"]`
    )
    .locator('[data-slot="sequencer-cell"]')
    .nth(step)
    .click();
}

/** A new sequencer track, a pattern clip over the time selected on it, and that clip in the clip view. */
async function patternShown(page: Page) {
  const before = await laneIds(page);
  await page.keyboard.press("Control+Alt+Shift+KeyT");
  await page.waitForFunction(
    (count) => document.querySelectorAll("[data-track]").length > count,
    before.length
  );
  const track = (await laneIds(page)).find((id) => !before.includes(id));
  assert(track, "a track was added");
  await selectTime(page, track, 240);
  await page.keyboard.press("ControlOrMeta+Shift+KeyM");
  const clip = page.locator(
    `[data-track="${track}"] [data-slot="timeline-clip"]`,
    { hasText: "Pattern 1" }
  );
  await clip.waitFor();
  const box = await clip.boundingBox();
  assert(box, "the pattern's clip is drawn");
  await page.mouse.click(box.x + 12, box.y + 6);
  await page.getByRole("tab", { name: "Clip" }).click();
  await page
    .locator('[data-clip-view] [data-slot="sequencer-row"]')
    .first()
    .waitFor();
  return track;
}

export const checks: Checks = {
  "MID-013: a sequencer track's pattern clip shows a row of steps per pad, edited, undone, shared and kept":
    async (browser) => {
      const page = await open(browser);
      const track = await patternShown(page);
      const label = await page
        .locator("[data-track-label]")
        .evaluateAll(
          (labels) =>
            labels.map((each) => each.getAttribute("aria-description")) ?? []
        );
      assert(
        label.includes("Sequencer track"),
        `the track says it is a sequencer track: ${label.join(", ")}`
      );
      const rows = Object.keys(await stepsOn(page));
      assert(
        rows.length === 9 && rows[0] === "Kick",
        `the rows are the kit's pads: ${rows.join(", ")}`
      );
      await press(page, "Kick", 0);
      await press(page, "Kick", 8);
      await press(page, "Snare", 4);
      let on = await stepsOn(page);
      assert(
        `${on.Kick}` === "0,8" && `${on.Snare}` === "4",
        `the steps pressed are on: ${JSON.stringify(on)}`
      );
      await page.keyboard.press("ControlOrMeta+KeyZ");
      on = await stepsOn(page);
      assert(
        `${on.Snare}` === "" && `${on.Kick}` === "0,8",
        `an undo takes back the last step pressed: ${JSON.stringify(on)}`
      );
      // A row of its own length, from its menu: three steps, looping.
      await page.getByRole("button", { name: "Closed Hat menu" }).click();
      await page.getByRole("menuitem", { name: "Length" }).click();
      await page.getByRole("menuitemradio", { name: "3 steps" }).click();
      await page
        .locator(
          '[data-clip-view] [data-slot="sequencer-row"][aria-label="Closed Hat"] [data-slot="sequencer-cell"]:not([data-outside])'
        )
        .nth(2)
        .waitFor();
      const hat = await page
        .locator(
          '[data-clip-view] [data-slot="sequencer-row"][aria-label="Closed Hat"] [data-slot="sequencer-cell"]:not([data-outside])'
        )
        .count();
      assert(hat === 3, `the hat's row shows its own 3 steps: ${hat}`);
      // A channel muted, through the drum rack's chain.
      await page.getByRole("button", { name: "Mute Kick" }).click();
      assert(
        (await page
          .getByRole("button", { name: "Mute Kick" })
          .getAttribute("aria-pressed")) === "true",
        "the kick is muted"
      );
      // Kept with the project.
      await waitSaved(page);
      await page.reload();
      await page.waitForSelector("[data-track]");
      const clip = page.locator(
        `[data-track="${track}"] [data-slot="timeline-clip"]`,
        { hasText: "Pattern 1" }
      );
      const box = await clip.boundingBox();
      assert(box, "the pattern's clip is back");
      await page.mouse.click(box.x + 12, box.y + 6);
      if (
        (await page.locator("[data-clip-view]").getAttribute("data-open")) ===
        null
      ) {
        await page.getByRole("tab", { name: "Clip" }).click();
      }
      await page
        .locator('[data-clip-view] [data-slot="sequencer-row"]')
        .first()
        .waitFor();
      on = await stepsOn(page);
      assert(
        `${on.Kick}` === "0,8",
        `the steps are kept with the project: ${JSON.stringify(on)}`
      );
      // A new pattern for the clip: empty, the first one kept.
      await page.locator('[data-clip-view-action="pattern"]').click();
      await page.getByRole("menuitem", { name: "New pattern" }).click();
      await page
        .locator('[data-clip-view-action="pattern"]', { hasText: "Pattern 2" })
        .waitFor();
      on = await stepsOn(page);
      assert(
        Object.values(on).every((steps) => steps.length === 0),
        `a new pattern is empty: ${JSON.stringify(on)}`
      );
      await page.locator('[data-clip-view-action="pattern"]').click();
      await page.getByRole("menuitemradio", { name: "Pattern 1" }).click();
      await page
        .locator('[data-clip-view-action="pattern"]', { hasText: "Pattern 1" })
        .waitFor();
      on = await stepsOn(page);
      assert(
        `${on.Kick}` === "0,8",
        `the first pattern is picked again with its steps: ${JSON.stringify(on)}`
      );
    },
  "MID-013: a sequencer track's pattern plays through its drum rack, a channel muted silent":
    async (browser) => {
      const context = await browser.newContext({
        viewport: { height: 1000, width: 1440 },
      });
      const shared = await context.newPage();
      await recordOutput(shared);
      const page = await open(browser, { shared });
      const track = await patternShown(page);
      // One press after the other, as a person's.
      await [0, 4, 8, 12].reduce<Promise<void>>(
        (done, step) => done.then(() => press(page, "Kick", step)),
        Promise.resolve()
      );
      assert(track, "a sequencer track");
      await page.getByRole("button", { name: "Solo Track 7" }).click();
      const heard = await peakPlayed(page);
      assert(heard > 0.05, `the kick's steps play at ${heard.toFixed(3)}`);
      await page.getByRole("button", { name: "Mute Kick" }).click();
      const muted = await peakPlayed(page);
      assert(
        muted < 0.01,
        `the kick's channel muted is silent: ${muted.toFixed(3)}`
      );
    },
  "MID-014: a double-click on a bare lane of notes makes an empty clip a bar long, and selects it":
    async (browser) => {
      const page = await open(browser);
      const before = await laneIds(page);
      await page.keyboard.press("Control+Alt+Shift+KeyT");
      await page.waitForFunction(
        (count) => document.querySelectorAll("[data-track]").length > count,
        before.length
      );
      const sequencer = (await laneIds(page)).find(
        (id) => !before.includes(id)
      );
      assert(sequencer, "a sequencer track was added");
      const doubleClick = async (track: string) => {
        const lane = await page
          .locator(`[data-track="${track}"]`)
          .boundingBox();
        assert(lane, `the lane of ${track} is there`);
        await page.mouse.dblclick(lane.x + 12, lane.y + lane.height / 2);
      };
      await doubleClick("track-3");
      await clipsAre(page, "track-3", "0+4");
      await doubleClick(sequencer);
      await clipsAre(page, sequencer, "0+4");
      await page.keyboard.press("ControlOrMeta+KeyZ");
      await clipsAre(page, sequencer, "");
      await doubleClick("track-1");
      await doubleClick("return-1");
      const others = [
        await clipsOf(page, "track-1"),
        await clipsOf(page, "return-1"),
      ];
      assert(
        others.join("") === "",
        `an audio track and a return get none: ${others.join(", ")}`
      );
      // On the clip made, a double-click makes no other; the clip view's bar opens it, selected.
      await doubleClick("track-3");
      await clipsAre(page, "track-3", "0+4");
      await doubleClick(sequencer);
      await clipsAre(page, sequencer, "0+4");
      await page.getByRole("tab", { name: "Clip" }).click();
      await page
        .locator('[data-clip-view] [data-slot="sequencer-row"]')
        .first()
        .waitFor();
    },
};
