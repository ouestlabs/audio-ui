/** The checks of docs/daw-spec/arrangement.md. */
import {
  assert,
  type Checks,
  clipNames,
  dropChord,
  laneIds,
  open,
} from "../helpers";

const TEST_LANES = [
  "track-3",
  "track-4",
  "track-1",
  "track-2",
  "return-1",
  "return-2",
];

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
};
