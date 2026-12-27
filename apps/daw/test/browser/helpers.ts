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
  // 48 kHz whatever the machine's output, so a sound of the checks is not resampled.
  await page.addInitScript(() => {
    window.AudioContext = class extends AudioContext {
      constructor(asked?: AudioContextOptions) {
        super({ sampleRate: 48_000, ...asked });
      }
    };
  });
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

/** The clips drawn, each with its track, its name, and where it lies, in beats. */
export const clipsShown = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("[data-slot=timeline-clip]")]
      .map((clip) => ({
        length: Number(clip.style.getPropertyValue("--timeline-length")),
        name:
          clip
            .querySelector("[data-slot=timeline-clip-title]")
            ?.textContent?.trim() ?? "",
        start: Number(clip.style.getPropertyValue("--timeline-offset")),
        track: clip.closest("[data-track]")?.getAttribute("data-track") ?? "",
      }))
      .toSorted((a, b) => a.start - b.start)
  );

/** The clips of `track`, as "start+length" in beats. */
export const clipsOf = async (page: Page, track: string) =>
  (await clipsShown(page))
    .filter((clip) => clip.track === track)
    .map(({ length, start }) => `${+start.toFixed(2)}+${+length.toFixed(2)}`)
    .join(" ");

/** Waits until the clips of `track` lie as `wanted` says (`clipsOf`). */
export async function clipsAre(page: Page, track: string, wanted: string) {
  const settled = async (left: number): Promise<string> => {
    const now = await clipsOf(page, track);
    if (now === wanted || left === 0) {
      return now;
    }
    await page.waitForTimeout(50);
    return settled(left - 1);
  };
  const now = await settled(40);
  assert(now === wanted, `the clips lie at "${now}", not "${wanted}"`);
}

/** Waits until the song plays: the page's first play wakes the audio first, which takes a slow machine a second. */
export const started = (page: Page) =>
  page.getByRole("button", { exact: true, name: "Stop" }).waitFor();

/** Where `beat` is on the lane of `track`, on the page, `down` px from its top. */
export async function placeOn(
  page: Page,
  track: string,
  beat: number,
  down?: number
) {
  const place = await page.evaluate(
    ({ at, id }) => {
      const lane = document.querySelector<HTMLElement>(`[data-track="${id}"]`);
      const box = lane?.getBoundingClientRect();
      const units = Number(
        lane?.style
          .getPropertyValue("--timeline-unit")
          .split("/")
          .at(-1)
          ?.replace(")", "")
      );
      return (
        box && {
          height: box.height,
          x: box.left + (box.width * at) / units,
          y: box.top,
        }
      );
    },
    { at: beat, id: track }
  );
  assert(place, `the lane of ${track} is there`);
  return { x: place.x, y: place.y + (down ?? place.height / 2) };
}

/** Drags from one place of the page to another, `modifier` held from the press to the drop. */
export async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  modifier?: "Alt" | "ControlOrMeta" | "Shift"
) {
  await page.mouse.move(from.x, from.y);
  if (modifier) {
    await page.keyboard.down(modifier);
  }
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  if (modifier) {
    await page.keyboard.up(modifier);
  }
}

/** The stretch of time selected, "start to end" in beats, or nothing. */
export const stretch = (page: Page) =>
  page.evaluate(() => {
    const band = [
      ...document.querySelectorAll<HTMLElement>(
        "[data-track] [data-slot=timeline-time-selection]"
      ),
    ].find(
      (each) => Number(each.style.getPropertyValue("--timeline-length")) > 0
    );
    const start = Number(band?.style.getPropertyValue("--timeline-offset"));
    return band
      ? `${start} to ${start + Number(band.style.getPropertyValue("--timeline-length"))}`
      : "";
  });

/** Picks the clip that starts at `beat` on `track` by its title bar, off its edges. */
export async function pickClip(page: Page, track: string, beat: number) {
  const { x, y } = await placeOn(page, track, beat, 8);
  await page.mouse.click(x + 12, y);
}

/** The clip that starts at `beat` on `track` in the clip view, open. */
export async function showClip(page: Page, track: string, beat: number) {
  await pickClip(page, track, beat);
  const view = page.locator("[data-clip-view]");
  if ((await view.getAttribute("data-open")) === null) {
    await page.getByRole("tab", { name: "Clip" }).click();
  }
  await page.locator("[data-clip-view][data-open]").waitFor();
  return view;
}

/** What is drawn in a box of the page, as it shows: the columns of its picture whose colors differ down them, a share of them all, and its picture, to tell two apart. */
export async function pictureOf(
  page: Page,
  box: { height: number; width: number; x: number; y: number }
) {
  const bytes = [...(await page.screenshot({ clip: box }))];
  return page.evaluate(async (png) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(png)]));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext(
      "2d"
    ) as OffscreenCanvasRenderingContext2D;
    context.drawImage(bitmap, 0, 0);
    const { data, height, width } = context.getImageData(
      0,
      0,
      bitmap.width,
      bitmap.height
    );
    const dark = (x: number, y: number) => {
      const at = (y * width + x) * 4;
      return (
        (data[at] as number) +
        (data[at + 1] as number) +
        (data[at + 2] as number)
      );
    };
    let drawn = 0;
    let sum = 0;
    for (let x = 0; x < width; x += 1) {
      let low = 765;
      let high = 0;
      for (let y = 0; y < height; y += 1) {
        const value = dark(x, y);
        low = Math.min(low, value);
        high = Math.max(high, value);
        sum = (sum * 31 + value) % 4_294_967_296;
      }
      drawn += high - low > 60 ? 1 : 0;
    }
    return { drawn: drawn / width, sum };
  }, bytes);
}

/** Waits, the mixer shown, until the main output's level is over `db`, or under it with `under`. */
export const mainReaches = (page: Page, db: number, under = false) =>
  page.waitForFunction(
    ([limit, below]) => {
      const levels = [
        ...document.querySelectorAll('[data-slot="mixer-main"] [role="meter"]'),
      ].map((meter) => Number(meter.getAttribute("aria-valuenow")));
      return (
        levels.length > 0 &&
        levels.every((level) => (below ? level < limit : level > limit))
      );
    },
    [db, under] as const,
    { timeout: 15_000 }
  );

/** The test project with `devices` on its tracks, by the track's id, as a project of the previous version holds them. */
export function songWith(devices: Record<string, readonly unknown[]>) {
  const song = JSON.parse(FIXTURE) as {
    doc: { tracks: { devices?: readonly unknown[]; id: string }[] };
  };
  for (const track of song.doc.tracks) {
    track.devices = devices[track.id] ?? track.devices;
  }
  return JSON.stringify(song);
}

/** Shows the devices of the track named `name`. */
export async function showDevices(page: Page, name: string) {
  await page.locator("[data-track-label]", { hasText: name }).click();
  await page.getByRole("tab", { name: "Devices" }).click();
}

/** The device of the device view named `name`. */
export const deviceSlot = (page: Page, name: string) =>
  page.locator(`[data-slot="device-chain-slot"][aria-label="${name}"]`);

/** The window of the device named `name`, out of the device view. */
export const deviceWindow = (page: Page, name: string) =>
  page.locator(`[data-slot="device-window"][aria-label="${name}"]`);

/** Does `step` so many times over, each once the one before is done. */
export async function times(
  count: number,
  step: (index: number) => Promise<void>,
  index = 0
): Promise<void> {
  if (index < count) {
    await step(index);
    await times(count, step, index + 1);
  }
}
