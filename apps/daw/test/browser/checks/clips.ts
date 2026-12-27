/** The checks of docs/daw-spec/audio-clips.md. */
import type { Browser, Page } from "playwright-core";
import {
  assert,
  type Checks,
  clipsAre,
  clipsShown,
  drag,
  dropChord,
  dropFile,
  open,
  pickClip,
  pictureOf,
  placeOn,
  showClip,
  started,
  times,
  waitSaved,
} from "../helpers";
import { forgetOutput, outputHeard, recordOutput } from "../recorder";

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
  await page.getByRole("tab", { name: "Clip" }).click();
  await page.getByRole("button", { name: "Solo Loop" }).click();
}

/** The song exported, its clicks and the pitch of its tone, from 0.15 to 0.45 s. */
async function heard(page: Page) {
  await page.keyboard.press("ControlOrMeta+Shift+KeyR");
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

/** A sound of 16 seconds, 32 beats, on the first audio track, shown in the clip view. */
async function shownChord(page: Page) {
  await dropChord(page, '[data-track="track-1"]', "chord", 16);
  await clipsAre(page, "track-1", "0+32");
  const view = await showClip(page, "track-1", 0);
  const sound = await view
    .locator('[data-slot="waveform-control"]')
    .boundingBox();
  assert(sound, "the clip view shows the sound");
  const value = (name: string) =>
    view.getByRole("slider", { exact: true, name }).inputValue().then(Number);
  /** Waits until a slider of the clip view reads `wanted`, within `off`. */
  const reads = async (name: string, wanted: number, off = 0.15) => {
    const settled = async (left: number): Promise<number> => {
      const now = await value(name);
      if (Math.abs(now - wanted) <= off || left === 0) {
        return now;
      }
      await page.waitForTimeout(100);
      return settled(left - 1);
    };
    const now = await settled(30);
    assert(
      Math.abs(now - wanted) <= off,
      `${name} is at ${now}, not ${wanted}`
    );
  };
  /** A drag on the sound from one of its seconds to another. */
  const select = (from: number, to: number) =>
    drag(
      page,
      { x: sound.x + (sound.width * from) / 16, y: sound.y + sound.height / 2 },
      { x: sound.x + (sound.width * to) / 16, y: sound.y + sound.height / 2 }
    );
  return { reads, select, sound, value, view };
}

/** The files of samples the browser's storage holds. */
const samplesKept = (page: Page) =>
  page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const folder = await (
      await root.getDirectoryHandle("daw")
    ).getDirectoryHandle("samples");
    const names: string[] = [];
    for await (const name of folder.keys()) {
      names.push(name);
    }
    return names;
  });

/** The workstation listened to, with a sound of 70 seconds on the first audio track, kept in the storage. */
async function keptLong(browser: Browser, track = "track-1") {
  const context = await browser.newContext({
    viewport: { height: 1000, width: 1440 },
  });
  const shared = await context.newPage();
  await recordOutput(shared);
  const page = await open(browser, { shared });
  await dropChord(page, `[data-track="${track}"]`, "long", 70);
  await page
    .locator('[data-slot="timeline-clip"]', { hasText: "long" })
    .waitFor({ timeout: 30_000 });
  await page.waitForTimeout(1200);
  await waitSaved(page);
  return page;
}

/** Waits until the project kept has a sound with `count` edits, and gives the files of the first sounds its document names. */
async function editsKept(
  page: Page,
  count: number,
  left = 60
): Promise<string[]> {
  const kept = await page.evaluate(async () => {
    try {
      const root = await navigator.storage.getDirectory();
      const file = await (await root.getDirectoryHandle("daw")).getFileHandle(
        "project.json"
      );
      return JSON.parse(await (await file.getFile()).text()) as {
        data: { sources: { edits?: unknown[] }[] };
        names?: { path: string }[];
      };
    } catch {
      // Not written yet.
      return { data: { sources: [] } };
    }
  });
  const done =
    kept.data.sources.some((source) => source.edits?.length === count) &&
    Boolean(kept.names?.length);
  if (done || left === 0) {
    assert(done, `no sound kept has ${count} edits and its first sound named`);
    return (kept.names ?? []).map((saved) => saved.path);
  }
  await page.waitForTimeout(250);
  return editsKept(page, count, left - 1);
}

