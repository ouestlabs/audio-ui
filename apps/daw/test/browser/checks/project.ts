/** The checks of docs/daw-spec/project.md. */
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

  "PRJ-006 and PRJ-007: Save writes a folder of the disk, and Open reads it again":
    async (browser) => {
      const context = await browser.newContext({
        viewport: { height: 1000, width: 1440 },
      });
      const shared = await context.newPage();
      // The system's folder picker cannot be driven: it gives a folder of the private storage, which works the same.
      await shared.addInitScript(() => {
        (
          window as unknown as {
            showDirectoryPicker: () => Promise<FileSystemDirectoryHandle>;
          }
        ).showDirectoryPicker = async () =>
          (
            await (
              await navigator.storage.getDirectory()
            ).getDirectoryHandle("picked", {
              create: true,
            })
          ).getDirectoryHandle("Song", { create: true });
      });
      const page = await open(browser, { shared });
      await dropChord(page, '[data-track="track-1"]', "Kick", 1);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Kick" })
        .waitFor();
      await page.keyboard.press("Meta+KeyS");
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
      await page.getByRole("button", { name: "More controls" }).click();
      await page.getByRole("menuitem", { name: "New project" }).click();
      await page.waitForFunction(
        () =>
          ![
            ...document.querySelectorAll("[data-slot=timeline-clip-header]"),
          ].some((header) => header.textContent?.includes("Kick"))
      );
      await page.keyboard.press("Meta+KeyO");
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Kick" })
        .waitFor({
          timeout: 15_000,
        });
    },

  "PRJ-009: New project replaces the project, and a reload keeps the new one":
    async (browser) => {
      const page = await open(browser);
      await addFromLibrary(page, "Space", "Delay");
      await page.waitForFunction(hasDelay);
      await waitSaved(page);
      await page.getByRole("button", { name: "More controls" }).click();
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
