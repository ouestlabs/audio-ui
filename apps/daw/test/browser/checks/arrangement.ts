/** The checks of docs/daw-spec/arrangement.md. */
import type { Browser, Page } from "playwright-core";
import { writeMidiFile } from "@/lib/engine/files";
import {
  assert,
  type Checks,
  clipNames,
  clipsAre,
  clipsOf,
  clipsShown,
  drag,
  dropChord,
  dropFile,
  laneIds,
  open,
  pickClip,
  placeOn,
  showClip,
  stretch,
  times,
  waitSaved,
} from "../helpers";

const TEST_LANES = [
  "track-3",
  "track-4",
  "track-1",
  "track-2",
  "return-1",
  "return-2",
];

/** An AIFF file of two seconds of a tone, 16 bits, mono, at 48 kHz. */
const AIFF = {
  bytes: aiffOf(96_000),
  name: "Tone.aiff",
  type: "audio/aiff",
};

/** A MIDI file of two bars of 4/4, a note each. */
const NOTES = {
  bytes: writeMidiFile(
    [
      { id: 1, length: 16, pitch: 60, start: 0, velocity: 0.8 },
      { id: 2, length: 16, pitch: 64, start: 16, velocity: 0.8 },
    ],
    { bpm: 120 }
  ),
  name: "Roots.mid",
  type: "audio/midi",
};

function aiffOf(frames: number): Uint8Array {
  const data = new DataView(new ArrayBuffer(54 + frames * 2));
  const write = (at: number, value: string) => {
    for (const [index, letter] of [...value].entries()) {
      data.setUint8(at + index, letter.charCodeAt(0));
    }
  };
  write(0, "FORM");
  data.setUint32(4, 46 + frames * 2);
  write(8, "AIFFCOMM");
  data.setUint32(16, 18);
  data.setUint16(20, 1);
  data.setUint32(22, frames);
  data.setUint16(26, 16);
  // 48 000 as an 80-bit float.
  data.setUint16(28, 0x40_0e);
  data.setUint32(30, 0xbb_80_00_00);
  write(38, "SSND");
  data.setUint32(42, 8 + frames * 2);
  for (let index = 0; index < frames; index += 1) {
    const time = index / 48_000;
    data.setInt16(54 + index * 2, Math.sin(2 * Math.PI * 440 * time) * 9000);
  }
  return new Uint8Array(data.buffer);
}

/** Waits until the transport is at `place`, in bars, beats and sixteenths. */
const reaches = (page: Page, place: string) =>
  page
    .locator('[data-slot="transport-position"]', { hasText: place })
    .waitFor({ timeout: 3000 });

/** The workstation with a sound of 32 beats on its first audio track, from its start. */
async function withChord(browser: Browser) {
  const page = await open(browser);
  await dropChord(page, '[data-track="track-1"]', "chord", 16);
  await clipsAre(page, "track-1", "0+32");
  return page;
}

const header = (page: Page, name: string) =>
  page.locator("[data-track-label]", { hasText: name });

