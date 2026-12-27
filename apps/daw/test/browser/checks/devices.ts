/** The checks of docs/daw-spec/devices.md. */
import type { Page } from "playwright-core";
import {
  addFromLibrary,
  assert,
  type Checks,
  clipNames,
  deviceNames,
  deviceSlot,
  deviceWindow,
  dropChord,
  laneIds,
  mainReaches,
  open,
  showDevices,
  songWith,
  waitSaved,
} from "../helpers";

const NAMES = ["Pocket Synth", "Delay", "Reverb", "Utility", "Rack"];

const SYNTH = {
  device: "audioui.pocket-synth",
  id: "synth",
  instrument: true,
  state: { volume: 0.5 },
};
const DELAY = { device: "audioui.delay", id: "delay", state: {} };
const UTILITY = { device: "audioui.utility", id: "utility", state: {} };
const REVERB = { device: "audioui.reverb", id: "reverb", state: {} };
/** Eight macros at rest. */
const macros = Array.from({ length: 8 }, () => ({ mappings: [], value: 0 }));
/** A rack of the kind `device`, over `chains`. */
const rackOf = (device: string, chains: readonly unknown[]) => ({
  device,
  id: "rack",
  instrument: device !== "audioui.rack",
  rack: { chains, macros },
  state: {},
});
/** An effect rack with one empty chain. */
const RACK = rackOf("audioui.rack", [
  { devices: [], id: "chain-1", name: "Chain 1" },
]);

/** Waits until the track's own chain holds the devices named, in that order. */
async function chainIs(page: Page, wanted: string) {
  const settled = async (left: number): Promise<string> => {
    const now = (await deviceNames(page, NAMES)).join(", ");
    if (now === wanted || left === 0) {
      return now;
    }
    await page.waitForTimeout(50);
    return settled(left - 1);
  };
  const now = await settled(40);
  assert(now === wanted, `the chain reads "${now}", not "${wanted}"`);
}

/** The device's name in its title bar, in the chain or in its window: clear of its buttons. */
async function titleOf(page: Page, name: string) {
  const title = await deviceSlot(page, name)
    .or(deviceWindow(page, name))
    .locator('[data-slot="device-header"]')
    .getByText(name, { exact: true })
    .first()
    .boundingBox();
  assert(title, `${name} has a title bar`);
  return { x: title.x + title.width / 2, y: title.y + title.height / 2 };
}

/** The device's window shows the whole device, inside the page. */
async function wholeOnPage(page: Page, name: string) {
  const said = await deviceWindow(page, name).evaluate((own) => {
    const frame = own.getBoundingClientRect();
    const face = own.firstElementChild?.getBoundingClientRect();
    const inside =
      frame.left >= 0 &&
      frame.top >= 0 &&
      frame.right <= window.innerWidth &&
      frame.bottom <= window.innerHeight;
    const whole =
      face &&
      face.height > 100 &&
      face.height <= frame.height + 1 &&
      face.width <= frame.width + 1;
    return inside && whole
      ? ""
      : `${frame.width} by ${frame.height} at ${frame.left}, ${frame.top}, for ${face?.width} by ${face?.height}`;
  });
  assert(said === "", `the window of ${name} is ${said}`);
}

