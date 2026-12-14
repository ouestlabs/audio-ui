/** The checks of docs/daw-spec/audio-clips.md. */
import type { Page } from "playwright-core";
import { assert, type Checks, dropFile, open } from "../helpers";

const RATE = 48_000;
/** How long the loop lasts: two bars at 100 BPM. */
const SECONDS = 4.8;

/** A WAV of two bars at 100 BPM: a 440 Hz tone, and a click on each beat. */
function loop(): Uint8Array {
  const frames = RATE * SECONDS;
  const data = new DataView(new ArrayBuffer(44 + frames * 2));
  const text = (at: number, value: string) => {
    for (const [index, char] of [...value].entries()) {
      data.setUint8(at + index, char.charCodeAt(0));
    }
  };
  text(0, "RIFF");
  data.setUint32(4, 36 + frames * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, RATE, true);
  data.setUint32(28, RATE * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  text(36, "data");
  data.setUint32(40, frames * 2, true);
  let seed = 7;
  for (let index = 0; index < frames; index += 1) {
    const time = index / RATE;
    const since = time % 0.6;
    seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    const click =
      since < 0.02 ? (seed / 2_147_483_648 - 1) * Math.exp(-since * 200) : 0;
    const value = 0.25 * Math.sin(2 * Math.PI * 440 * time) + 0.9 * click;
    data.setInt16(44 + index * 2, value * 29_000, true);
  }
  return new Uint8Array(data.buffer);
}

/** The loop dropped on the add-track row, alone heard, its clip shown in the clip view. */
async function dropped(page: Page) {
  await dropFile(page, "[data-add-track]", {
    bytes: loop(),
    name: "Loop.wav",
    type: "audio/wav",
  });
  await page.locator("[data-track-label]", { hasText: "Loop" }).waitFor();
  const clip = await page
    .locator('[data-slot="timeline-clip"]', { hasText: "Loop" })
    .boundingBox();
  assert(clip, "the loop has a clip");
  await page.mouse.click(clip.x + Math.min(20, clip.width / 2), clip.y + 6);
  await page.locator('[data-clip-view-action="toggle"]').click();
  await page.getByRole("button", { name: "Solo Loop" }).click();
}

/** The song exported, its clicks and the pitch of its tone, from 0.15 to 0.45 s. */
async function heard(page: Page) {
  await page.keyboard.press("Meta+Shift+KeyR");
  const downloaded = page.waitForEvent("download", { timeout: 120_000 });
  await page
    .locator('[data-slot="dialog-footer"] button', { hasText: "Export" })
    .click();
  const file = await downloaded;
  const bytes = new Uint8Array(
    await Bun.file((await file.path()) ?? "").arrayBuffer()
  );
  const view = new DataView(bytes.buffer);
  const rate = view.getUint32(24, true);
  const step = (view.getUint16(22, true) * view.getUint16(34, true)) / 8;
  const sample = (index: number) => {
    const at = 44 + index * step;
    let value =
      (bytes[at] as number) |
      ((bytes[at + 1] as number) << 8) |
      ((bytes[at + 2] as number) << 16);
    if (value & 0x80_00_00) {
      value -= 0x1_00_00_00;
    }
    return value / 0x80_00_00;
  };
  const clicks: number[] = [];
  const energy = (from: number) =>
    Array.from({ length: 96 }, (_, k) => sample(from + k) ** 2).reduce(
      (sum, each) => sum + each,
      0
    );
  for (let index = 96; index < rate * 4.4; index += 48) {
    const now = energy(index);
    const last = clicks.at(-1) ?? -1;
    if (
      now > energy(index - 96) * 4 &&
      now > 0.02 &&
      index / rate - last > 0.2
    ) {
      clicks.push(index / rate);
    }
  }
  let crossings = 0;
  for (let index = rate * 0.15; index < rate * 0.45; index += 1) {
    if (sample(index) >= 0 !== sample(index - 1) >= 0) {
      crossings += 1;
    }
  }
  return { clicks, tone: crossings / 2 / 0.3 };
}

/** Whether every click falls on a beat of the song at 120 BPM. */
const onBeats = (clicks: readonly number[]) =>
  clicks.length > 4 &&
  clicks.every((at) => Math.abs(at / 0.5 - Math.round(at / 0.5)) < 0.02);

export const checks: Checks = {
  "CLP-019 and CLP-015: a loop dropped in plays in time in Beats, its pitch kept; in Repitch, its pitch moves with its speed":
    async (browser) => {
      const page = await open(browser);
      await dropped(page);
      const tempo = page
        .locator("[data-clip-view]")
        .getByLabel("Tempo", { exact: true })
        .first();
      assert(
        Number.parseFloat(await tempo.inputValue()) === 100,
        `the loop's tempo reads ${await tempo.inputValue()}`
      );
      const beats = await heard(page);
      assert(onBeats(beats.clicks), `in Beats, clicks at ${beats.clicks}`);
      assert(Math.abs(beats.tone - 440) < 5, `in Beats, ${beats.tone} Hz`);
      await page.locator('[data-clip-view] button[aria-label^="Warp"]').click();
      await page.getByRole("menuitemradio", { name: "Repitch" }).click();
      const repitch = await heard(page);
      assert(
        onBeats(repitch.clicks),
        `in Repitch, clicks at ${repitch.clicks}`
      );
      assert(
        Math.abs(repitch.tone - 528) < 6,
        `in Repitch, ${repitch.tone} Hz, a loop at 100 BPM played at 120`
      );
    },
  "CLP-032: a warp marker put at the caret pins the sound on the nearest step, dragged it pins another moment there, and Delete takes it away":
    async (browser) => {
      const page = await open(browser);
      await dropped(page);
      const view = page.locator("[data-clip-view]");
      const tempo = () =>
        view.getByLabel("Tempo", { exact: true }).first().inputValue();
      const sound = await view
        .locator('[data-slot="waveform-control"]')
        .boundingBox();
      const strip = await view
        .locator('[data-slot="waveform-markers"]')
        .boundingBox();
      assert(sound && strip, "the clip view shows the sound and its markers");
      const x = (seconds: number) =>
        sound.x + (sound.width * seconds) / SECONDS;
      const y = strip.y + strip.height / 2;
      // 1.25 s is beat 2.08 at 100 BPM: the marker pins it on beat 2, the first two beats slower.
      await page.mouse.click(x(1.25), sound.y + sound.height / 2);
      await page.keyboard.press("m");
      await view.getByText("1.3.1", { exact: true }).waitFor();
      assert((await tempo()) === "96.00", `pinned, ${await tempo()} BPM`);
      // Dragged onto the click at 1.2 s, the loop's own beat 2: 100 BPM again.
      await page.mouse.move(x(1.25), y);
      await page.mouse.down();
      await page.mouse.move(x(1.22), y, { steps: 4 });
      await page.mouse.move(x(1.2), y, { steps: 4 });
      await page.mouse.up();
      assert((await tempo()) === "100.00", `dragged, ${await tempo()} BPM`);
      await page.keyboard.press("Meta+KeyZ");
      assert((await tempo()) === "96.00", `undone, ${await tempo()} BPM`);
      await view.getByRole("slider", { name: "Markers" }).focus();
      await page.keyboard.press("Delete");
      await view
        .getByText("1.3.1", { exact: true })
        .waitFor({ state: "detached" });
      assert((await tempo()) === "100.00", `taken away, ${await tempo()} BPM`);
    },
};
