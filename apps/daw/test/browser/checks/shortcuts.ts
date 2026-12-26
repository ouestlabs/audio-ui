/** The checks of docs/daw-spec/shortcuts.md. */
import type { Page } from "playwright-core";
import { writeMidiFile } from "@/lib/engine/files";
import {
  assert,
  type Checks,
  clipNames,
  dropChord,
  dropFile,
  laneIds,
  open,
} from "../helpers";

/** A MIDI file of one note, off the grid's lines. */
const OFF_GRID = {
  bytes: writeMidiFile(
    [{ id: 1, length: 60, pitch: 60, start: 4.4, velocity: 0.8 }],
    { bpm: 120 }
  ),
  name: "Late.mid",
  type: "audio/midi",
};

/** The buttons that give a command its own keys again. */
const RESETS = /^Reset the keys of/;

/** Whether the transport's loop is on, as its switch says. */
const loopOn = (page: Page) =>
  page.locator('button[aria-label="Loop"]').getAttribute("aria-pressed");

/** The settings on their list of shortcuts. */
async function openShortcuts(page: Page) {
  await page.keyboard.press("ControlOrMeta+Shift+Comma");
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.waitFor();
  await settings.getByRole("tab", { name: "Shortcuts" }).click();
  return {
    /** Closes the settings. */
    close: async () => {
      await page.keyboard.press("Escape");
      await settings.waitFor({ state: "hidden" });
    },
    /** Presses `keys` as the command's new ones. */
    give: async (group: string, name: string, keys: string) => {
      await settings
        .getByRole("region", { exact: true, name: group })
        .getByRole("button", { name: new RegExp(`^${name}: `) })
        .click();
      await page.keyboard.press(keys);
    },
    settings,
  };
}

/** A clip of twenty seconds on track-1, its middle pressed: the cursor there, and the keys over the lanes. */
async function clipWithCursor(page: Page) {
  await dropChord(page, '[data-track="track-1"]', "chord", 20);
  const clip = page
    .locator('[data-track="track-1"] [data-slot="timeline-clip"]')
    .first();
  await clip.waitFor();
  const box = await clip.boundingBox();
  assert(box, "the clip is drawn");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height - 12);
  return clip;
}

