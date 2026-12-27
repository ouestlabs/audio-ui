/** The checks of docs/daw-spec/export.md. */
import { assert, type Checks, dropChord, open, selectTime } from "../helpers";

/** The test project lasts as long as the previous version saved it, in seconds at its tempo. */
const FIXTURE = (await Bun.file(
  `${import.meta.dir}/../fixture.audioui`
).json()) as {
  doc: { duration: number };
};

/** The loudness and the true peak an export's notice says. */
const LUFS = /(-?[\d.]+) LUFS/;
const TRUE_PEAK = /(-?[\d.]+) dBTP/;

export const checks: Checks = {
  "EXP-002 and EXP-003: a stretch selected exports as a WAV file of that stretch":
    async (browser) => {
      const page = await open(browser);
      await selectTime(page, "return-1", 40);
      const share = await page.evaluate(() => {
        const lane = document
          .querySelector('[data-track="return-1"]')
          ?.getBoundingClientRect();
        const stretch = document
          .querySelector("[data-slot=timeline-time-selection]")
          ?.getBoundingClientRect();
        return lane && stretch ? stretch.width / lane.width : 0;
      });
      await page.keyboard.press("ControlOrMeta+Shift+KeyR");
      const downloaded = page.waitForEvent("download", { timeout: 60_000 });
      await page
        .locator('[data-slot="dialog-footer"] button', { hasText: "Export" })
        .click();
      const file = await downloaded;
      const bytes = new Uint8Array(
        await Bun.file((await file.path()) ?? "").arrayBuffer()
      );
      const view = new DataView(bytes.buffer);
      const text = (from: number, to: number) =>
        String.fromCharCode(...bytes.slice(from, to));
      assert(
        text(0, 4) === "RIFF" && text(8, 12) === "WAVE",
        "it is a WAV file"
      );
      const channels = view.getUint16(22, true);
      const rate = view.getUint32(24, true);
      const bits = view.getUint16(34, true);
      assert(
        channels === 2 && bits === 24,
        `it is ${channels} channels of ${bits} bits`
      );
      const seconds = (bytes.length - 44) / (channels * (bits / 8) * rate);
      const wanted = share * FIXTURE.doc.duration;
      assert(
        Math.abs(seconds - wanted) < Math.max(0.5, wanted * 0.25),
        `it lasts ${seconds.toFixed(2)} s, the stretch ${wanted.toFixed(2)} s`
      );
    },

  "EXP-008: an export says how far it is, and Cancel ends it with no file":
    async (browser) => {
      const page = await open(browser);
      let downloads = 0;
      page.on("download", () => {
        downloads += 1;
      });
      await page.keyboard.press("ControlOrMeta+Shift+KeyR");
      await page
        .locator('[data-slot="dialog-footer"] button', { hasText: "Export" })
        .click();
      await page.getByText("Exporting…").first().waitFor();
      await page
        .locator("[data-sonner-toast] button", { hasText: "Cancel" })
        .click();
      await page.getByText("Export canceled.").waitFor();
      await page.waitForTimeout(1000);
      assert(downloads === 0, "no file is written");
    },

  "EXP-008: Cancel ends an export that is being encoded too, with no file":
    async (browser) => {
      const page = await open(browser);
      let downloads = 0;
      page.on("download", () => {
        downloads += 1;
      });
      await page.keyboard.press("ControlOrMeta+Shift+KeyR");
      // An MP3 is the longest to encode.
      await page.getByRole("combobox", { name: "Format" }).click();
      await page.getByRole("option", { name: "MP3" }).click();
      await page
        .locator('[data-slot="dialog-footer"] button', { hasText: "Export" })
        .click();
      // Pressed by the page itself: the encoding of a short song is soon over.
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            const look = () => {
              const toast = [
                ...document.querySelectorAll("[data-sonner-toast]"),
              ].find((each) => each.textContent?.includes("Encoding…"));
              const cancel = toast?.querySelector("button");
              if (cancel) {
                cancel.click();
                resolve();
              } else {
                requestAnimationFrame(look);
              }
            };
            look();
          })
      );
      await page.getByText("Export canceled.").waitFor();
      await page.waitForTimeout(1000);
      assert(downloads === 0, "no file is written");
    },

  "EXP-008: the export's keys ask for no other while one runs": async (
    browser
  ) => {
    const page = await open(browser);
    await page.keyboard.press("ControlOrMeta+Shift+KeyR");
    await page
      .locator('[data-slot="dialog-footer"] button', { hasText: "Export" })
      .click();
    await page.getByText("Exporting…").first().waitFor();
    const dialog = page.getByRole("dialog", { name: "Export" });
    await dialog.waitFor({ state: "detached" });
    await page.keyboard.press("ControlOrMeta+Shift+KeyR");
    await page.waitForTimeout(500);
    assert((await dialog.count()) === 0, "its dialog stays closed");
    await page
      .locator("[data-sonner-toast] button", { hasText: "Cancel" })
      .click();
    await page.getByText("Export canceled.").waitFor();
    await page.keyboard.press("ControlOrMeta+Shift+KeyR");
    await dialog.waitFor();
  },

  "EXP-004, EXP-005 and EXP-010: normalized to -14 LUFS, a 16-bit file says how loud it came out":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "Chord", 4);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Chord" })
        .waitFor();
      await page.keyboard.press("ControlOrMeta+Shift+KeyR");
      await page.getByRole("combobox", { name: "Bit depth" }).click();
      await page.getByRole("option", { name: "16-bit" }).click();
      await page.getByRole("combobox", { name: "Normalize" }).click();
      await page.getByRole("option", { name: "-14 LUFS, streaming" }).click();
      const dither = page.getByRole("switch", { name: "Dither" });
      assert(
        (await dither.getAttribute("aria-checked")) === "true",
        "a 16-bit file is dithered by default"
      );
      const downloaded = page.waitForEvent("download", { timeout: 60_000 });
      await page
        .locator('[data-slot="dialog-footer"] button', { hasText: "Export" })
        .click();
      const file = await downloaded;
      const bytes = new Uint8Array(
        await Bun.file((await file.path()) ?? "").arrayBuffer()
      );
      const bits = new DataView(bytes.buffer).getUint16(34, true);
      assert(bits === 16, `it is ${bits} bits`);
      const notice = await page
        .locator("[data-sonner-toast]", { hasText: "LUFS" })
        .first()
        .textContent();
      const lufs = Number(LUFS.exec(notice ?? "")?.[1]);
      const peak = Number(TRUE_PEAK.exec(notice ?? "")?.[1]);
      assert(
        lufs <= -13.5 && lufs > -30 && peak <= -0.9,
        `the notice says ${notice}`
      );
      assert(!notice?.includes("Cancel"), "with nothing left to cancel");
      await page
        .locator("[data-sonner-toast]", { hasText: "LUFS" })
        .waitFor({ state: "detached" });
    },
};
