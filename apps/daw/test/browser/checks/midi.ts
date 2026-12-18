/** The checks of docs/daw-spec/midi.md. */
import { writeMidiFile } from "@/lib/engine/files";
import {
  assert,
  type Checks,
  clipNames,
  deviceNames,
  dropFile,
  laneIds,
  open,
  waitSaved,
} from "../helpers";

/** A MIDI file of one part: two chords' roots, a bar each at 120 BPM. */
const CHORDS = {
  bytes: writeMidiFile(
    [
      { id: 1, length: 16, pitch: 60, start: 0, velocity: 0.8 },
      { id: 2, length: 16, pitch: 64, start: 16, velocity: 0.8 },
    ],
    { bpm: 120 }
  ),
  name: "Chords.mid",
  type: "audio/midi",
};

const LANES = 6;
/** The scale button of the note bar, its scale out or lit. */
const SCALE_OFF = /^Scale, .+, off$/;
const SCALE_ON = /^Scale, [^,]+$/;

/** Whether the clip named `name` lies on the lane of `track`, and how far from its start, in px. */
const clipOn = (
  page: Awaited<ReturnType<typeof open>>,
  track: string,
  name: string
) =>
  page.evaluate(
    ({ lane: id, named }) => {
      const lane = document
        .querySelector(`[data-track="${id}"]`)
        ?.getBoundingClientRect();
      const clip = [...document.querySelectorAll("[data-slot=timeline-clip]")]
        .find((each) => each.textContent?.includes(named))
        ?.getBoundingClientRect();
      return lane &&
        clip &&
        clip.top >= lane.top - 1 &&
        clip.bottom <= lane.bottom + 1
        ? clip.left - lane.left
        : null;
    },
    { lane: track, named: name }
  );