const clipsOn = (page: Page, track: string) =>
  page.locator(`[data-track="${track}"] [data-slot="timeline-clip"]`).count();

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

  "KEY-035: a latency picked is said to wait for a reload until there is one, whatever is opened meanwhile":
    async (browser) => {
      const page = await open(browser);
      const settings = page.getByRole("dialog", { name: "Settings" });
      const audio = settings.getByRole("tab", { name: "Audio" });
      const waits = settings.getByText("when the workstation loads again");
      await page.keyboard.press("ControlOrMeta+Shift+Comma");
      await audio.click();
      await settings.getByLabel("Latency").click();
      await page.getByRole("option", { name: "Steadiest" }).click();
      await waits.waitFor();
      await settings.getByRole("tab", { name: "MIDI" }).click();
      await audio.click();
      await waits.waitFor({ timeout: 2000 });
      await page.keyboard.press("Escape");
      await settings.waitFor({ state: "hidden" });
      await page.keyboard.press("ControlOrMeta+Shift+Comma");
      await audio.click();
      await waits.waitFor({ timeout: 2000 });
      await settings.getByRole("button", { name: "Reload now" }).click();
      await waits.waitFor({ state: "detached" });
      await page.waitForSelector("[data-track]");
      await page.keyboard.press("ControlOrMeta+Shift+Comma");
      await audio.click();
      await settings.getByText("Steadiest").waitFor();
      assert((await waits.count()) === 0, "loaded again, it runs");
    },

  "KEY-035: a command is given the keys pressed, refused when another has them, kept through a reload and reset":
    async (browser) => {
      const page = await open(browser);
      const list = await openShortcuts(page);
      await list.give("Clips", "Split at the cursor", "ControlOrMeta+j");
      await list.settings.getByText('taken by "Consolidate"').waitFor();
      await page.keyboard.press("ControlOrMeta+k");
      await list.settings
        .getByRole("button", { name: "Reset the keys of Split at the cursor" })
        .waitFor();
      await list.close();
      await clipWithCursor(page);
      await page.keyboard.press("ControlOrMeta+e");
      await page.waitForTimeout(300);
      assert((await clipsOn(page, "track-1")) === 1, "Cmd+E splits no more");
      await page.keyboard.press("ControlOrMeta+k");
      await page.waitForFunction(
        () =>
          document.querySelectorAll(
            '[data-track="track-1"] [data-slot="timeline-clip"]'
          ).length === 2
      );
      await page.reload();
      await page.waitForSelector("[data-track]");
      const again = await openShortcuts(page);
      await again.settings
        .getByRole("button", { name: "Reset the keys of Split at the cursor" })
        .click();
      assert(
        (await again.settings.getByRole("button", { name: RESETS }).count()) ===
          0,
        "nothing differs any more"
      );
    },

  "KEY-035: a key a command gave up does what it was given to, over a clip too":
    async (browser) => {
      const page = await open(browser);
      const list = await openShortcuts(page);
      await list.give("View", "Zoom to the selection", "w");
      await list.give("Transport", "Loop on or off", "z");
      await list.give("Clips", "Delete", "Shift+Delete");
      await list.close();
      const clip = await clipWithCursor(page);
      const width = async () => (await clip.boundingBox())?.width ?? 0;
      const drawn = await width();
      const before = await loopOn(page);
      await page.keyboard.press("z");
      await page.waitForFunction(
        (was) =>
          document
            .querySelector('button[aria-label="Loop"]')
            ?.getAttribute("aria-pressed") !== was,
        before
      );
      assert(Math.abs((await width()) - drawn) < 1, "Z zooms no more");
      await clip.locator("[data-slot=timeline-clip-header]").click();
      await page.keyboard.press("Delete");
      await page.waitForTimeout(300);
      assert((await clipsOn(page, "track-1")) === 1, "Delete deletes no more");
      await page.keyboard.press("w");
      await page.waitForFunction(
        (was) =>
          (document
            .querySelector('[data-track="track-1"] [data-slot="timeline-clip"]')
            ?.getBoundingClientRect().width ?? 0) >
          was * 1.5,
        drawn
      );
      await page.keyboard.press("Shift+Delete");
      await page.waitForFunction(
        () =>
          !document.querySelector(
            '[data-track="track-1"] [data-slot="timeline-clip"]'
          )
      );
    },

  "KEY-035: a key the notes gave up leaves them as they are, over the piano roll too":
    async (browser) => {
      const page = await open(browser);
      const list = await openShortcuts(page);
      await list.give("Notes", "Quantize", "w");
      await list.give("Transport", "Metronome on or off", "q");
      await list.close();
      await dropFile(page, "[data-add-track]", OFF_GRID);
      const clip = page.locator('[data-slot="timeline-clip"]', {
        hasText: "Late",
      });
      await clip.locator("[data-slot=timeline-clip-header]").click();
      const view = page.locator("[data-clip-view]");
      if ((await view.getAttribute("data-open")) === null) {
        await page.locator('[data-clip-view-action="toggle"]').click();
      }
      const note = view.locator('[data-slot="piano-roll-note"]');
      await note.click();
      const start = async () => (await note.boundingBox())?.x ?? 0;
      const played = await start();
      await page.keyboard.press("q");
      await page
        .locator('button[aria-label="Metronome"][aria-pressed="true"]')
        .waitFor();
      assert((await start()) === played, "Q quantizes no more");
      await page.keyboard.press("w");
      await page.waitForFunction(
        (was) =>
          (document
            .querySelector('[data-slot="piano-roll-note"]')
            ?.getBoundingClientRect().x ?? was) < was,
        played
      );
    },

  "KEY-035: one command at a time waits for its keys, where a press gives a button no focus too":
    async (browser) => {
      const page = await open(browser);
      // As Safari does: a button pressed is not focused, what is around it is.
      await page.evaluate(() =>
        document.addEventListener("mousedown", (event) => {
          const button = (event.target as Element).closest("button");
          if (button && !event.defaultPrevented) {
            event.preventDefault();
            button.parentElement?.closest<HTMLElement>("[tabindex]")?.focus();
          }
        })
      );
      const list = await openShortcuts(page);
      const waiting = list.settings.getByRole("button", {
        name: "press the new keys",
      });
      const button = (name: string) =>
        list.settings.getByRole("button", { name: `${name}: ` });
      await button("Play or stop").click();
      await button("Go to the start").click();
      assert((await waiting.count()) === 1, "the second one alone waits");
      await page.keyboard.press("Control+Alt+k");
      await list.settings
        .getByRole("button", { name: "Reset the keys of Go to the start" })
        .waitFor();
      assert((await waiting.count()) === 0, "it was given them");
      await button("Play or stop").click();
      await waiting.waitFor();
      await button("Play or stop").click();
      assert((await waiting.count()) === 0, "pressed again, it gives up");
      await button("Play or stop").click();
      await waiting.waitFor();
      await list.settings.getByText("Press a shortcut to change it").click();
      assert((await waiting.count()) === 0, "a press elsewhere gives up");
    },

  "KEY-002 and KEY-009: Shift+Space plays, Cmd+R renames the clip selected":
    async (browser) => {
      const page = await open(browser);
      const clip = await clipWithCursor(page);
      await page.keyboard.press("Shift+Space");
      await page.getByRole("button", { name: "Stop" }).waitFor();
      await page.keyboard.press("Space");
      await page.getByRole("button", { exact: true, name: "Play" }).waitFor();
      await clip.locator("[data-slot=timeline-clip-header]").click();
      await page.keyboard.press("ControlOrMeta+r");
      await page.getByRole("textbox", { name: "Clip name" }).fill("Verse");
      await page.keyboard.press("Enter");
      await page.waitForFunction(() =>
        document
          .querySelector('[data-track="track-1"] [data-slot="timeline-clip"]')
          ?.textContent?.includes("Verse")
      );
      assert((await clipNames(page)).includes("Verse"), "the clip is named");
    },

  "KEY-035: while the settings are open, no key makes, undoes or opens anything behind them":
    async (browser) => {
      const page = await open(browser);
      const tracks = async () => (await laneIds(page)).length;
      const before = await tracks();
      await page.keyboard.press("Control+t");
      await page.waitForFunction(
        (count) => document.querySelectorAll("[data-track]").length === count,
        before + 1
      );
      const list = await openShortcuts(page);
      const loop = await loopOn(page);
      await page.keyboard.press("l");
      await page.keyboard.press("ControlOrMeta+z");
      await page.keyboard.press("Control+t");
      await page.keyboard.press("Control+t");
      await page.keyboard.press("ControlOrMeta+Shift+KeyR");
      await page.waitForTimeout(300);
      assert((await tracks()) === before + 1, "the tracks are as they were");
      assert((await loopOn(page)) === loop, "the loop too");
      assert(
        (await page.getByRole("dialog").count()) === 1,
        "the export did not open over them"
      );
      await list.close();
      await page.keyboard.press("ControlOrMeta+z");
      await page.waitForFunction(
        (count) => document.querySelectorAll("[data-track]").length === count,
        before
      );
    },

  "KEY-022: once given Shift+Tab, it switches between the clip view and the devices":
    async (browser) => {
      const page = await open(browser);
      const list = await openShortcuts(page);
      await list.give(
        "View",
        "Switch between the clip view and the devices",
        "Shift+Tab"
      );
      await list.close();
      await clipWithCursor(page);
      const shown = page.locator("[data-clip-view][data-open]");
      const was = await shown.count();
      await page.keyboard.press("Shift+Tab");
      await page.waitForFunction(
        (count) =>
          document.querySelectorAll("[data-clip-view][data-open]").length !==
          count,
        was
      );
      await page.keyboard.press("Shift+Tab");
      await page.waitForFunction(
        (count) =>
          document.querySelectorAll("[data-clip-view][data-open]").length ===
          count,
        was
      );
    },
};
