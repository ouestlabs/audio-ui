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