export const checks: Checks = {
  "MID-008: a MIDI file dropped on the add-track row makes a MIDI track of its part, its instrument and its clip from the start":
    async (browser) => {
      const page = await open(browser);
      const before = await laneIds(page);
      await dropFile(page, "[data-add-track]", CHORDS);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Chords" })
        .waitFor();
      const after = await laneIds(page);
      assert(after.length === LANES + 1, "a track is added for the part");
      const made = after.find((id) => !before.includes(id));
      assert(made, "the new track has a lane");
      const from = await clipOn(page, made, "Chords");
      assert(
        from !== null && from < 4,
        "its clip lies on its lane, from the start"
      );
      // The track made is selected: the device view shows its instrument.
      assert(
        (await deviceNames(page, ["Pocket Synth"])).length > 0,
        "the part plays the Pocket Synth, as one with no program does"
      );
    },

  "MID-008: a MIDI file dropped on a MIDI track is a clip there, where it was dropped; an audio track takes none":
    async (browser) => {
      const page = await open(browser);
      await dropFile(page, '[data-track="track-3"]', CHORDS, 200);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Chords" })
        .waitFor();
      const from = await clipOn(page, "track-3", "Chords");
      assert(
        from !== null && from > 100,
        `the clip lies on the MIDI track, from where it was dropped (${from} px)`
      );
      assert((await laneIds(page)).length === LANES, "no track is added");
      await dropFile(page, '[data-track="track-1"]', CHORDS, 200);
      await page.getByText("goes on a MIDI track").waitFor();
      assert(
        (await clipNames(page)).length === 1,
        "nothing is laid on the audio track"
      );
    },

  "MID-009: Import MIDI or MusicXML lays the files picked as on the add-track row":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("menuitem", { name: "File", exact: true }).click();
      const chooser = page.waitForEvent("filechooser");
      await page
        .getByRole("menuitem", { name: "Import MIDI or MusicXML…" })
        .click();
      await (await chooser).setFiles({
        buffer: Buffer.from(CHORDS.bytes),
        mimeType: CHORDS.type,
        name: CHORDS.name,
      });
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Chords" })
        .waitFor();
      assert(
        (await laneIds(page)).length === LANES + 1,
        "a track is added for the part"
      );
    },
  "MID-010: a clip of notes keeps its swing, the step it swings by and its scale, lit again as it is shown":
    async (browser) => {
      const page = await open(browser);
      const shown = async () => {
        const clip = await page
          .locator('[data-slot="timeline-clip"]', { hasText: "Chords" })
          .boundingBox();
        assert(clip, "the MIDI file has a clip");
        await page.mouse.click(
          clip.x + Math.min(20, clip.width / 2),
          clip.y + 6
        );
        const view = page.locator("[data-clip-view]");
        if ((await view.getAttribute("data-open")) === null) {
          await page.locator('[data-clip-view-action="toggle"]').click();
        }
        return view;
      };
      await dropFile(page, "[data-add-track]", CHORDS);
      await page.locator("[data-track-label]", { hasText: "Chords" }).waitFor();
      let view = await shown();
      const swing = view.getByLabel("Swing", { exact: true });
      await swing.fill("60");
      await swing.press("Enter");
      await view.getByRole("button", { name: "Swing by: Sixteenths" }).click();
      await page.getByRole("menuitemradio", { name: "Eighths" }).click();
      await view.getByRole("button", { name: SCALE_OFF }).click();
      await page.getByRole("menuitemcheckbox", { name: "Show scale" }).click();
      await page.keyboard.press("Escape");
      const lit = await view
        .getByRole("button", { name: SCALE_ON })
        .getAttribute("aria-label");
      await waitSaved(page);
      await page.reload();
      await page.waitForSelector("[data-track]", { timeout: 30_000 });
      view = await shown();
      assert(
        (await view.getByLabel("Swing", { exact: true }).inputValue()) === "60",
        "the clip swings by 60% again"
      );
      await view.getByRole("button", { name: "Swing by: Eighths" }).waitFor();
      await view
        .getByRole("button", { exact: true, name: lit ?? "" })
        .waitFor();
    },
  "MID-011: Up and Down move the notes by steps of the clip's scale, else semitones, and Fit to scale is off while no scale is lit":
    async (browser) => {
      const page = await open(browser);
      await dropFile(page, "[data-add-track]", CHORDS);
      await page.locator("[data-track-label]", { hasText: "Chords" }).waitFor();
      const clip = await page
        .locator('[data-slot="timeline-clip"]', { hasText: "Chords" })
        .boundingBox();
      assert(clip, "the MIDI file has a clip");
      await page.mouse.click(clip.x + Math.min(20, clip.width / 2), clip.y + 6);
      const view = page.locator("[data-clip-view]");
      if ((await view.getAttribute("data-open")) === null) {
        await page.locator('[data-clip-view-action="toggle"]').click();
      }
      const pitches = () =>
        view
          .locator('[data-slot="piano-roll-note"]')
          .evaluateAll((notes) =>
            notes.map((note) => note.getAttribute("aria-label")?.split(",")[0])
          );
      const pitchMenu = async () => {
        await view.getByRole("button", { exact: true, name: "Notes" }).click();
        await page.getByRole("menuitem", { name: "Pitch" }).click();
      };
      await pitchMenu();
      assert(
        await page.getByRole("menuitem", { name: "Fit to scale" }).isDisabled(),
        "Fit to scale is off with no scale lit"
      );
      await page.getByRole("menuitem", { exact: true, name: "Up" }).click();
      const semitones = await pitches();
      assert(
        semitones.join() === "C#4,F4",
        `up a semitone: ${semitones.join()}`
      );
      await page.keyboard.press("Meta+KeyZ");
      await view.getByRole("button", { name: SCALE_OFF }).click();
      await page.getByRole("menuitemcheckbox", { name: "Show scale" }).click();
      // Its button closes the scale's menu again.
      await view.getByRole("button", { name: SCALE_ON }).click();
      await page
        .getByRole("menuitemcheckbox", { name: "Show scale" })
        .waitFor({ state: "hidden" });
      await pitchMenu();
      await page.getByRole("menuitem", { exact: true, name: "Up" }).click();
      const stepped = await pitches();
      assert(
        stepped.join() === "D4,F4",
        `up a step of C major: ${stepped.join()}`
      );
    },

  "MID-007: the roll's keys are black and white, and a pressed one takes the accent color":
    async (browser) => {
      const page = await open(browser);
      await dropFile(page, "[data-add-track]", CHORDS);
      const clip = page.locator('[data-slot="timeline-clip"]', {
        hasText: "Chords",
      });
      await clip.waitFor();
      const box = await clip.boundingBox();
      assert(box, "the MIDI file has a clip");
      await page.mouse.click(box.x + 12, box.y + 6);
      const view = page.locator("[data-clip-view]");
      if ((await view.getAttribute("data-open")) === null) {
        await page.locator('[data-clip-view-action="toggle"]').click();
      }
      const keyboard = view.locator('[data-slot="piano-roll-keys"]');
      await keyboard.waitFor();
      const fill = (name: string) =>
        keyboard
          .getByRole("button", { exact: true, name })
          .evaluate((each) => getComputedStyle(each).backgroundColor);
      const [white, black] = [await fill("C4"), await fill("C#4")];
      assert(white !== black, `black and white keys are both ${white}`);
      const key = keyboard.getByRole("button", { exact: true, name: "C#4" });
      await key.hover();
      await page.mouse.down();
      await page.waitForTimeout(250);
      const pressed = await fill("C#4");
      const accent = await page.evaluate(() => {
        const probe = document.createElement("i");
        probe.className = "bg-primary";
        document.body.append(probe);
        const color = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return color;
      });
      await page.mouse.up();
      assert(
        pressed === accent && pressed !== black,
        `pressed, a black key is ${pressed}, the accent ${accent}`
      );
    },
};
