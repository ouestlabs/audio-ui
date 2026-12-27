/** The checks of docs/daw-spec/project.md. */
import { strFromU8, unzipSync } from "fflate";
import type { Browser, Page } from "playwright-core";
import {
  addFromLibrary,
  assert,
  type Checks,
  clipNames,
  dropChord,
  laneIds,
  open,
  waitSaved,
} from "../helpers";

const HERO = await Bun.file(
  `${import.meta.dir}/../../../public/demo/hero.audioui`
).text();

const hasDelay = () =>
  document.querySelector('[role="tabpanel"]')?.textContent?.includes("Delay") ??
  false;

/** The system's folder picker cannot be driven: it gives a folder of the private storage, which works the same. */
const pickSong = () => {
  (
    window as unknown as {
      showDirectoryPicker: () => Promise<FileSystemDirectoryHandle>;
    }
  ).showDirectoryPicker = async () => {
    document.documentElement.dataset.picked = "true";
    const root = await navigator.storage.getDirectory();
    const picked = await root.getDirectoryHandle("picked", { create: true });
    return picked.getDirectoryHandle("Song", { create: true });
  };
};

/** A page whose picker gives the folder "Song", with a clip "Loop" in its project, and its disk two seconds slower to `slow` a sound. */
async function withLoop(browser: Browser, slow: "read" | "write") {
  const context = await browser.newContext({
    viewport: { height: 1000, width: 1440 },
  });
  const shared = await context.newPage();
  await shared.addInitScript(pickSong);
  await shared.addInitScript((slowed) => {
    const late = () => new Promise((resolve) => setTimeout(resolve, 2000));
    const { createWritable, getFile } = FileSystemFileHandle.prototype;
    FileSystemFileHandle.prototype.createWritable = async function write(
      options
    ) {
      if (slowed === "write" && this.name === "Loop.wav") {
        await late();
      }
      return createWritable.call(this, options);
    };
    FileSystemFileHandle.prototype.getFile = async function read() {
      if (slowed === "read" && this.name === "Loop.wav") {
        await late();
      }
      return getFile.call(this);
    };
  }, slow);
  const page = await open(browser, { shared });
  await dropChord(page, '[data-track="track-1"]', "Loop", 1);
  await loopClip(page).waitFor();
  return page;
}

const loopClip = (page: Page) =>
  page.locator("[data-slot=timeline-clip-header]", { hasText: "Loop" });

async function startNew(page: Page) {
  await page.getByRole("menuitem", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: "New project" }).click();
}

