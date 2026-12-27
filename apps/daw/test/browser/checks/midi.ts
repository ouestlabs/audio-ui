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
  showClip,
  started,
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

/** A MIDI file of one part: a run of 300 sixteenths. */
const RUN = {
  bytes: writeMidiFile(
    Array.from({ length: 300 }, (_, at) => ({
      id: at + 1,
      length: 1,
      pitch: 48 + (at % 24),
      start: at,
      velocity: 0.8,
    })),
    { bpm: 120 }
  ),
  name: "Run.mid",
  type: "audio/midi",
};

/** What a page holds of React's commits, through the hook its developer tools use. */
interface Fiber {
  alternate: Fiber | null;
  child: Fiber | null;
  flags: number;
  memoizedProps: { note?: unknown } | null;
  sibling: Fiber | null;
  type: unknown;
}
interface Counted {
  __REACT_DEVTOOLS_GLOBAL_HOOK__: unknown;
  drawn: { commits: number; most: number; notes: number };
}

/** Run in the page before it loads: counts React's commits, the components given a note they draw, and the most of them in one commit. */
const countNotesDrawn = () => {
  const page = window as unknown as Counted;
  page.drawn = { commits: 0, most: 0, notes: 0 };
  const count = (first: Fiber | null) => {
    for (let at = first; at; at = at.sibling) {
      // The flag of a component that ran.
      if (at.flags % 2 === 1 && typeof at.type !== "string") {
        page.drawn.notes += at.memoizedProps?.note ? 1 : 0;
      }
      // Children React skipped are the last commit's, their flags old.
      if (!at.alternate || at.child !== at.alternate.child) {
        count(at.child);
      }
    }
  };
  page.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    inject: () => 1,
    onCommitFiberRoot: (_: number, root: { current: Fiber }) => {
      const before = page.drawn.notes;
      page.drawn.commits += 1;
      count(root.current);
      page.drawn.most = Math.max(page.drawn.most, page.drawn.notes - before);
    },
    supportsFiber: true,
  };
};

export const checks: Checks = {
  "PRF-007: a clip opens on its notes a batch at a time, and a play and a stop draw none of them again":
    async (browser) => {
      const context = await browser.newContext({
        viewport: { height: 1000, width: 1440 },
      });
      const shared = await context.newPage();
      await shared.addInitScript(countNotesDrawn);
      const page = await open(browser, { shared });
      const before = await laneIds(page);
      await dropFile(page, "[data-add-track]", RUN);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Run" })
        .waitFor();
      const made = (await laneIds(page)).find((id) => !before.includes(id));
      assert(made, "the new track has a lane");
      const drawn = () =>
        page.evaluate(() => {
          const { drawn: now } = window as unknown as Counted;
          const said = { ...now };
          now.commits = 0;
          now.most = 0;
          now.notes = 0;
          return said;
        });
      await showClip(page, made, 0);
      await page.waitForFunction(
        () =>
          document.querySelectorAll('[data-slot="piano-roll-note"]').length ===
            300 &&
          document.querySelectorAll('[data-slot="piano-roll-velocity"]')
            .length === 300
      );
      await page.waitForTimeout(300);
      const opened = await drawn();
      assert(
        opened.most < opened.notes / 2,
        `one commit drew ${opened.most} of the ${opened.notes} parts of notes`
      );
      await page.keyboard.press("Space");
      await started(page);
      await page.waitForTimeout(800);
      await page.keyboard.press("Space");
      await page.waitForTimeout(300);
      const { commits, notes } = await drawn();
      assert(commits > 0, "the play is drawn");
      assert(notes === 0, `${notes} parts of notes were drawn again`);
    },

  "PRF-007: a zoom of the clip open restyles none of its notes, and each stays at its time":
    async (browser) => {
      const page = await open(browser);
      const before = await laneIds(page);
      await dropFile(page, "[data-add-track]", RUN);
      await page
        .locator("[data-slot=timeline-clip-header]", { hasText: "Run" })
        .waitFor();
      const made = (await laneIds(page)).find((id) => !before.includes(id));
      assert(made, "the new track has a lane");
      await showClip(page, made, 0);
      await page.waitForFunction(
        () =>
          document.querySelectorAll('[data-slot="piano-roll-note"]').length ===
          300
      );
      // A pinch in, then out: the unit the notes inherit, the lane's width and where along it the last note is drawn, at each frame.
      const steps = await page.evaluate(async () => {
        const grid = document.querySelector<HTMLElement>(
          '[data-slot="piano-roll-grid"]'
        );
        const last = [
          ...document.querySelectorAll<HTMLElement>(
            '[data-slot="piano-roll-note"]'
          ),
        ].at(-1);
        if (!(grid && last)) {
          return [];
        }
        const { left } = grid.getBoundingClientRect();
        const said: { share: number; unit: string; width: number }[] = [];
        const step = async (turns: readonly number[]): Promise<void> => {
          const [deltaY, ...rest] = turns;
          if (deltaY === undefined) {
            return;
          }
          grid.dispatchEvent(
            new WheelEvent("wheel", {
              bubbles: true,
              cancelable: true,
              clientX: left + 300,
              ctrlKey: true,
              deltaY,
            })
          );
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          const lane = grid.getBoundingClientRect();
          said.push({
            share: (last.getBoundingClientRect().left - lane.left) / lane.width,
            unit: grid.style.getPropertyValue("--timeline-unit"),
            width: lane.width,
          });
          return step(rest);
        };
        await step([-20, -20, -20, -20, -20, 15, 15, 15, 15]);
        return said;
      });
      const widths = steps.map((step) => Math.round(step.width));
      assert(new Set(widths).size > 5, `the lane is ${widths} px wide`);
      const units = new Set(steps.map((step) => step.unit));
      assert(units.size === 1, `the unit goes through ${[...units]}`);
      const shares = steps.map((step) => step.share);
      const strayed = Math.max(...shares) - Math.min(...shares);
      assert(
        strayed * Math.max(...widths) < 2,
        `the last note strays over ${strayed} of the lane`
      );
    },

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
          await page.getByRole("tab", { name: "Clip" }).click();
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
        await page.getByRole("tab", { name: "Clip" }).click();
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
      await page.keyboard.press("ControlOrMeta+KeyZ");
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
        await page.getByRole("tab", { name: "Clip" }).click();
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