const middleOf = async (page: Page, name: string) => {
  const box = await header(page, name).boundingBox();
  assert(box, `${name} has a header`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const heightOf = async (page: Page, track: string) =>
  (await page.locator(`[data-track="${track}"]`).boundingBox())?.height ?? 0;

export const checks: Checks = {
  "ARR-005: an audio file dropped on an audio track is a clip of its own name there, from where it was dropped":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "Kick", 2);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Kick" })
        .waitFor();
      const placed = await page.evaluate(() => {
        const lane = document
          .querySelector('[data-track="track-1"]')
          ?.getBoundingClientRect();
        const clip = [...document.querySelectorAll("[data-slot=timeline-clip]")]
          .find((each) => each.textContent?.includes("Kick"))
          ?.getBoundingClientRect();
        return (
          lane &&
          clip &&
          clip.top >= lane.top - 1 &&
          clip.bottom <= lane.bottom + 1 &&
          clip.left - lane.left < 4
        );
      });
      assert(
        placed,
        "the clip lies on the lane it was dropped on, from its start"
      );
      assert(
        (await laneIds(page)).length === TEST_LANES.length,
        "no track is added"
      );
    },

  "ARR-005: while a file is carried over a track, a line shows the time it would land at":
    async (browser) => {
      const page = await open(browser);
      const over = (type: "dragleave" | "dragover") =>
        page.evaluate((kind) => {
          const lane = document.querySelector('[data-track="track-1"]');
          const box = lane?.getBoundingClientRect();
          const transfer = new DataTransfer();
          transfer.items.add(new File([new Uint8Array(8)], "Take.wav"));
          lane?.dispatchEvent(
            new DragEvent(kind, {
              bubbles: true,
              cancelable: true,
              clientX: (box?.left ?? 0) + 2,
              clientY: (box?.top ?? 0) + 5,
              dataTransfer: transfer,
            })
          );
        }, type);
      await over("dragover");
      const line = page.locator("[data-drop-line]");
      await line.waitFor();
      assert(
        (await line.textContent()) === "1.1.1",
        `the line says ${await line.textContent()}`
      );
      await over("dragleave");
      await line.waitFor({ state: "detached" });
    },

  "ARR-026: while dropped files are read, an outline named after them says so where they land":
    async (browser) => {
      const page = await open(browser);
      // Watched from before the drop: the reading may be quick.
      await page.evaluate(() => {
        const seen: string[] = [];
        (window as unknown as { seen: string[] }).seen = seen;
        new MutationObserver(() => {
          const reading = document.querySelector("[data-drop-reading]");
          if (reading?.textContent) {
            seen.push(reading.textContent);
          }
        }).observe(document.body, { childList: true, subtree: true });
      });
      await dropChord(page, '[data-track="track-1"]', "Slow take", 4);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Slow take" })
        .waitFor();
      const seen = await page.evaluate(
        () => (window as unknown as { seen: string[] }).seen
      );
      assert(
        seen.includes("Reading Slow take…"),
        `the outline said ${seen.join(", ")}`
      );
      assert(
        (await page.locator("[data-drop-reading]").count()) === 0,
        "the outline goes once the clip is there"
      );
    },

  "ARR-026: files dropped while others are read have an outline of their own, and leave theirs":
    async (browser) => {
      const page = await open(browser);
      // The first file takes a second and a half to come.
      await page.evaluate(() => {
        const { arrayBuffer } = File.prototype;
        File.prototype.arrayBuffer = async function slow() {
          if (this.name.startsWith("First")) {
            await new Promise((resolve) => setTimeout(resolve, 1500));
          }
          return arrayBuffer.call(this);
        };
      });
      const outlines = () =>
        page.locator("[data-drop-reading]").allTextContents();
      const clip = (name: string) =>
        page.locator("[data-slot=timeline-clip-header]", { hasText: name });
      await dropChord(page, '[data-track="track-1"]', "First", 4);
      await dropChord(page, "[data-add-track]", "Second", 2);
      await clip("Second").waitFor();
      assert(
        (await outlines()).join() === "Reading First…",
        "the first is still said to be read"
      );
      await clip("First").waitFor();
      assert((await outlines()).length === 0, "then no outline is left");
    },

  "ARR-006: an audio file dropped on the add-track row makes an audio track of its own":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, "[data-add-track]", "Pad take", 2);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Pad take" })
        .waitFor();
      assert(
        (await laneIds(page)).length === TEST_LANES.length + 1,
        "a track is added for the file"
      );
      assert(
        (await clipNames(page)).includes("Pad take"),
        "its clip is named after it"
      );
    },

  "ARR-009: a new project holds two MIDI tracks, two audio tracks and two returns":
    async (browser) => {
      const page = await open(browser);
      const lanes = await laneIds(page);
      assert(
        JSON.stringify(lanes) === JSON.stringify(TEST_LANES),
        `the lanes are ${lanes.join(", ")}`
      );
      await Promise.all(
        ["1 MIDI", "2 MIDI", "3 Audio", "4 Audio", "A Reverb", "B Delay"].map(
          (name) => page.getByText(name, { exact: true }).first().waitFor()
        )
      );
    },

  "ARR-010: a track's header dragged takes its place among the others, the returns staying last, Escape putting it back, one step of undo":
    async (browser) => {
      const page = await open(browser);
      const order = async () => (await laneIds(page)).join(" ");
      const first = TEST_LANES.join(" ");
      const from = await middleOf(page, "1 MIDI");
      const to = await middleOf(page, "3 Audio");
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y + 10, { steps: 8 });
      await page.locator("[data-moving]").first().waitFor();
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await page.waitForTimeout(300);
      assert((await order()) === first, `Escape leaves ${await order()}`);
      await drag(page, from, { x: to.x, y: to.y + 10 });
      await page.waitForTimeout(300);
      const moved = "track-4 track-1 track-3 track-2 return-1 return-2";
      assert(
        (await order()) === moved,
        `dropped, the order is ${await order()}`
      );
      await page.keyboard.press("ControlOrMeta+z");
      await page.waitForTimeout(300);
      assert(
        (await order()) === first,
        `undone, the order is ${await order()}`
      );
      await header(page, "1 MIDI").focus();
      await page.keyboard.press("ControlOrMeta+ArrowDown");
      await page.waitForTimeout(300);
      assert(
        (await order()) === "track-4 track-3 track-1 track-2 return-1 return-2",
        `moved by Cmd+Down, the order is ${await order()}`
      );
      // Past the returns, it stays over them.
      await drag(page, await middleOf(page, "1 MIDI"), {
        ...(await middleOf(page, "B Delay")),
      });
      await page.waitForTimeout(300);
      assert(
        (await order()) === "track-4 track-1 track-2 track-3 return-1 return-2",
        `dropped on the last return, the order is ${await order()}`
      );
    },

  "ARR-011: a track's edge dragged, or moved by its arrows, sets its height, and the others share what is left":
    async (browser) => {
      const page = await open(browser);
      const rest = await heightOf(page, "track-3");
      const edge = await page
        .locator(
          '[data-track-name="track-3"] [data-slot=timeline-track-resize-handle]'
        )
        .boundingBox();
      assert(edge, "the track has an edge");
      const at = { x: edge.x + 40, y: edge.y + edge.height / 2 };
      await drag(page, at, { x: at.x, y: at.y + 40 });
      const tall = await heightOf(page, "track-3");
      assert(Math.abs(tall - rest - 40) < 4, `dragged, it is ${tall} px tall`);
      assert((await heightOf(page, "track-4")) < rest, "the others share less");
      await page.getByRole("slider", { name: "1 MIDI height" }).focus();
      await page.keyboard.press("ArrowUp");
      const stepped = await heightOf(page, "track-3");
      assert(stepped !== tall, `an arrow leaves it at ${stepped} px`);
      assert(
        Math.abs(
          (await heightOf(page, "track-4")) - (await heightOf(page, "track-1"))
        ) < 1,
        "the others are as tall as each other"
      );
    },

  "ARR-012: a track folds to a strip by its caret or U, its clips inside it, and Option+U unfolds every one":
    async (browser) => {
      const page = await withChord(browser);
      const open_ = await heightOf(page, "track-1");
      await page.getByRole("button", { name: "Fold 3 Audio" }).click();
      const folded = await heightOf(page, "track-1");
      assert(folded < open_ / 2, `folded, it is ${folded} px tall`);
      const clip = await page
        .locator("[data-slot=timeline-clip]")
        .boundingBox();
      const lane = await page.locator('[data-track="track-1"]').boundingBox();
      assert(
        clip &&
          lane &&
          clip.y >= lane.y - 1 &&
          clip.y + clip.height <= lane.y + lane.height + 1,
        "its clip stays inside the strip"
      );
      await header(page, "1 MIDI").click();
      await page.keyboard.press("u");
      assert(
        (await heightOf(page, "track-3")) <= folded + 1,
        "U folds the track picked"
      );
      await page.keyboard.press("Alt+u");
      await page.waitForTimeout(100);
      const folds = await page
        .locator('[data-track-action="fold"]')
        .evaluateAll((all) =>
          all.map((each) => each.getAttribute("aria-expanded"))
        );
      assert(
        folds.every((each) => each === "true"),
        `the folds are ${folds.join(" ")}`
      );
    },

  "ARR-014: a drag across lanes selects time, which is copied, pasted, duplicated, joined and deleted, each one step of undo":
    async (browser) => {
      const page = await withChord(browser);
      const across = async (from: number, to: number) =>
        drag(
          page,
          await placeOn(page, "track-1", from + 0.3),
          await placeOn(page, "track-1", to - 0.3)
        );
      await across(8, 16);
      assert(
        (await stretch(page)) === "8 to 16",
        `selected, ${await stretch(page)}`
      );
      await page.keyboard.press("ControlOrMeta+c");
      const there = await placeOn(page, "track-1", 48);
      await page.mouse.click(there.x, there.y);
      await page.keyboard.press("ControlOrMeta+v");
      await clipsAre(page, "track-1", "0+32 48+8");
      await page.keyboard.press("ControlOrMeta+z");
      await clipsAre(page, "track-1", "0+32");
      await across(8, 16);
      await page.keyboard.press("Delete");
      await clipsAre(page, "track-1", "0+8 16+16");
      await page.keyboard.press("ControlOrMeta+z");
      await clipsAre(page, "track-1", "0+32");
      await across(24, 32);
      await page.keyboard.press("ControlOrMeta+d");
      await clipsAre(page, "track-1", "0+32 32+8");
      assert(
        (await stretch(page)) === "32 to 40",
        `the copy is selected, ${await stretch(page)}`
      );
      await across(24, 40);
      await page.keyboard.press("ControlOrMeta+j");
      await clipsAre(page, "track-1", "0+24 24+16");
      await page.keyboard.press("Escape");
      assert((await stretch(page)) === "", "Escape lets go of it");
    },

  "ARR-014: with Shift, the keys work on the time itself, on every track":
    async (browser) => {
      const page = await withChord(browser);
      await dropChord(page, '[data-track="track-2"]', "other", 16);
      await clipsAre(page, "track-2", "0+32");
      await drag(
        page,
        await placeOn(page, "track-1", 8.3),
        await placeOn(page, "track-1", 15.7)
      );
      await page.keyboard.press("ControlOrMeta+Shift+d");
      await clipsAre(page, "track-1", "0+16 16+8 24+16");
      await clipsAre(page, "track-2", "0+16 16+8 24+16");
      await page.keyboard.press("ControlOrMeta+z");
      await clipsAre(page, "track-1", "0+32");
      await drag(
        page,
        await placeOn(page, "track-1", 8.3),
        await placeOn(page, "track-1", 15.7)
      );
      await page.keyboard.press("ControlOrMeta+Shift+x");
      await clipsAre(page, "track-1", "0+8 8+16");
      await clipsAre(page, "track-2", "0+8 8+16");
    },

  "ARR-007: an AIFF file, which Chrome does not decode, is a clip too, and a file that is no sound is left out and said":
    async (browser) => {
      const page = await open(browser);
      await dropFile(page, '[data-track="track-1"]', AIFF);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Tone" })
        .waitFor();
      const [clip] = await clipsShown(page);
      // Two seconds, about 4 beats at 120 BPM: its tempo is read from its sound.
      assert(
        clip && Math.abs(clip.length - 4) < 0.5,
        `it lasts ${clip?.length} beats`
      );
      await dropFile(page, '[data-track="track-2"]', {
        bytes: new Uint8Array(64),
        name: "Broken.wav",
        type: "audio/wav",
      });
      await page
        .getByText("Broken.wav is a sound this browser cannot read.")
        .waitFor();
      assert((await clipsShown(page)).length === 1, "it makes no clip");
    },

  "ARR-016: M puts a locator at the cursor, a press goes to it, Option and an arrow from one to the next, and it is dragged, named and deleted":
    async (browser) => {
      const page = await open(browser);
      const cursorTo = async (beat: number) => {
        const there = await placeOn(page, "track-4", beat);
        await page.mouse.click(there.x, there.y);
      };
      const mark = page.locator("[data-marker]");
      const names = async () =>
        (
          await mark.evaluateAll((all) =>
            all.map((each) => each.getAttribute("aria-label"))
          )
        ).join(" | ");
      await cursorTo(40);
      await page.keyboard.press("m");
      await mark.first().waitFor();
      await cursorTo(80);
      await page.keyboard.press("m");
      assert(
        (await names()) === "Marker Marker 1, 11.1.1 | Marker Marker 2, 21.1.1",
        `the locators are ${await names()}`
      );
      await page.keyboard.press("Alt+ArrowLeft");
      await reaches(page, "11.1.1");
      await page.keyboard.press("Alt+ArrowRight");
      await reaches(page, "21.1.1");
      await mark.first().click();
      await reaches(page, "11.1.1");
      const box = await mark.first().boundingBox();
      const to = await placeOn(page, "track-4", 24);
      assert(box, "the locator is drawn");
      await drag(
        page,
        { x: box.x + 4, y: box.y + 4 },
        { x: to.x + 4, y: box.y + 4 }
      );
      await page.locator('[aria-label="Marker Marker 1, 7.1.1"]').waitFor();
      await page.keyboard.press("ControlOrMeta+z");
      await page.locator('[aria-label="Marker Marker 1, 11.1.1"]').waitFor();
      await mark.first().focus();
      await page.keyboard.press("Enter");
      await page.keyboard.type("Verse");
      await page.keyboard.press("Enter");
      await page.locator('[aria-label="Marker Verse, 11.1.1"]').focus();
      await page.keyboard.press("Delete");
      await page.waitForTimeout(100);
      assert(
        (await names()) === "Marker Marker 2, 21.1.1",
        `left, ${await names()}`
      );
    },

  "ARR-016: time taken out moves the locators after it with the clips, and takes those inside":
    async (browser) => {
      const page = await withChord(browser);
      await times(2, async (index) => {
        const there = await placeOn(page, "track-4", index ? 64 : 16);
        await page.mouse.click(there.x, there.y);
        await page.keyboard.press("m");
      });
      await drag(
        page,
        await placeOn(page, "track-1", 8.3),
        await placeOn(page, "track-1", 23.7)
      );
      await page.keyboard.press("ControlOrMeta+Shift+x");
      await clipsAre(page, "track-1", "0+8 8+8");
      const marks = await page
        .locator("[data-marker]")
        .evaluateAll((all) =>
          all.map((each) => each.getAttribute("aria-label")).join()
        );
      assert(marks === "Marker Marker 2, 13.1.1", `the locators are ${marks}`);
    },

  "ARR-017: a signature typed on the ruler counts the bars from there on, moves by the arrows a bar, and Delete takes it away":
    async (browser) => {
      const page = await open(browser);
      const ruler = await page
        .locator("[data-slot=timeline-ruler]")
        .boundingBox();
      const place = await placeOn(page, "track-4", 32);
      assert(ruler, "the ruler is there");
      await page.mouse.dblclick(place.x, ruler.y + ruler.height / 2);
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.type("3/4");
      await page.keyboard.press("Enter");
      const change = page.locator(
        '[data-slot=timeline-meter-change][aria-label="Signature 3/4, 9.1.1"]'
      );
      await change.waitFor();
      // 48 beats are 8 bars of 4, then 5 of 3 and a beat.
      const there = await placeOn(page, "track-4", 48);
      await page.mouse.click(there.x, there.y);
      await reaches(page, "14.2.1");
      await change.focus();
      await page.keyboard.press("ArrowRight");
      await page.locator('[aria-label="Signature 3/4, 10.1.1"]').waitFor();
      await page.keyboard.press("Delete");
      await page
        .locator('[aria-label^="Signature 3/4"]')
        .waitFor({ state: "detached" });
    },

  "ARR-018: the arrows move the cursor by the grid and from track to track, Home and End to the ends, Page Up and Down by clip edges":
    async (browser) => {
      const page = await withChord(browser);
      const there = await placeOn(page, "track-1", 40);
      await page.mouse.click(there.x, there.y);
      const said = () =>
        page
          .getByRole("slider", { name: "Insert marker" })
          .getAttribute("aria-valuetext");
      const pressed = async (key: string, wanted: string) => {
        await page.keyboard.press(key);
        await page.waitForTimeout(60);
        assert(
          (await said()) === wanted,
          `${key}: the cursor is at ${await said()}, not ${wanted}`
        );
      };
      await pressed("ArrowRight", "13.1.1, 3 Audio");
      await pressed("ArrowLeft", "11.1.1, 3 Audio");
      await pressed("PageUp", "9.1.1, 3 Audio");
      await pressed("ArrowDown", "9.1.1, 4 Audio");
      await pressed("ArrowUp", "9.1.1, 3 Audio");
      await pressed("End", "65.1.1, 3 Audio");
      await pressed("Home", "1.1.1, 3 Audio");
    },

  "ARR-019: a clip moves along its track and to one that takes it, never to another kind's, and Option copies it":
    async (browser) => {
      const page = await withChord(browser);
      const title = (track: string, beat: number) =>
        placeOn(page, track, beat, 8);
      await drag(page, await title("track-1", 4), await title("track-1", 20));
      await clipsAre(page, "track-1", "16+32");
      await drag(page, await title("track-1", 20), await title("track-2", 20));
      await clipsAre(page, "track-2", "16+32");
      assert((await clipsOf(page, "track-1")) === "", "it left its track");
      await drag(
        page,
        await title("track-2", 20),
        await title("track-2", 68),
        "Alt"
      );
      await clipsAre(page, "track-2", "16+32 64+32");
      await drag(page, await title("track-2", 20), await title("track-3", 20));
      await page.waitForTimeout(200);
      assert(
        (await clipsOf(page, "track-3")) === "",
        "a MIDI track takes no sound"
      );
      await drag(page, await title("track-2", 68), await title("return-1", 68));
      await page.waitForTimeout(200);
      assert(
        (await clipsOf(page, "return-1")) === "",
        "a return takes none either"
      );
      assert(
        (await clipsShown(page)).length === 2,
        "both clips are still there"
      );
    },

  "ARR-020: Cmd+J makes one clip of a stretch of notes, each where it sounded, and one undo takes it back":
    async (browser) => {
      const page = await open(browser);
      await dropFile(page, '[data-track="track-4"]', NOTES);
      await clipsAre(page, "track-4", "0+8");
      await pickClip(page, "track-4", 0);
      await page.keyboard.press("ControlOrMeta+d");
      await clipsAre(page, "track-4", "0+8 8+8");
      await drag(
        page,
        await placeOn(page, "track-4", 19),
        await placeOn(page, "track-4", 0.3)
      );
      await page.keyboard.press("ControlOrMeta+j");
      await clipsAre(page, "track-4", "0+16");
      // Joined, the clip view shows its notes, not that it is joined.
      const view = await showClip(page, "track-4", 0);
      const notes = view.locator('[data-slot="piano-roll-note"]');
      await notes.nth(3).waitFor();
      assert((await notes.count()) === 4, "the clip joined shows its 4 notes");
      await page.keyboard.press("ControlOrMeta+z");
      await clipsAre(page, "track-4", "0+8 8+8");
    },

  "ARR-021: a sideways swipe at the end of a scroll does not reach the browser's back":
    async (browser) => {
      const page = await open(browser);
      const behavior = await page.evaluate(() =>
        [document.documentElement, document.body]
          .map((element) => getComputedStyle(element).overscrollBehaviorX)
          .join()
      );
      assert(behavior === "none,none", `the page overscrolls as ${behavior}`);
    },

  "ARR-022: a track removed and the page loaded again, a new track takes an id of its own":
    async (browser) => {
      const page = await open(browser);
      await header(page, "4 Audio").click();
      await page.keyboard.press("Delete");
      await page.waitForFunction(
        () => document.querySelectorAll("[data-track]").length === 5
      );
      await page.waitForTimeout(1200);
      await waitSaved(page);
      await page.reload();
      await page.waitForSelector("[data-track]", { timeout: 30_000 });
      await page.keyboard.press("Control+t");
      await page.keyboard.press("Control+t");
      await page.waitForFunction(
        () => document.querySelectorAll("[data-track]").length === 7
      );
      const ids = await laneIds(page);
      assert(
        new Set(ids).size === ids.length,
        `two tracks share an id: ${ids.join()}`
      );
    },

  "ARR-025: files dropped in the room under the tracks make tracks, and let go where nothing takes them never leave the page":
    async (browser) => {
      const page = await open(browser);
      // Folded, the tracks leave room under them.
      await page
        .getByRole("button", { name: "Fold 1 MIDI" })
        .click({ modifiers: ["Alt"] });
      const room = await page.locator("[data-under-tracks]").boundingBox();
      assert(room && room.height >= 48, `the room is ${room?.height} px tall`);
      const carried = (selector: string) =>
        page.evaluate((target) => {
          const transfer = new DataTransfer();
          transfer.items.add(new File([new Uint8Array(8)], "Take.wav"));
          const event = (type: string) =>
            new DragEvent(type, {
              bubbles: true,
              cancelable: true,
              dataTransfer: transfer,
            });
          const element = document.querySelector(target);
          // Not taken, a drop would have the browser open the file.
          return [
            element?.dispatchEvent(event("dragover")),
            element?.dispatchEvent(event("drop")),
          ].join();
        }, selector);
      const refused = await Promise.all(
        ['[data-slot="device-browser"]', "#panel", "header"].map(carried)
      );
      assert(
        refused.every((each) => each === "false,false"),
        `let go there: ${refused.join(" ")}`
      );
      await dropChord(page, "[data-under-tracks]", "Under", 2);
      await header(page, "Under").waitFor();
    },

  "ARR-027: a track's switches hold their state, Solo blue and Mute amber as in the mixer, Arm lit while the track is armed":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("tab", { name: "Mixer" }).click();
      const tint = async (name: string) => {
        const both = page.getByRole("button", { exact: true, name });
        const off = await both
          .first()
          .evaluate((each) => getComputedStyle(each).backgroundColor);
        await both.first().click();
        await page.waitForTimeout(250);
        const said = await both.evaluateAll((all) =>
          all.map(
            (each) =>
              `${each.getAttribute("aria-pressed")} ${getComputedStyle(each).backgroundColor}`
          )
        );
        assert(
          said.length === 2 && said[0] === said[1],
          `${name} reads ${said.join(" and ")}`
        );
        assert(
          said[0]?.startsWith("true ") && !said[0].endsWith(off),
          `${name} is lit: ${said[0]}`
        );
        return said[0];
      };
      const solo = await tint("Solo 3 Audio");
      const mute = await tint("Mute 3 Audio");
      assert(solo !== mute, "each has its color");
      const arm = page.getByRole("button", {
        exact: true,
        name: "Arm 3 Audio",
      });
      await arm.first().click();
      assert(
        (await arm.first().getAttribute("aria-pressed")) === "true",
        "it is armed"
      );
    },

  "ARR-023: the bar under the tracks shows the stretch in view: zoomed in, its thumb is that share of it, and dragged it scrolls the view with it":
    async (browser) => {
      const page = await open(browser);
      const box = async (slot: string) => {
        const found = await page.locator(`[data-slot=${slot}]`).boundingBox();
        assert(found, `${slot} is drawn`);
        return found;
      };
      const bar = await box("timeline-scrollbar");
      const inView = () =>
        page.locator("[data-slot=timeline-viewport]").evaluate((view) => ({
          left: view.scrollLeft,
          whole: view.scrollWidth,
        }));
      assert(
        (await box("timeline-scroll-thumb")).width > bar.width - 2,
        "the whole song is in view at first"
      );
      const there = await placeOn(page, "track-4", 128);
      await page.mouse.click(there.x, there.y);
      await page.keyboard.press("=");
      await page.keyboard.press("=");
      await page.waitForTimeout(300);
      const thumb = await box("timeline-scroll-thumb");
      const share = await page.evaluate(() => {
        const lane = document
          .querySelector("[data-track]")
          ?.getBoundingClientRect();
        const ruler = document
          .querySelector("[data-slot=timeline-scrollbar]")
          ?.getBoundingClientRect();
        return (ruler?.width ?? 0) / (lane?.width ?? 1);
      });
      assert(
        share < 0.9 && Math.abs(thumb.width / bar.width - share) < 0.02,
        `the thumb is ${thumb.width / bar.width} of the bar, the view ${share} of the song`
      );
      const before = await inView();
      const y = bar.y + bar.height / 2;
      const middle = thumb.x + thumb.width / 2;
      await drag(page, { x: middle, y }, { x: middle - 60, y });
      await page.waitForTimeout(100);
      const moved = await box("timeline-scroll-thumb");
      assert(
        Math.abs(thumb.x - 60 - moved.x) < 2,
        `the thumb went from ${thumb.x} to ${moved.x}`
      );
      assert((await inView()).left < before.left, "the view scrolled with it");
      await drag(
        page,
        { x: middle - 60, y },
        { x: bar.x + bar.width + 200, y }
      );
      const last = await box("timeline-scroll-thumb");
      assert(
        Math.abs(last.x + last.width - bar.x - bar.width) < 2,
        "it stops at the bar's end"
      );
    },

  "ARR-024: a loop too narrow for its handles keeps them apart, shows its true length, and its end follows the pointer":
    async (browser) => {
      const page = await open(browser);
      const region = page
        .locator("#arrangement [data-slot=timeline-region]")
        .first();
      const part = async (name: string) => {
        const found = await region
          .locator(`[data-slot=timeline-region${name}]`)
          .boundingBox();
        return found;
      };
      const end = await part("-end");
      const start = await part("-start");
      assert(end && start, "the loop has its handles");
      const y = end.y + end.height / 2;
      const x = end.x + end.width / 2;
      await drag(page, { x, y }, { x: start.x + 8, y });
      const [whole, first, last] = [
        await region.boundingBox(),
        await part("-start"),
        await part("-end"),
      ];
      assert(whole && first && last, "the loop is still drawn");
      // Two bars, 29 px long at this zoom, drawn at least 32 px wide.
      assert(
        whole.width >= 32 && last.x - first.x > 24,
        `it is ${whole.width} px wide`
      );
      assert(
        first.x >= whole.x - 1 &&
          last.x + last.width <= whole.x + whole.width + 1,
        "its handles are inside it"
      );
      const from = last.x + last.width / 2;
      const to = await placeOn(page, "track-4", 32);
      await drag(page, { x: from, y }, { x: to.x, y });
      const grown = await part("-end");
      assert(
        grown && Math.abs(grown.x - to.x) < 4,
        `dragged to ${to.x}, its end is at ${grown?.x}`
      );
      assert(
        Math.abs(((await part("-start"))?.x ?? 0) - first.x) < 1,
        "its start stays"
      );
    },

  "ARR-028: the Add track button adds an audio, a MIDI or a return track, the return last, each one step of undo":
    async (browser) => {
      const page = await open(browser);
      const add = async (kind: string) => {
        await page
          .getByRole("button", { exact: true, name: "Add track" })
          .click();
        await page.getByRole("menuitem", { exact: true, name: kind }).click();
      };
      const lanesAre = (count: number) =>
        page.waitForFunction(
          (wanted) =>
            document.querySelectorAll("[data-track]").length === wanted,
          count
        );
      await add("Return track");
      await lanesAre(TEST_LANES.length + 1);
      const last = (await laneIds(page)).at(-1);
      assert(
        last && !TEST_LANES.includes(last),
        `the new return is last: ${last}`
      );
      await page.getByRole("tab", { name: "Mixer" }).click();
      await page
        .locator('[data-slot="mixer-strip"][aria-label="C Return"]')
        .waitFor();
      await page.keyboard.press("ControlOrMeta+z");
      await lanesAre(TEST_LANES.length);
      await add("Audio track");
      await add("MIDI track");
      await lanesAre(TEST_LANES.length + 2);
      assert(
        (await laneIds(page)).slice(-2).join() === "return-1,return-2",
        "the returns stay last"
      );
    },
};
