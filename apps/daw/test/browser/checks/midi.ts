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
};
