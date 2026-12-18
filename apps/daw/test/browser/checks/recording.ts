/** The checks of docs/daw-spec/recording.md. */
import type { Page } from "playwright-core";
import {
  assert,
  type Checks,
  clipsAre,
  clipsOf,
  dropChord,
  mainReaches,
  open,
} from "../helpers";

/** Switches Monitor input in the settings, and closes them. */
async function switchMonitor(page: Page) {
  await page.keyboard.press("ControlOrMeta+Shift+Comma");
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("tab", { name: "Audio" }).click();
  await settings.getByRole("switch", { name: "Monitor input" }).click();
  await page.keyboard.press("Escape");
  await settings.waitFor({ state: "hidden" });
}

/** The Record button, and whether it is on. */
const recordOf = (page: Page) =>
  page.getByRole("button", { exact: true, name: "Record" });

/** The take drawn on a track as it records. */
const TAKE = "[data-recording-take]";

export const checks: Checks = {
  "REC-001: arming a track disarms the others, unless Cmd is held, and a return has no Arm button":
    async (browser) => {
      const page = await open(browser);
      const arm = (name: string) =>
        page.getByRole("button", { name: `Arm ${name}` }).first();
      const armed = () =>
        page
          .locator(
            '[data-track-name] button[aria-label^="Arm "][aria-pressed="true"]'
          )
          .evaluateAll((buttons) =>
            buttons.map((button) => button.getAttribute("aria-label")).join()
          );
      await arm("1 MIDI").click();
      await arm("3 Audio").click();
      assert((await armed()) === "Arm 3 Audio", `armed: ${await armed()}`);
      await arm("4 Audio").click({ modifiers: ["ControlOrMeta"] });
      assert(
        (await armed()) === "Arm 3 Audio,Arm 4 Audio",
        `armed with Cmd: ${await armed()}`
      );
      assert(
        (await page.getByRole("button", { name: "Arm A Reverb" }).count()) ===
          0,
        "a return cannot be armed"
      );
    },

  "REC-004, REC-007, REC-010 and REC-011: a take is drawn as it records, lays a clip over the one under it, plays back, and goes in one undo":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "under", 20);
      await clipsAre(page, "track-1", "0+32");
      await page.getByRole("button", { name: "Arm 3 Audio" }).first().click();
      await page
        .getByRole("button", { exact: true, name: "Back to the start" })
        .click();
      await recordOf(page).click();
      const take = page.locator(`[data-track="track-1"] ${TAKE}`);
      await take.waitFor();
      const width = () =>
        take.evaluate((element) => element.getBoundingClientRect().width);
      const early = await width();
      await page.waitForTimeout(1500);
      assert((await width()) > early, "the take grows as it records");
      const drawn = await take.locator("canvas").evaluate((canvas) => {
        const { height, width: across } = canvas as HTMLCanvasElement;
        const { data } =
          (canvas as HTMLCanvasElement)
            .getContext("2d")
            ?.getImageData(0, 0, across, height) ?? {};
        return data?.some((value) => value > 0);
      });
      assert(drawn, "the take draws the sound that comes in");
      await recordOf(page).click();
      await take.waitFor({ state: "detached" });
      await page.waitForFunction(
        () =>
          document.querySelectorAll(
            '[data-track="track-1"] [data-slot="timeline-clip"]'
          ).length === 2
      );
      const [first, rest] = (await clipsOf(page, "track-1")).split(" ");
      const taken = Number(first?.split("+")[1]);
      const [from, left] = (rest ?? "").split("+").map(Number);
      assert(
        taken > 2 &&
          Math.abs((from ?? 0) - taken) < 0.02 &&
          Math.abs((from ?? 0) + (left ?? 0) - 32) < 0.02,
        `the take and what is left under it lie at ${first} ${rest}`
      );
      await page.getByRole("button", { exact: true, name: "Undo" }).click();
      await clipsAre(page, "track-1", "0+32");
      await page.getByRole("button", { exact: true, name: "Redo" }).click();
      await clipsAre(page, "track-1", `${first} ${rest}`);
    },

  "REC-004: Space ends a take Record just started, the button focused, and Space again plays without recording":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("button", { name: "Arm 3 Audio" }).first().click();
      await recordOf(page).click();
      await page.locator(TAKE).waitFor();
      await page.keyboard.press("Space");
      await page.locator(TAKE).waitFor({ state: "detached" });
      assert(
        (await recordOf(page).getAttribute("aria-pressed")) === "false",
        "Space ended the take, and Record is off"
      );
      await page.keyboard.press("Space");
      await page.getByRole("button", { exact: true, name: "Stop" }).waitFor();
      await page.waitForTimeout(500);
      assert(
        (await page.locator(TAKE).count()) === 0,
        "Space again plays, and records nothing"
      );
    },

  "REC-004: a take whose input is refused says so, and Record goes off": async (
    browser
  ) => {
    const page = await open(browser);
    // No MIDI input is allowed here, and the computer keyboard is off.
    await page.getByRole("button", { name: "Arm 1 MIDI" }).first().click();
    await recordOf(page).click();
    await page.getByText("The MIDI input did not start").waitFor();
    assert(
      (await recordOf(page).getAttribute("aria-pressed")) === "false",
      "Record is off"
    );
  },

  "REC-005: with the count-in on, the transport counts back from a bar before, and the take starts at the cursor":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("button", { name: "Arm 3 Audio" }).first().click();
      await page.getByRole("button", { exact: true, name: "Count-in" }).click();
      const says = (start: string) =>
        page.waitForFunction(
          (text) =>
            document
              .querySelector('output[aria-label="Position"]')
              ?.textContent?.startsWith(text),
          start,
          { timeout: 5000 }
        );
      await recordOf(page).click();
      await says("-1.2");
      assert(
        (await page.locator(TAKE).count()) === 0,
        "nothing is recorded while it counts"
      );
      await says("-1.4");
      await says("1.1");
      await page.locator(TAKE).waitFor();
      await page.waitForTimeout(800);
      await recordOf(page).click();
      await page.waitForFunction(
        () =>
          document.querySelectorAll(
            '[data-track="track-1"] [data-slot="timeline-clip"]'
          ).length === 1
      );
      const lies = await clipsOf(page, "track-1");
      assert(lies.startsWith("0+"), `the take lies at ${lies}`);
    },

  "REC-005: two bars picked in the transport's menu switch the count-in on, and it counts back from two bars before":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("button", { name: "Arm 3 Audio" }).first().click();
      await page.getByRole("button", { name: "More" }).click();
      await page.getByRole("menuitemradio", { name: "2 bars" }).click();
      await page.keyboard.press("Escape");
      assert(
        (await page
          .getByRole("button", { exact: true, name: "Count-in" })
          .getAttribute("aria-pressed")) === "true",
        "picked, the count-in is on"
      );
      await recordOf(page).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector('output[aria-label="Position"]')
            ?.textContent?.startsWith("-2.1"),
        undefined,
        { timeout: 5000 }
      );
      await recordOf(page).click();
    },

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

  "REC-009: MIDI overdub and record quantization are set in Edit and kept in the settings, and notes over no clip still make a take":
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
      const edit = page.getByRole("menuitem", { exact: true, name: "Edit" });
      await edit.click();
      await page
        .getByRole("menuitemcheckbox", { name: "MIDI overdub" })
        .click();
      const grids = page.getByRole("menuitem", { name: "Record quantization" });
      // A checkbox item may leave its menu open.
      if (!(await grids.isVisible())) {
        await edit.click();
      }
      await grids.hover();
      await page.getByRole("menuitemradio", { name: "1/16" }).click();
      // The menus closed, the keys go to the workstation again.
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await page.getByRole("menu").waitFor({ state: "detached" });
      await page.getByRole("button", { name: "Arm 1 MIDI" }).click();
      const lane = await page.locator("[data-track]").first().boundingBox();
      assert(lane, "the lanes are there");
      await page.mouse.click(lane.x + 600, lane.y + lane.height / 2);
      const strike = async (key: string) => {
        await page.keyboard.down(key);
        await page.waitForTimeout(120);
        await page.keyboard.up(key);
      };
      const take = page.locator("[data-slot=timeline-clip-header]", {
        hasText: "1 MIDI take",
      });
      const recordOn = recordOf(page).and(
        page.locator('[aria-pressed="true"]')
      );
      await page.keyboard.press("F9");
      await recordOn.waitFor();
      await strike("a");
      await strike("s");
      await page.waitForTimeout(600);
      await page.keyboard.press("Space");
      await take.first().waitFor();
      const takes = page.locator("[data-take-label]");
      await takes.first().waitFor();
      assert(
        (await takes.count()) === 1,
        "with no clip under it, what is played is a take"
      );
      // Kept for the next visit.
      await page.reload();
      await edit.click();
      assert(
        (await page
          .getByRole("menuitemcheckbox", { name: "MIDI overdub" })
          .getAttribute("aria-checked")) === "true",
        "overdub stays on"
      );
      await page.getByRole("menuitem", { name: "Record quantization" }).hover();
      assert(
        (await page
          .getByRole("menuitemradio", { name: "1/16" })
          .getAttribute("aria-checked")) === "true",
        "the grid stays 1/16"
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