/** Waits until the storage holds `count` files of samples, each with the leaves that draw it beside it. */
async function keptFiles(
  page: Page,
  count: number,
  left = 60
): Promise<string[]> {
  const names = await samplesKept(page);
  const files = names.filter((each) => !each.endsWith(".leaves"));
  const done =
    files.length === count &&
    names.length === 2 * count &&
    files.every((name) => names.includes(`${name}.leaves`));
  if (done || left === 0) {
    assert(done, `the storage holds ${names.join(", ") || "nothing"}`);
    return files;
  }
  await page.waitForTimeout(250);
  return keptFiles(page, count, left - 1);
}

/** How much of the long sound's clip is drawn. */
async function longDrawn(page: Page) {
  const box = await page
    .locator('[data-slot="timeline-clip"]', { hasText: "long" })
    .boundingBox();
  assert(box, "the long sound has a clip");
  const { drawn } = await pictureOf(page, {
    height: box.height - 26,
    width: Math.min(box.width, 400) - 20,
    x: box.x + 10,
    y: box.y + 20,
  });
  return drawn;
}

/** The peak of what plays over a play of a few seconds: called where the output is recorded. */
async function playedPeak(page: Page) {
  await forgetOutput(page);
  await page.keyboard.press("Space");
  await started(page);
  await page.waitForTimeout(2500);
  await page.keyboard.press("Space");
  const { samples } = await outputHeard(page);
  let peak = 0;
  for (const sample of samples) {
    peak = Math.max(peak, Math.abs(sample));
  }
  return peak;
}