export const checks: Checks = {
  "PRJ-001: the project comes back when the page is loaded again": async (
    browser
  ) => {
    const page = await open(browser);
    await addFromLibrary(page, "Space", "Delay");
    await page.waitForFunction(hasDelay);
    await waitSaved(page);
    await page.reload();
    await page.waitForSelector("[data-track]");
    await page.waitForFunction(hasDelay);
  },

  "PRJ-001: a change made while the project is being written is said saved once it is written too":
    async (browser) => {
      const context = await browser.newContext({
        viewport: { height: 1000, width: 1440 },
      });
      const shared = await context.newPage();
      // A slow disk: each file takes a second and a half to open.
      await shared.addInitScript(() => {
        const { createWritable } = FileSystemFileHandle.prototype;
        FileSystemFileHandle.prototype.createWritable = async function slow(
          options
        ) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          return createWritable.call(this, options);
        };
      });
      const page = await open(browser, { shared });
      await waitSaved(page);
      const before = (await laneIds(page)).length;
      await page.keyboard.press("Control+t");
      // Past the wait before a save: it is being written.
      await page.waitForTimeout(1200);
      await page.keyboard.press("Control+t");
      await waitSaved(page);
      await page.reload();
      await page.waitForSelector("[data-track]");
      const after = (await laneIds(page)).length;
      assert(
        after === before + 2,
        `${after - before} of the two tracks came back`
      );
    },

  "PRJ-001 and MIX-020: a folded group comes back with the tracks in it":
    async (browser) => {
      const page = await open(browser);
      const name = (track: string) =>
        page.locator("[data-track-label]", { hasText: track });
      await name("1 MIDI").click();
      await name("2 MIDI").click({ modifiers: ["Shift"] });
      await page.keyboard.press("ControlOrMeta+g");
      await page.getByRole("button", { name: "Fold Group 1" }).click();
      await name("1 MIDI").waitFor({ state: "detached" });
      await waitSaved(page);
      await page.reload();
      await page.waitForSelector("[data-track]");
      await page.getByRole("button", { name: "Fold Group 1" }).click();
      await name("1 MIDI").waitFor();
      const labels = await page.locator("[data-track-label]").allTextContents();
      assert(
        labels.slice(0, 4).join() === "Group 1,1 MIDI,2 MIDI,3 Audio",
        `unfolded, the tracks are ${labels.join(", ")}`
      );
    },

  "PRJ-006 and PRJ-007: Save writes a folder of the disk, and Open reads it again":
    async (browser) => {
      const context = await browser.newContext({
        viewport: { height: 1000, width: 1440 },
      });
      const shared = await context.newPage();
      await shared.addInitScript(pickSong);
      const page = await open(browser, { shared });
      await dropChord(page, '[data-track="track-1"]', "Kick", 1);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Kick" })
        .waitFor();
      await page.keyboard.press("ControlOrMeta+KeyS");
      await page.getByText("Saved to Song.").waitFor({ timeout: 15_000 });
      const folder = await page.evaluate(async () => {
        const song = await (
          await (
            await navigator.storage.getDirectory()
          ).getDirectoryHandle("picked")
        ).getDirectoryHandle("Song");
        const document = JSON.parse(
          await (
            await (await song.getFileHandle("Song.audioui")).getFile()
          ).text()
        ) as { format: string; version: number };
        return {
          files: await Array.fromAsync(
            (await song.getDirectoryHandle("Samples")).keys()
          ),
          format: document.format,
          version: document.version,
        };
      });
      assert(
        folder.format === "audio-ui-daw" && folder.version === 2,
        `the document is ${folder.format} ${folder.version}`
      );
      assert(
        folder.files.includes("Kick.wav"),
        `the samples are ${folder.files.join(", ")}`
      );
      await page.getByRole("menuitem", { name: "File", exact: true }).click();
      await page.getByRole("menuitem", { name: "New project" }).click();
      await page.waitForFunction(
        () =>
          ![
            ...document.querySelectorAll("[data-slot=timeline-clip-header]"),
          ].some((header) => header.textContent?.includes("Kick"))
      );
      await page.keyboard.press("ControlOrMeta+KeyO");
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Kick" })
        .waitFor({
          timeout: 15_000,
        });
    },

  "PRJ-007 and PRJ-009: New project asked while a folder is being opened is the one shown":
    async (browser) => {
      const page = await withLoop(browser, "read");
      await page.keyboard.press("ControlOrMeta+KeyS");
      await page.getByText("Saved to Song.").waitFor({ timeout: 15_000 });
      await startNew(page);
      await loopClip(page).waitFor({ state: "detached" });
      await page.keyboard.press("ControlOrMeta+KeyO");
      const said = page.getByText("Opening Song…");
      await said.waitFor();
      await startNew(page);
      await said.waitFor({ state: "detached" });
      // Long enough for the folder to be read.
      await page.waitForTimeout(3500);
      assert((await loopClip(page).count()) === 0, "the new project is kept");
      await page.keyboard.press("ControlOrMeta+KeyO");
      await loopClip(page).waitFor({ timeout: 15_000 });
      await said.waitFor({ state: "detached" });
    },

  "PRJ-009: New project asked while the last one is saved to its folder does not belong to it":
    async (browser) => {
      const page = await withLoop(browser, "write");
      await page.keyboard.press("ControlOrMeta+KeyS");
      await page.waitForTimeout(300);
      await startNew(page);
      await loopClip(page).waitFor({ state: "detached" });
      await page.getByText("Saved to Song.").waitFor({ timeout: 15_000 });
      await waitSaved(page);
      await page.reload();
      await page.waitForSelector("[data-track]");
      await page.keyboard.press("ControlOrMeta+KeyS");
      await page.getByText("Saved to Song.").waitFor({ timeout: 15_000 });
      assert(
        await page.evaluate(
          () => document.documentElement.dataset.picked === "true"
        ),
        "the first save after a reload asks for a folder"
      );
    },

  "PRJ-008: a project goes out as a .dawproject file with its sounds, and comes back in from it":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, "[data-add-track]", "Exported take", 2);
      await page
        .locator("[data-slot=timeline-clip-header]", {
          hasText: "Exported take",
        })
        .waitFor();
      const lanes = (await laneIds(page)).length;
      const download = page.waitForEvent("download", { timeout: 30_000 });
      await page.getByRole("menuitem", { name: "File", exact: true }).click();
      await page.getByRole("menuitem", { name: "Export DAWproject…" }).click();
      const saved = await (await download).path();
      const bytes = new Uint8Array(await Bun.file(saved).arrayBuffer());
      const entries = unzipSync(bytes);
      const xml: Uint8Array | undefined = entries["project.xml"];
      const project = xml ? strFromU8(xml) : "";
      assert(
        project.includes('name="Exported take"') &&
          "audio/Exported take.wav" in entries,
        `the archive holds ${Object.keys(entries).join(", ")}`
      );
      await page
        .locator('input[type="file"][accept=".dawproject"]')
        .setInputFiles({
          buffer: Buffer.from(bytes),
          mimeType: "application/zip",
          name: "arrangement.dawproject",
        });
      await page
        .getByText("Opened arrangement.dawproject")
        .first()
        .waitFor({ timeout: 15_000 });
      await page
        .locator("[data-slot=timeline-clip-header]", {
          hasText: "Exported take",
        })
        .waitFor();
      assert((await laneIds(page)).length === lanes, "every track comes back");
    },

  "PRJ-009: New project replaces the project, and a reload keeps the new one":
    async (browser) => {
      const page = await open(browser);
      await addFromLibrary(page, "Space", "Delay");
      await page.waitForFunction(hasDelay);
      await waitSaved(page);
      await page.getByRole("menuitem", { name: "File", exact: true }).click();
      await page.getByRole("menuitem", { name: "New project" }).click();
      await page.waitForFunction(
        () =>
          !(
            document
              .querySelector('[role="tabpanel"]')
              ?.textContent?.includes("Delay") ?? false
          )
      );
      await waitSaved(page);
      await page.reload();
      await page.waitForSelector("[data-track]");
      await page.getByText("Pocket Synth", { exact: true }).first().waitFor();
      assert(
        !(await page.evaluate(hasDelay)),
        "the new project is the one kept"
      );
    },

  "PRJ-009: New project asked while the last one is being written is the one kept":
    async (browser) => {
      const context = await browser.newContext({
        viewport: { height: 1000, width: 1440 },
      });
      const shared = await context.newPage();
      // A slow disk: a sound takes two seconds to write.
      await shared.addInitScript(() => {
        const { write } = FileSystemWritableFileStream.prototype;
        FileSystemWritableFileStream.prototype.write = async function slow(
          data
        ) {
          if (data instanceof Float32Array) {
            await new Promise((resolve) => setTimeout(resolve, 2000));
          }
          return write.call(this, data);
        };
      });
      const page = await open(browser, { shared });
      await waitSaved(page);
      await dropChord(page, '[data-track="track-1"]', "Loop", 4);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Loop" })
        .waitFor();
      // Past the wait before a save: its sound is being written.
      await page.waitForTimeout(1200);
      await page.getByRole("menuitem", { name: "File", exact: true }).click();
      await page.getByRole("menuitem", { name: "New project" }).click();
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Loop" })
        .waitFor({ state: "detached" });
      await waitSaved(page);
      // Long enough for what the first one was writing to be written.
      await page.waitForTimeout(3000);
      await page.reload();
      await page.waitForSelector("[data-track]");
      await page.waitForTimeout(500);
      assert(
        !(await clipNames(page)).includes("Loop"),
        "the first project did not come back over it"
      );
    },

  "PRJ-011: a project of the previous version opens with its tracks, clips and tempo":
    async (browser) => {
      const page = await open(browser, { song: HERO });
      const lanes = await laneIds(page);
      assert(
        JSON.stringify(lanes) ===
          JSON.stringify(["drums", "bass", "organ", "lead", "pad", "return-1"]),
        `the lanes are ${lanes.join(", ")}`
      );
      const clips = await clipNames(page);
      assert(clips.length === 10, `${clips.length} clips show`);
      const tempo = await page
        .locator('input[aria-label="Tempo"]')
        .inputValue();
      assert(tempo.startsWith("80"), `the tempo is ${tempo}`);
    },
};
