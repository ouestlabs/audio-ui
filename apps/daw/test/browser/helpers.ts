/** What the checks share: opening the workstation on the test project, and dropping, selecting and reading its parts. */
import type { Browser, Page } from "playwright-core";

/** One check per entry, named by its id in docs/daw-spec. */
export type Checks = Record<string, (browser: Browser) => Promise<void>>;

export const URL = process.env.DAW_URL ?? "http://localhost:3300/";

/**
 * The project every check starts on, frozen so the demo song can change: a
 * new project's two MIDI tracks, two audio tracks and two returns (ARR-009),
 * in the previous version's format, which the workstation converts: its
 * tracks are `track-3` (1 MIDI), `track-4` (2 MIDI), `track-1` (3 Audio),
 * `track-2` (4 Audio), `return-1` (A Reverb) and `return-2` (B Delay).
 */
const FIXTURE = await Bun.file(`${import.meta.dir}/fixture.audioui`).text();

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

/**
 * The workstation on a fresh profile, on the test project: or on `song` in
 * its place, a project file of the previous version.
 */
export async function open(
  browser: Browser,
  options: { shared?: Page; song?: string } = {}
) {
  const page =
    options.shared ??
    (await (
      await browser.newContext({
        acceptDownloads: true,
        viewport: { height: 1000, width: 1440 },
      })
    ).newPage());
  await page.route("**/demo/hero.audioui", (route) =>
    route.fulfill({
      body: options.song ?? FIXTURE,
      contentType: "application/json",
    })
  );
  await page.goto(URL);
  await page.waitForSelector("[data-track]", { timeout: 30_000 });
  return page;
}

/** The ids of the tracks' lanes, in their order. */
export const laneIds = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-track]")].map((lane) =>
      lane.getAttribute("data-track")
    )
  );

/** The names of the clips shown, in their order. */
export const clipNames = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-slot=timeline-clip-header]")].map(
      (header) => header.textContent?.trim()
    )
  );

/** What the engine line says the project's storage did: saved, saving, or why it cannot. */
export async function waitSaved(page: Page) {
  await page
    .locator('section[aria-label="Engine"]', { hasText: "Saved" })
    .waitFor({ timeout: 10_000 });
}

/** A WAV file of `seconds` of a chord, made in the page and dropped on `selector`, near its left edge. */
export async function dropChord(
  page: Page,
  selector: string,
  name: string,
  seconds = 2
) {
  await page.evaluate(
    ({ name: fileName, seconds: length, selector: target }) => {
      const rate = 48_000;
      const frames = rate * length;
      const data = new DataView(new ArrayBuffer(44 + frames * 4));
      const text = (at: number, value: string) => {
        for (let index = 0; index < value.length; index += 1) {
          data.setUint8(at + index, value.charCodeAt(index));
        }
      };
      text(0, "RIFF");
      data.setUint32(4, 36 + frames * 4, true);
      text(8, "WAVE");
      text(12, "fmt ");
      data.setUint32(16, 16, true);
      data.setUint16(20, 1, true);
      data.setUint16(22, 2, true);
      data.setUint32(24, rate, true);
      data.setUint32(28, rate * 4, true);
      data.setUint16(32, 4, true);
      data.setUint16(34, 16, true);
      text(36, "data");
      data.setUint32(40, frames * 4, true);
      for (let index = 0; index < frames; index += 1) {
        const time = index / rate;
        const value =
          (0.3 *
            (Math.sin(2 * Math.PI * 220 * time) +
              Math.sin(2 * Math.PI * 277.18 * time) +
              Math.sin(2 * Math.PI * 329.63 * time))) /
          3;
        data.setInt16(44 + index * 4, value * 32_767, true);
        data.setInt16(46 + index * 4, value * 32_767, true);
      }
      const file = new File([data.buffer], `${fileName}.wav`, {
        type: "audio/wav",
      });
      const element = document.querySelector(target) as HTMLElement;
      const box = element.getBoundingClientRect();
      const transfer = new DataTransfer();
      transfer.items.add(file);
      const init = {
        bubbles: true,
        cancelable: true,
        clientX: box.left + 2,
        clientY: box.top + box.height / 2,
        dataTransfer: transfer,
      };
      element.dispatchEvent(new DragEvent("dragover", init));
      element.dispatchEvent(new DragEvent("drop", init));
    },
    { name, seconds, selector }
  );
}

/** A file of `bytes` dropped on `selector`, `x` px from its left edge. */
export async function dropFile(
  page: Page,
  selector: string,
  file: { bytes: Uint8Array; name: string; type: string },
  x = 2
) {
  await page.evaluate(
    ({ at, bytes, name, target, type }) => {
      const element = document.querySelector(target) as HTMLElement;
      const box = element.getBoundingClientRect();
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], name, { type }));
      const init = {
        bubbles: true,
        cancelable: true,
        clientX: box.left + at,
        clientY: box.top + box.height / 2,
        dataTransfer: transfer,
      };
      element.dispatchEvent(new DragEvent("dragover", init));
      element.dispatchEvent(new DragEvent("drop", init));
    },
    { ...file, at: x, bytes: [...file.bytes], target: selector }
  );
}

/** Drags across a bare lane, from near its start to `across` px on: a stretch of time selected. */
export async function selectTime(page: Page, track: string, across = 60) {
  const lane = await page.locator(`[data-track="${track}"]`).boundingBox();
  assert(lane, "the lane is there");
  await page.mouse.move(lane.x + 3, lane.y + lane.height / 2);
  await page.mouse.down();
  await page.mouse.move(lane.x + across, lane.y + lane.height / 2, {
    steps: 8,
  });
  await page.mouse.up();
  await page.waitForSelector("[data-slot=timeline-time-selection]");
}

/** Adds a device from the library to the track the selection is on: its shelf, then the device, then its Add button. */
export async function addFromLibrary(
  page: Page,
  shelf: string,
  device: string
) {
  await page.getByRole("button", { exact: true, name: shelf }).click();
  await page.getByText(device, { exact: true }).first().click();
  await page.getByRole("button", { name: `Add ${device}` }).click();
}

/** The names of the devices the device view shows, on the track the selection is on, in the chain's order. */
export const deviceNames = (page: Page, names: readonly string[]) =>
  page.evaluate(
    (wanted) =>
      [
        ...document.querySelectorAll(
          '[role="tabpanel"] [data-slot="device-chain"] > [aria-label]'
        ),
      ]
        .map((slot) => slot.getAttribute("aria-label") ?? "")
        .filter((name) => wanted.includes(name)),
    names
  );