/** The peak of the song exported as a WAV file of 24-bit samples, over its first `seconds`. */
async function exportedPeak(page: Page, seconds: number) {
  await page.keyboard.press("ControlOrMeta+Shift+KeyR");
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
  let peak = 0;
  for (let index = 0; index < rate * seconds; index += 7) {
    const at = 44 + index * step;
    let value =
      (bytes[at] as number) |
      ((bytes[at + 1] as number) << 8) |
      ((bytes[at + 2] as number) << 16);
    if (value & 0x80_00_00) {
      value -= 0x1_00_00_00;
    }
    peak = Math.max(peak, Math.abs(value / 0x80_00_00));
  }
  return peak;
}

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
      await page.keyboard.press("ControlOrMeta+KeyZ");
      assert((await tempo()) === "96.00", `undone, ${await tempo()} BPM`);
      await view.getByRole("slider", { name: "Markers" }).focus();
      await page.keyboard.press("Delete");
      await view
        .getByText("1.3.1", { exact: true })
        .waitFor({ state: "detached" });
      assert((await tempo()) === "100.00", `taken away, ${await tempo()} BPM`);
    },

  "CLP-020: a clip's waveform is drawn in every column of it, zoomed out and zoomed in":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "chord", 16);
      await clipsAre(page, "track-1", "0+32");
      const body = async () => {
        const from = await placeOn(page, "track-1", 1, 22);
        const to = await placeOn(page, "track-1", 31, 22);
        const lane = await page.locator('[data-track="track-1"]').boundingBox();
        const right = 1430;
        return {
          height: (lane?.height ?? 0) - 26,
          width: Math.min(to.x, right) - from.x,
          x: from.x,
          y: from.y,
        };
      };
      await page.waitForTimeout(300);
      const out = await pictureOf(page, await body());
      assert(out.drawn > 0.8, `zoomed out, ${out.drawn} of it is drawn`);
      await pickClip(page, "track-1", 0);
      await page.keyboard.press("z");
      await page.waitForTimeout(500);
      const close = await pictureOf(page, await body());
      assert(close.drawn > 0.8, `zoomed in, ${close.drawn} of it is drawn`);
    },
  "CLP-021: the clip view's start and end mark the stretch of the sound the clip plays, and dragged they trim it":
    async (browser) => {
      const page = await open(browser);
      const { reads, sound, view } = await shownChord(page);
      await reads("Clip start", 0);
      await reads("Clip end", 16);
      const end = await view
        .locator('[data-slot="waveform-region-end"]')
        .boundingBox();
      assert(end, "the stretch has an end");
      const y = end.y + end.height / 2;
      await drag(
        page,
        { x: end.x + end.width / 2, y },
        { x: sound.x + sound.width / 2, y }
      );
      await reads("Clip end", 8, 0.7);
      const [clip] = await clipsShown(page);
      assert(
        clip && Math.abs(clip.length - 16) < 1.2,
        `the clip is ${clip?.length} beats long`
      );
      await page.keyboard.press("ControlOrMeta+z");
      await clipsAre(page, "track-1", "0+32");
    },
  "CLP-006: a sound laid down is faded 4 ms at each edge, and Delete on a fade's handle puts it back there":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "chord", 16);
      await clipsAre(page, "track-1", "0+32");
      const [into, out] = await Promise.all(
        ["chord fade in", "chord fade out"].map(async (name) =>
          Number(await page.getByRole("slider", { name }).inputValue())
        )
      );
      // A hundredth of a beat or less, at the tempo of the set.
      assert(
        [into, out].every((each) => each > 0 && each < 0.02),
        `the fades are ${into} and ${out} beats long`
      );
      const fade = page.getByRole("slider", { name: "chord fade in" });
      await fade.focus();
      await page.keyboard.press("End");
      const long = Number(await fade.inputValue());
      assert(long > 1, `End takes the fade to ${long} beats`);
      await page.keyboard.press("Delete");
      await page.waitForTimeout(100);
      const reset = Number(await fade.inputValue());
      assert(
        Math.abs(reset - into) < 1e-6,
        `Delete puts it back to ${reset}, not ${into}`
      );
      await clipsAre(page, "track-1", "0+32");
    },
  "CLP-023: a clip's fade handles sit under its name, and dragged they draw its fades over its body":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "chord", 16);
      await clipsAre(page, "track-1", "0+32");
      await pickClip(page, "track-1", 0);
      const box = async (slot: string) => {
        const found = await page
          .locator(`[data-slot=timeline-clip-${slot}]`)
          .boundingBox();
        assert(found, `${slot} is drawn`);
        return found;
      };
      const [title, into, out] = [
        await box("header"),
        await box("fade-in-handle"),
        await box("fade-out-handle"),
      ];
      assert(
        into.y >= title.y + title.height - 1 &&
          out.y >= title.y + title.height - 1,
        "the handles are under the name"
      );
      await drag(
        page,
        { x: into.x + into.width / 2, y: into.y + into.height / 2 },
        { x: into.x + 40, y: into.y + into.height / 2 }
      );
      const faded = Number(
        await page.getByRole("slider", { name: "chord fade in" }).inputValue()
      );
      assert(faded > 4, `dragged, the fade is ${faded} beats long`);
      const drawn = await box("fade-in");
      assert(
        drawn.y >= title.y + title.height - 1 && drawn.width > 10,
        "the fade is drawn over the body alone"
      );
      await page.keyboard.press("ControlOrMeta+z");
      await page.waitForTimeout(100);
      const back = Number(
        await page.getByRole("slider", { name: "chord fade in" }).inputValue()
      );
      // Laid down, it had its 4 ms (CLP-006), a hundredth of a beat or less.
      assert(back > 0 && back < 0.02, `one undo takes it back, to ${back}`);
    },
  "CLP-024: the clip view zooms in to the samples, and still draws the sound":
    async (browser) => {
      const page = await open(browser);
      const { sound, view } = await shownChord(page);
      await page.mouse.move(
        sound.x + sound.width / 2,
        sound.y + sound.height / 2
      );
      await page.keyboard.down("Control");
      await times(60, () => page.mouse.wheel(0, -240));
      await page.keyboard.up("Control");
      await page.waitForTimeout(500);
      const thumb = await view
        .locator('[data-slot="waveform-scroll-thumb"]')
        .evaluate((each) =>
          Number.parseFloat((each as HTMLElement).style.width)
        );
      const apart = sound.width / ((thumb / 100) * 16 * RATE);
      assert(apart > 12, `two samples are ${apart} px apart`);
      const { drawn } = await pictureOf(page, {
        ...sound,
        x: sound.x + 20,
        width: sound.width - 40,
      });
      assert(drawn > 0.9, `${drawn} of it is drawn`);
    },
  "CLP-026: the View menu draws the sound as its wave, its spectrogram or its notes, and the next clip the same":
    async (browser) => {
      const page = await open(browser);
      const { sound, view } = await shownChord(page);
      const inside = { ...sound, height: sound.height - 20, y: sound.y + 10 };
      await page.waitForTimeout(400);
      const wave = await pictureOf(page, inside);
      await view.getByRole("button", { name: "View: Wave" }).click();
      await page.getByRole("menuitemradio", { name: "Spectrogram" }).click();
      await view.getByRole("button", { name: "View: Spectrogram" }).waitFor();
      await page.waitForTimeout(800);
      const spectrogram = await pictureOf(page, inside);
      assert(
        spectrogram.sum !== wave.sum && spectrogram.drawn > 0.9,
        `the spectrogram draws ${spectrogram.drawn} of it`
      );
      await dropChord(page, '[data-track="track-2"]', "other", 16);
      await clipsAre(page, "track-2", "0+32");
      await pickClip(page, "track-2", 0);
      await view.getByRole("button", { name: "View: Spectrogram" }).waitFor();
    },
  "KEY-014: Cmd+D pressed again before a copy is drawn copies that copy, one after the other":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "chord", 4);
      await clipsAre(page, "track-1", "0+8");
      await pickClip(page, "track-1", 0);
      await page.evaluate(() => {
        const mac = navigator.platform.startsWith("Mac");
        for (let press = 0; press < 3; press += 1) {
          document.activeElement?.dispatchEvent(
            new KeyboardEvent("keydown", {
              bubbles: true,
              cancelable: true,
              code: "KeyD",
              ctrlKey: !mac,
              key: "d",
              metaKey: mac,
            })
          );
        }
      });
      await clipsAre(page, "track-1", "0+8 8+8 16+8 24+8");
    },

  "CLP-027: twenty clips each draw their waveform": async (browser) => {
    const page = await open(browser);
    await dropChord(page, '[data-track="track-1"]', "chord", 4);
    await clipsAre(page, "track-1", "0+8");
    await pickClip(page, "track-1", 0);
    await times(19, async (copy) => {
      await page.keyboard.press("ControlOrMeta+d");
      await page.waitForFunction(
        (count) =>
          document.querySelectorAll("[data-slot=timeline-clip]").length ===
          count,
        copy + 2
      );
    });
    await page.waitForTimeout(500);
    const from = await placeOn(page, "track-1", 0, 22);
    const to = await placeOn(page, "track-1", 160);
    const lane = await page.locator('[data-track="track-1"]').boundingBox();
    const { drawn } = await pictureOf(page, {
      height: (lane?.height ?? 0) - 26,
      width: to.x - from.x,
      x: from.x,
      y: from.y,
    });
    assert(drawn > 0.8, `${drawn} of them is drawn`);
  },
  "CLP-025: a long recording is kept in a file, not in memory: drawn from its leaves, played from its file after a reload, exported, and an edit of it kept in a file of its own":
    async (browser) => {
      const page = await keptLong(browser);
      const [first = ""] = await keptFiles(page, 1);
      assert(first.includes("~"), `the samples are kept in ${first}`);
      const drawn = await longDrawn(page);
      assert(drawn > 0.5, `${drawn} of its clip is drawn from its leaves`);
      await page.reload();
      await page
        .locator('[data-slot="timeline-clip"]', { hasText: "long" })
        .waitFor({ timeout: 30_000 });
      await page.waitForTimeout(800);
      const again = await longDrawn(page);
      assert(again > 0.5, `${again} of its clip is drawn once opened`);
      const workers: string[] = [];
      page.on("worker", (worker) => workers.push(worker.url()));
      await forgetOutput(page);
      await page.keyboard.press("Space");
      await started(page);
      await page.waitForTimeout(2500);
      await page.keyboard.press("Space");
      const { samples } = await outputHeard(page);
      let peak = 0;
      for (const sample of samples) {
        peak = Math.max(peak, Math.abs(sample));
      }
      assert(workers.length > 0, "no loader reads the file");
      assert(peak > 0.05, `the sound plays at ${peak.toFixed(3)}`);
      const exported = await exportedPeak(page, 3);
      assert(exported > 0.05, `it is exported at ${exported.toFixed(3)}`);
      // An edit makes new samples, kept in a file of their own; the sound before stays in its file, which an undo reads.
      const view = await showClip(page, "track-1", 0);
      await view.getByRole("button", { exact: true, name: "Process" }).click();
      await page
        .getByRole("menuitem", { exact: true, name: "Reverse" })
        .click();
      const files = await keptFiles(page, 2);
      assert(files.includes(first), `${first} is kept for an undo`);
      // What the engine's steps made of it is kept in a folder of the page's own files, not in memory.
      const steps = await page.evaluate(async () => {
        const root = await navigator.storage.getDirectory();
        const folders = (await Array.fromAsync(root.keys())).filter((name) =>
          name.startsWith("audio-steps-")
        );
        return Promise.all(
          folders.map(
            async (name) =>
              (
                await Array.fromAsync(
                  (await root.getDirectoryHandle(name)).keys()
                )
              ).length
          )
        );
      });
      assert(
        steps.length === 1 && (steps[0] ?? 0) > 0,
        `the steps are kept in ${steps.length} folders of ${steps.join(", ")} files`
      );
      await page.keyboard.press("Escape");
      await page.keyboard.press("ControlOrMeta+z");
      await page.waitForTimeout(800);
      const undone = await longDrawn(page);
      assert(undone > 0.5, `${undone} of its clip is drawn once undone`);
      await forgetOutput(page);
      await page.keyboard.press("Space");
      await started(page);
      await page.waitForTimeout(2500);
      await page.keyboard.press("Space");
      const played = await outputHeard(page);
      let back = 0;
      for (const sample of played.samples) {
        back = Math.max(back, Math.abs(sample));
      }
      assert(back > 0.05, `the sound undone plays at ${back.toFixed(3)}`);
      // A redo can still bring the edit back: both files stay.
      await keptFiles(page, 2);
    },
  "CLP-025: a second tab on the project plays a sound the first streams from its file":
    async (browser) => {
      const first = await keptLong(browser);
      const before = await playedPeak(first);
      assert(before > 0.05, `the first tab plays at ${before.toFixed(3)}`);
      const second = await first.context().newPage();
      await recordOutput(second);
      await open(browser, { shared: second });
      await second
        .locator('[data-slot="timeline-clip"]', { hasText: "long" })
        .waitFor({ timeout: 30_000 });
      await second.waitForTimeout(800);
      const peak = await playedPeak(second);
      assert(peak > 0.05, `the second tab plays at ${peak.toFixed(3)}`);
      const again = await playedPeak(first);
      assert(again > 0.05, `the first tab then plays at ${again.toFixed(3)}`);
    },
  "CLP-025 and EXP-006: a long sound dropped above one already played is exported with it, as they play":
    async (browser) => {
      const page = await keptLong(browser, "track-2");
      const alone = await playedPeak(page);
      assert(alone > 0.05, `the first plays at ${alone.toFixed(3)}`);
      await dropChord(page, '[data-track="track-1"]', "above", 70);
      await page
        .locator('[data-slot="timeline-clip"]', { hasText: "above" })
        .waitFor({ timeout: 30_000 });
      await keptFiles(page, 2);
      const played = await playedPeak(page);
      assert(played > 0.05, `they play at ${played.toFixed(3)}`);
      const exported = await exportedPeak(page, 3);
      assert(exported > 0.05, `they are exported at ${exported.toFixed(3)}`);
    },
  "CLP-025: a sound edited before a reload is edited again, its first sound kept in a file of the project":
    async (browser) => {
      const page = await open(browser);
      const { reads, view } = await shownChord(page);
      const reverse = async () => {
        await view
          .getByRole("button", { exact: true, name: "Process" })
          .click();
        await page
          .getByRole("menuitem", { exact: true, name: "Reverse" })
          .click();
      };
      await reverse();
      await reads("Clip end", 16, 0.3);
      const named = await editsKept(page, 1);
      const files = await samplesKept(page);
      assert(
        named.every((path) => files.includes(path)),
        `the first sound is kept in ${named.join(", ")}`
      );
      await page.reload();
      await page.waitForSelector("[data-track]", { timeout: 30_000 });
      const again = await showClip(page, "track-1", 0);
      await again
        .locator('[data-slot="waveform-control"]')
        .waitFor({ timeout: 10_000 });
      await again.getByRole("button", { exact: true, name: "Process" }).click();
      await page
        .getByRole("menuitem", { exact: true, name: "Reverse" })
        .click();
      await editsKept(page, 2);
      const said = await again.locator('[aria-live="polite"]').textContent();
      assert(!said, `the bar says "${said}"`);
    },
  "CLP-029: the right-click fades the selection in and makes it louder or quieter, each one step of undo":
    async (browser) => {
      const page = await open(browser);
      const { select, sound } = await shownChord(page);
      const picture = async () => {
        const box = await page
          .locator('[data-track="track-1"] [data-slot="timeline-clip"]')
          .first()
          .boundingBox();
        assert(box, "the clip is drawn");
        return (await pictureOf(page, box)).sum;
      };
      /** Waits until the clip's picture is `wanted`, or another than it with `other`. */
      const drawn = async (wanted: number, other: boolean, left = 30) => {
        const now = await picture();
        if ((now === wanted) !== other || left === 0) {
          assert(
            (now === wanted) !== other,
            other
              ? "the clip's sound is drawn as it was"
              : "the clip's sound is not drawn as it was"
          );
          return now;
        }
        await page.waitForTimeout(100);
        return drawn(wanted, other, left - 1);
      };
      // The selection is drawn over the clip too: the picture is taken with it.
      await select(4, 8);
      await page.waitForTimeout(300);
      const before = await picture();
      const edit = async (label: string) => {
        await page.mouse.click(
          sound.x + (sound.width * 6) / 16,
          sound.y + sound.height / 2,
          { button: "right" }
        );
        await page.getByRole("menuitem", { exact: true, name: label }).click();
      };
      await edit("Quieter");
      await drawn(before, true);
      await page.keyboard.press("ControlOrMeta+z");
      await drawn(before, false);
      await edit("Fade in");
      await drawn(before, true);
      await page.keyboard.press("ControlOrMeta+z");
      await drawn(before, false);
    },
  "CLP-028: the clip view's Process menu stretches the selection, the clip's end following, and reverses what the clip plays, each one step of undo":
    async (browser) => {
      const page = await open(browser);
      const { reads, select, sound, view } = await shownChord(page);
      await reads("Clip end", 16);
      const process = async (name: string, value?: string) => {
        await view
          .getByRole("button", { exact: true, name: "Process" })
          .click();
        await page.getByRole("menuitem", { exact: true, name }).click();
        if (value) {
          await page
            .getByRole("menuitem", { exact: true, name: value })
            .click();
        }
      };
      await select(4, 8);
      await process("Stretch", "2×");
      await reads("Clip end", 20, 0.3);
      await page.keyboard.press("ControlOrMeta+z");
      await reads("Clip end", 16, 0.3);
      // Nothing selected, a press putting the caret down: what the clip plays.
      await page.mouse.click(
        sound.x + (sound.width * 12) / 16,
        sound.y + sound.height / 2
      );
      await view
        .locator('[data-slot="waveform-selection"]')
        .waitFor({ state: "hidden" });
      await process("Repeat", "1×");
      await reads("Clip end", 32, 0.4);
      await page.keyboard.press("ControlOrMeta+z");
      await reads("Clip end", 16, 0.3);
      await process("Reverse");
      await page.waitForTimeout(300);
      await reads("Clip end", 16, 0.3);
      await page.keyboard.press("ControlOrMeta+z");
      await reads("Clip end", 16, 0.3);
      const said = await view.locator('[aria-live="polite"]').textContent();
      assert(!said, `the bar says "${said}"`);
    },
  "CLP-029: a stretch of the sound is selected, deleted, pasted and let go of, each edit one step of undo, the other clips left as they were":
    async (browser) => {
      const page = await open(browser);
      const { reads, select, view } = await shownChord(page);
      await pickClip(page, "track-1", 0);
      await page.keyboard.press("ControlOrMeta+d");
      await clipsAre(page, "track-1", "0+32 32+32");
      await pickClip(page, "track-1", 0);
      await reads("Clip end", 16);
      await select(4, 8);
      await reads("Selection end", 8, 0.3);
      await page.keyboard.press("ControlOrMeta+c");
      await page.keyboard.press("Delete");
      await reads("Clip end", 12, 0.3);
      const [first, second] = await clipsShown(page);
      assert(
        first && Math.abs(first.length - 24) < 0.5 && second?.length === 32,
        `the clips are ${first?.length} and ${second?.length} beats long`
      );
      await page.keyboard.press("ControlOrMeta+v");
      await reads("Clip end", 16, 0.4);
      await page.keyboard.press("ControlOrMeta+z");
      await reads("Clip end", 12, 0.3);
      await page.keyboard.press("ControlOrMeta+z");
      await clipsAre(page, "track-1", "0+32 32+32");
      // Escape lets go of the stretch first, and closes a menu: the clip keeps its keys out of both.
      await select(4, 8);
      await page.keyboard.press("Escape");
      await view
        .locator('[data-slot="waveform-selection"]')
        .waitFor({ state: "hidden" });
      await view.getByRole("button", { name: "View: Wave" }).click();
      await page.getByRole("menuitemradio", { name: "Spectrogram" }).waitFor();
      await page.keyboard.press("Escape");
      await page
        .getByRole("menuitemradio", { name: "Spectrogram" })
        .waitFor({ state: "hidden" });
      await page.keyboard.press("Delete");
      await page.waitForTimeout(200);
      assert(
        (await clipsShown(page)).length === 2,
        "no clip goes with a Delete after it"
      );
    },
};