const undo = (page: Page) =>
  page.getByRole("button", { exact: true, name: "Undo" }).click();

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

  "DEV-004: a device dragged by its title bar shows where it lands, Escape puts it back, and its keys move and remove it":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({ "track-3": [SYNTH, DELAY, REVERB] }),
      });
      await showDevices(page, "1 MIDI");
      await chainIs(page, "Pocket Synth, Delay, Reverb");
      const carry = async () => {
        const from = await titleOf(page, "Reverb");
        const delay = await deviceSlot(page, "Delay").boundingBox();
        assert(delay, "the delay is drawn");
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(from.x - 40, from.y, { steps: 4 });
        await page.mouse.move(delay.x + 20, from.y, { steps: 10 });
        await page
          .locator('[data-slot="device-chain-ghost"]', { hasText: "Reverb" })
          .waitFor();
      };
      await carry();
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await page
        .locator('[data-slot="device-chain-ghost"]')
        .waitFor({ state: "detached" });
      await chainIs(page, "Pocket Synth, Delay, Reverb");
      await carry();
      await page.mouse.up();
      await chainIs(page, "Pocket Synth, Reverb, Delay");
      await undo(page);
      await chainIs(page, "Pocket Synth, Delay, Reverb");
      await page.getByRole("button", { name: "Fold Reverb" }).focus();
      await page.keyboard.press("ArrowLeft");
      await chainIs(page, "Pocket Synth, Reverb, Delay");
      await page.keyboard.press("Delete");
      await chainIs(page, "Pocket Synth, Delay");
      await undo(page);
      await chainIs(page, "Pocket Synth, Reverb, Delay");
    },

  "DEV-004: a device held from the library over a rack lights the rack's chain, not the track's, and goes in it":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({ "track-3": [SYNTH, DELAY, RACK] }),
      });
      await showDevices(page, "1 MIDI");
      await chainIs(page, "Pocket Synth, Delay, Rack");
      const inner = deviceSlot(page, "Rack").locator(
        '[data-slot="device-chain"]'
      );
      await page
        .getByRole("button", { exact: true, name: "Space" })
        .first()
        .click();
      await page.getByRole("option", { name: "Reverb" }).first().hover();
      await page.mouse.down();
      const over = await titleOf(page, "Rack");
      // A native drag takes a first move to start, and shows over what the next ones reach.
      await page.mouse.move(over.x, over.y, { steps: 6 });
      await page.mouse.move(over.x + 4, over.y + 2, { steps: 3 });
      await inner.and(page.locator("[data-over]")).waitFor();
      assert(
        (await page
          .locator('[data-slot="device-chain"][data-over]')
          .count()) === 1,
        "one chain alone is lit"
      );
      await page.mouse.up();
      await inner.locator('[aria-label="Reverb"]').first().waitFor();
      assert(
        (await deviceSlot(page, "Reverb").count()) === 1,
        "the track's own chain takes none"
      );
    },

  "DEV-004: a device dragged by its title bar over a rack goes in its chain, and out of it onto the track's, each one step of undo":
    async (browser) => {
      // Short enough for the rack to stay in the chain with it.
      const page = await open(browser, {
        song: songWith({ "track-3": [SYNTH, UTILITY, RACK] }),
      });
      await showDevices(page, "1 MIDI");
      await chainIs(page, "Pocket Synth, Utility, Rack");
      const inner = deviceSlot(page, "Rack").locator(
        '[data-slot="device-chain"]'
      );
      // Where it goes is measured once the device is lifted, the others closed up behind it.
      const carry = async (
        name: string,
        to: () => Promise<{ x: number; y: number }>
      ) => {
        const from = await titleOf(page, name);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(from.x + 40, from.y, { steps: 4 });
        await page
          .locator('[data-slot="device-chain-ghost"]', { hasText: name })
          .waitFor();
        const there = await to();
        await page.mouse.move(there.x, there.y, { steps: 10 });
        await page
          .locator('[data-slot="device-chain-ghost"]', { hasText: name })
          .waitFor();
        await page.mouse.up();
      };
      // The names read in the page's order, a rack's devices after it.
      const inRack = (here: boolean) =>
        inner
          .locator('[aria-label="Utility"]')
          .first()
          .waitFor({ state: here ? "attached" : "detached" });
      await carry("Utility", () => titleOf(page, "Rack"));
      await chainIs(page, "Pocket Synth, Rack, Utility");
      await inRack(true);
      await carry("Utility", async () => {
        const synth = await deviceSlot(page, "Pocket Synth").boundingBox();
        assert(synth, "the synth is drawn");
        return { x: synth.x + synth.width - 8, y: synth.y + synth.height / 2 };
      });
      await chainIs(page, "Pocket Synth, Utility, Rack");
      await inRack(false);
      await undo(page);
      await chainIs(page, "Pocket Synth, Rack, Utility");
      await inRack(true);
      await undo(page);
      await chainIs(page, "Pocket Synth, Utility, Rack");
      await inRack(false);
    },

  "DEV-004: a press on a device's title bar selects it, and Delete or Backspace removes it alone, in the chain, in a rack or in its window":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({
          "track-3": [
            SYNTH,
            DELAY,
            rackOf("audioui.rack", [
              { devices: [UTILITY], id: "chain-1", name: "Chain 1" },
            ]),
          ],
        }),
      });
      await showDevices(page, "1 MIDI");
      await chainIs(page, "Pocket Synth, Delay, Rack, Utility");
      const lanes = (await laneIds(page)).length;
      // A clip picked before the device stays.
      await dropChord(page, '[data-track="track-1"]', "chord", 30);
      const clip = page.locator("[data-slot=timeline-clip-header]").first();
      await clip.click();
      await showDevices(page, "1 MIDI");
      const press = async (name: string) => {
        const title = await titleOf(page, name);
        await page.mouse.click(title.x, title.y);
      };
      const selected = (name: string) =>
        page
          .locator(
            `:is([data-slot="device-chain-slot"], [data-slot="device-window"])[aria-label="${name}"]:focus`
          )
          .waitFor();
      // Pressed, it stays open and is outlined.
      await press("Delay");
      await selected("Delay");
      const outline = await deviceSlot(page, "Delay").evaluate(
        (slot) => getComputedStyle(slot).outlineStyle
      );
      assert(outline === "solid", `its outline is ${outline}`);
      await page.getByRole("button", { name: "Fold Delay" }).waitFor();
      // A knob turned has the keys: Delete there is the knob's.
      const feedback = deviceSlot(page, "Delay").getByRole("slider", {
        exact: true,
        name: "Feedback",
      });
      await feedback.focus();
      await page.keyboard.press("Delete");
      await chainIs(page, "Pocket Synth, Delay, Rack, Utility");
      // So are the keys typed in a field.
      await press("Delay");
      await page.getByRole("searchbox").first().fill("ab");
      await page.keyboard.press("Backspace");
      await chainIs(page, "Pocket Synth, Delay, Rack, Utility");
      await page.getByRole("searchbox").first().fill("");
      await press("Delay");
      await page.keyboard.press("Delete");
      await chainIs(page, "Pocket Synth, Rack, Utility");
      // The one that takes its place is selected.
      await selected("Rack");
      await undo(page);
      await chainIs(page, "Pocket Synth, Delay, Rack, Utility");
      // In a rack, the device goes and the rack stays.
      await press("Utility");
      await selected("Utility");
      await page.keyboard.press("Backspace");
      await chainIs(page, "Pocket Synth, Delay, Rack");
      await undo(page);
      await chainIs(page, "Pocket Synth, Delay, Rack, Utility");
      // A clip pressed after a device has the keys.
      await press("Rack");
      await clip.click();
      await page.keyboard.press("Delete");
      await clip.waitFor({ state: "detached" });
      await undo(page);
      await clip.waitFor();
      await showDevices(page, "1 MIDI");
      await chainIs(page, "Pocket Synth, Delay, Rack, Utility");
      // In its window, the same.
      await page
        .getByRole("button", { name: "Open Delay in a window" })
        .click();
      await deviceWindow(page, "Delay").waitFor();
      await press("Delay");
      await selected("Delay");
      await page.keyboard.press("Delete");
      await deviceWindow(page, "Delay").waitFor({ state: "detached" });
      await chainIs(page, "Pocket Synth, Rack, Utility");
      await undo(page);
      await deviceWindow(page, "Delay").waitFor();
      assert(
        (await clipNames(page)).length === 1 &&
          (await laneIds(page)).length === lanes,
        "no clip and no track went with it"
      );
    },

  "DEV-006: a double-click on a device's title bar folds it, its on square keeping its place, a press on the strip opens it, and a drag folds nothing":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({ "track-3": [SYNTH, DELAY, REVERB] }),
      });
      await showDevices(page, "1 MIDI");
      const delay = deviceSlot(page, "Delay");
      await delay
        .getByRole("slider", { exact: true, name: "Feedback" })
        .waitFor();
      const square = async (name: string) => {
        const slot = await delay.boundingBox();
        const own = await delay
          .getByRole("button", { exact: true, name })
          .boundingBox();
        assert(slot && own, "the device has its on square");
        return [own.x - slot.x, own.y - slot.y, own.width, own.height];
      };
      const opened = await square("On");
      const title = await titleOf(page, "Delay");
      await page.mouse.dblclick(title.x, title.y);
      await page.getByRole("button", { name: "Unfold Delay" }).waitFor();
      const folded = await square("Delay on");
      assert(
        opened.every(
          (each, index) => Math.abs(each - (folded[index] ?? 0)) <= 2
        ),
        `the on square went from ${opened.join(", ")} to ${folded.join(", ")}`
      );
      const strip = await delay.boundingBox();
      assert(
        strip && strip.width < 48,
        `folded, it is ${strip?.width} px wide`
      );
      // Dragged, the strip moves and stays folded.
      const reverb = await deviceSlot(page, "Reverb").boundingBox();
      assert(reverb, "the reverb is drawn");
      const middle = {
        x: strip.x + strip.width / 2,
        y: strip.y + strip.height / 2,
      };
      await page.mouse.move(middle.x, middle.y);
      await page.mouse.down();
      await page.mouse.move(middle.x + 20, middle.y, { steps: 4 });
      await page.mouse.move(reverb.x + reverb.width - 10, middle.y, {
        steps: 10,
      });
      await page.mouse.up();
      await chainIs(page, "Pocket Synth, Reverb, Delay");
      await page.getByRole("button", { name: "Unfold Delay" }).waitFor();
      const there = await delay.boundingBox();
      assert(there, "the strip is there");
      await page.mouse.click(there.x + 16, there.y + there.height / 2);
      await page.getByRole("button", { name: "Fold Delay" }).waitFor();
    },

  "DEV-016: a device goes in its own window, stays over the clip, the mixer and the panel folded, and comes back in the chain":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({ "track-3": [SYNTH, DELAY] }),
      });
      await showDevices(page, "1 MIDI");
      const own = deviceWindow(page, "Delay");
      await page
        .getByRole("button", { name: "Open Delay in a window" })
        .click();
      await own.waitFor();
      await wholeOnPage(page, "Delay");
      // Moved by its title bar, then by the keys.
      const before = await own.boundingBox();
      const title = await titleOf(page, "Delay");
      await page.mouse.move(title.x, title.y);
      await page.mouse.down();
      await page.mouse.move(title.x + 60, title.y + 40, { steps: 6 });
      await page.mouse.up();
      await own.getByRole("button", { name: "Put Delay back" }).focus();
      await page.keyboard.press("ArrowRight");
      const moved = await own.boundingBox();
      assert(
        before &&
          moved &&
          moved.x - before.x === 76 &&
          moved.y - before.y === 40,
        `the window went from ${before?.x}, ${before?.y} to ${moved?.x}, ${moved?.y}`
      );
      // Its knobs turn there.
      const feedback = own.getByRole("slider", {
        exact: true,
        name: "Feedback",
      });
      const was = await feedback.getAttribute("aria-valuetext");
      await feedback.focus();
      await page.keyboard.press("ArrowUp");
      assert(
        (await feedback.getAttribute("aria-valuetext")) !== was,
        "its knob turns"
      );
      await page.getByRole("tab", { name: "Clip" }).click();
      await own.waitFor();
      await page.getByRole("tab", { name: "Mixer" }).click();
      await own.waitFor();
      await page.getByRole("button", { name: "Fold the panel" }).click();
      await own.waitFor();
      // Another track has its own; a reload brings it back where it was.
      await page.locator("[data-track-label]", { hasText: "3 Audio" }).click();
      await own.waitFor({ state: "detached" });
      await page.locator("[data-track-label]", { hasText: "1 MIDI" }).click();
      await own.waitFor();
      await waitSaved(page);
      await page.reload();
      await page.locator("[data-track-label]", { hasText: "1 MIDI" }).click();
      await own.waitFor();
      const back = await own.boundingBox();
      assert(
        back?.x === moved.x && back.y === moved.y,
        `it comes back at ${back?.x}, ${back?.y}`
      );
      await page.getByRole("tab", { name: "Devices" }).click();
      await own.getByRole("button", { name: "Put Delay back" }).click();
      await own.waitFor({ state: "detached" });
      await deviceSlot(page, "Delay")
        .getByRole("slider", { exact: true, name: "Feedback" })
        .waitFor();
    },

  "DEV-016: on a page too short for a device, it opens whole in its window, drawn smaller than its size if it must be":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({ "track-3": [SYNTH, DELAY] }),
      });
      await page.setViewportSize({ height: 560, width: 1280 });
      await showDevices(page, "1 MIDI");
      await page
        .getByRole("button", { name: "Open Delay in a window" })
        .click();
      await wholeOnPage(page, "Delay");
      for (const [width, height] of [
        [900, 330],
        [420, 700],
        [1440, 1000],
      ] as const) {
        // biome-ignore lint/performance/noAwaitInLoops: one size after the other, as a page is resized.
        await page.setViewportSize({ height, width });
        await page.waitForTimeout(200);
        await wholeOnPage(page, "Delay");
      }
      // The page tall enough again, the others are back in the chain by themselves.
      await deviceSlot(page, "Pocket Synth")
        .locator('[data-slot="device-header"]')
        .waitFor();
    },

  "DEV-016: a rack given a device it is too short for goes in its window, whole, and a device of it is dragged back to the chain":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({ "track-3": [SYNTH, DELAY, RACK] }),
      });
      await showDevices(page, "1 MIDI");
      const own = deviceWindow(page, "Rack");
      const carry = async (to: { x: number; y: number }) => {
        const from = await titleOf(page, "Delay");
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(from.x + 30, from.y, { steps: 4 });
        await page.mouse.move(to.x, to.y, { steps: 10 });
        await page.mouse.up();
      };
      await carry(await titleOf(page, "Rack"));
      await own.getByText("Delay", { exact: true }).first().waitFor();
      await wholeOnPage(page, "Rack");
      await chainIs(page, "Pocket Synth, Rack");
      const synth = await deviceSlot(page, "Pocket Synth").boundingBox();
      assert(synth, "the synth is drawn");
      await carry({
        x: synth.x + synth.width - 8,
        y: synth.y + synth.height - 20,
      });
      await chainIs(page, "Pocket Synth, Delay, Rack");
      await undo(page);
      await chainIs(page, "Pocket Synth, Rack");
    },

  "DEV-010: Rack, at the end of a track's chain, puts an empty rack there, one step of undo":
    async (browser) => {
      const page = await open(browser);
      await showDevices(page, "3 Audio");
      const add = page
        .getByRole("tabpanel", { name: "Devices" })
        .getByRole("button", { exact: true, name: "Rack" });
      await page
        .getByText("Drag a device from the library here, or start with a rack.")
        .waitFor();
      await add.click();
      const rack = deviceSlot(page, "Rack");
      await rack.getByRole("button", { exact: true, name: "Macros" }).waitFor();
      await page.waitForFunction(
        () =>
          document.querySelectorAll('ul[aria-label="Chains"] > li').length === 1
      );
      assert(
        await add.isVisible(),
        "Rack closes the chain once it has devices"
      );
      await page.keyboard.press("ControlOrMeta+z");
      await rack.waitFor({ state: "detached" });
    },

  "DEV-010 and DEV-012: a rack gets a chain, mixes it, and a macro turns the parameter it is given":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({
          "track-1": [
            rackOf("audioui.rack", [
              { devices: [UTILITY], id: "chain-1", name: "Chain 1" },
            ]),
          ],
        }),
      });
      await dropChord(page, '[data-track="track-1"]', "chord", 60);
      await showDevices(page, "3 Audio");
      const rack = deviceSlot(page, "Rack");
      await rack.getByRole("button", { name: "Add a chain" }).click();
      const chains = rack
        .getByRole("list", { name: "Chains" })
        .getByRole("listitem");
      await page.waitForFunction(
        () =>
          document.querySelectorAll('ul[aria-label="Chains"] > li').length === 2
      );
      const second = rack.getByRole("button", { name: "Solo Chain 2" });
      await second.click();
      assert(
        (await second.getAttribute("aria-pressed")) === "true",
        "the second chain is soloed"
      );
      await rack.getByRole("button", { name: "Remove Chain 2" }).click();
      await page.waitForFunction(
        () =>
          document.querySelectorAll('ul[aria-label="Chains"] > li').length === 1
      );
      assert((await chains.count()) === 1, "one chain is left");
      await rack.getByRole("button", { exact: true, name: "Chain 1" }).click();
      await rack.getByRole("button", { exact: true, name: "Macros" }).click();
      await rack.getByRole("button", { name: "Macro 1: 0 mapped" }).click();
      await page.getByRole("menuitem", { name: "Map a parameter" }).hover();
      await page.getByRole("menuitem", { exact: true, name: "Gain" }).click();
      await rack.getByRole("button", { name: "Macro 1: 1 mapped" }).waitFor();
      // The macro at 0 puts the gain at the bottom of its travel, 35 dB down, and at 1 at its top.
      await page.getByRole("button", { exact: true, name: "Play" }).click();
      const sounds = async (key: string, db: number, under: boolean) => {
        await rack.getByRole("slider", { name: "Macro 1" }).press(key);
        await page.getByRole("tab", { name: "Mixer" }).click();
        await mainReaches(page, db, under);
      };
      await sounds("End", -20, false);
      // The rack comes back with its macros folded once the mixer took its place.
      await rack.waitFor({ state: "detached" });
      await page.getByRole("tab", { name: "Devices" }).click();
      await rack.getByRole("button", { exact: true, name: "Macros" }).click();
      await sounds("Home", -35, true);
    },

  "DEV-013: a drum rack's pad plays when it is struck, and a voice picked on an empty pad makes one, which stays with the project":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({
          "track-3": [
            rackOf("audioui.drum-rack", [
              {
                devices: [],
                id: "kick",
                name: "Kick",
                pad: {
                  note: 36,
                  sound: { decay: 1.5, kind: "synth", tune: 0, voice: "kick" },
                },
              },
            ]),
          ],
        }),
      });
      await showDevices(page, "1 MIDI");
      const rack = deviceSlot(page, "Drum rack");
      const pad = (name: string) =>
        rack.getByRole("button", { exact: true, name });
      await pad("Empty D2").click();
      await rack
        .getByRole("group", { name: "Pad D2" })
        .getByRole("button", { exact: true, name: "Snare" })
        .click();
      await pad("Snare D2").waitFor();
      await waitSaved(page);
      await open(browser, { shared: page });
      await showDevices(page, "1 MIDI");
      await pad("Snare D2").waitFor();
      await pad("Kick C2").click();
      await page.getByRole("tab", { name: "Mixer" }).click();
      await mainReaches(page, -50);
    },

  "DEV-013: a recording dropped on an empty pad fills it, plays when it is struck, and is kept with the project, one step of undo":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({ "track-3": [rackOf("audioui.drum-rack", [])] }),
      });
      await showDevices(page, "1 MIDI");
      const rack = deviceSlot(page, "Drum rack");
      const pad = (name: string) =>
        rack.getByRole("button", { exact: true, name });
      await pad("Empty D2").waitFor();
      await dropChord(
        page,
        '[data-slot="device-chain-slot"][aria-label="Drum rack"] [aria-label="Empty D2"]',
        "hit",
        1
      );
      await pad("hit D2").waitFor();
      await page.keyboard.press("ControlOrMeta+z");
      await pad("Empty D2").waitFor();
      await page.keyboard.press("ControlOrMeta+Shift+z");
      await pad("hit D2").waitFor();
      await waitSaved(page);
      await open(browser, { shared: page });
      await showDevices(page, "1 MIDI");
      await pad("hit D2").click();
      await page.getByRole("tab", { name: "Mixer" }).click();
      await mainReaches(page, -50);
    },

  "DEV-014: an instrument let go on a chain of an instrument rack takes the place of the one at its head":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({
          "track-3": [
            rackOf("audioui.instrument-rack", [
              { devices: [SYNTH, UTILITY], id: "chain-1", name: "Chain 1" },
            ]),
          ],
        }),
      });
      await showDevices(page, "1 MIDI");
      // The organ is taller than the synth: the rack may go in its window with it.
      const inner = deviceSlot(page, "Instrument rack")
        .or(deviceWindow(page, "Instrument rack"))
        .locator('[data-slot="device-chain"]');
      await inner.locator('[aria-label="Utility"]').first().waitFor();
      await page
        .getByRole("searchbox", { name: "Search the devices" })
        .or(page.getByLabel("Search the devices"))
        .first()
        .fill("Organ");
      await page
        .getByRole("option", { name: "Organ" })
        .first()
        .dragTo(inner.locator('[aria-label="Utility"]').first());
      await inner
        .locator('[data-slot="device-chain-slot"][aria-label="Organ"]')
        .waitFor();
      const held = await inner
        .locator('[data-slot="device-chain-slot"]')
        .evaluateAll((slots) =>
          slots.map((slot) => slot.getAttribute("aria-label"))
        );
      assert(
        held.join() === "Organ,Utility",
        `the chain holds ${held.join(", ")}`
      );
    },

  "DEV-015: an instrument rack's Zones switch shows each chain's keys and velocities, and a key moved sets its zone":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({
          "track-3": [
            rackOf("audioui.instrument-rack", [
              {
                devices: [SYNTH],
                id: "low",
                name: "Low",
                zone: { keys: [0, 59], velocity: [0, 1] },
              },
              {
                devices: [{ ...SYNTH, id: "synth-2" }],
                id: "high",
                name: "High",
              },
            ]),
          ],
        }),
      });
      await showDevices(page, "1 MIDI");
      const rack = deviceSlot(page, "Instrument rack");
      await rack.getByRole("button", { exact: true, name: "Zones" }).click();
      const zones = rack
        .getByRole("list", { name: "Zones" })
        .getByRole("listitem");
      const said = async (index: number) =>
        (await zones.nth(index).textContent()) ?? "";
      assert(
        (await said(0)).includes("C-1 to B3") &&
          (await said(1)).includes("C-1 to G9"),
        `the zones read ${await said(0)} and ${await said(1)}`
      );
      await rack
        .getByRole("group", { name: "Low keys" })
        .getByRole("slider")
        .last()
        .press("ArrowRight");
      await page.waitForFunction(() =>
        document
          .querySelector('ul[aria-label="Zones"] > li')
          ?.textContent?.includes("C-1 to C4")
      );
      await undo(page);
      await page.waitForFunction(() =>
        document
          .querySelector('ul[aria-label="Zones"] > li')
          ?.textContent?.includes("C-1 to B3")
      );
    },
};
