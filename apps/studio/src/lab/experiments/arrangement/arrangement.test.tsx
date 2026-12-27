import { afterEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { arrangement } from "@/lab/experiments/arrangement";
import { ArrangementBench } from "@/lab/experiments/arrangement/arrangement.bench";
import type { BenchChange, Settings } from "@/lab/types";
import type { ArrangementPicture } from "@/lib/models/arrangement/picture";
import { CLIP_HUES } from "@/lib/models/sequence";

const DEACTIVATE = /Deactivate/;
const LOOP = /Loop/;
const LATCH = /Latch/;
const GRID = /^Grid,/;
const PASTE = /^Paste/;
const INSERT_SILENCE = /^Insert silence/;
const CURVE_TEXT = /^Curve -\d+%$/;
const SIXTY_FOUR_DIGITS = /^\d{64}$/;
const SOME_SOUND = /[1-9]/;
const IN_PX = /^\d+(\.\d+)?px$/;

// A test here takes up to 2 s, and ten times that on a busy machine. One that runs out of time goes on under the next, and fails it too.
setDefaultTimeout(30_000);

setAllow((step) => step.confirm === undefined);

afterEach(cleanup);

function bench(settings: Settings = {}, sources: string[] = []) {
  const onChange = (details: BenchChange) => {
    sources.push(details.source ?? "none");
    if (settings.cancel) {
      details.cancel();
      return false;
    }
    return true;
  };
  const props = {
    confirm: settings.confirm ? arrangement.confirm : undefined,
    onChange,
    settings,
  };
  const view = render(<ArrangementBench {...props} />);
  return {
    ...view,
    again: (next: Settings) =>
      view.rerender(<ArrangementBench {...props} settings={next} />),
  };
}

const run = async (
  steps: { action: string; args?: unknown[]; ref: string }[]
) => {
  let result:
    | Awaited<ReturnType<ReturnType<typeof getAgent>["act"]>>
    | undefined;
  await act(async () => {
    result = await getAgent().act({ steps });
  });
  return result;
};

/** The clips each track's lane draws, by name. */
const lanes = () =>
  Object.fromEntries(
    [...document.querySelectorAll("[data-track]")].map((lane) => [
      lane.getAttribute("data-track"),
      [...lane.querySelectorAll('[data-slot="timeline-clip-header"]')].map(
        (header) => header.textContent
      ),
    ])
  );

const entry = (label: string) =>
  getAgent()
    .snapshot()
    .find((each) => each.offPage !== true && each.label === label);

/** The tracks as the agent reads them. */
const tracksRead = () =>
  (
    entry("Tracks") as unknown as {
      tracks: {
        armed: boolean;
        color: string;
        folded: boolean;
        height: number | "auto";
        kind: "audio" | "midi";
        muted: boolean;
        name: string;
        soloed: boolean;
      }[];
    }
  ).tracks;
const soloed = () =>
  tracksRead()
    .filter((track) => track.soloed)
    .map((track) => track.name);

/** A browser's observer calls back once an element it observes is laid out, which the roll's axis measures from; happy-dom's never does. */
class LaidOutObserver {
  readonly #callback: ResizeObserverCallback;
  readonly #timers = new Set<ReturnType<typeof setTimeout>>();
  constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
  }
  disconnect() {
    for (const timer of this.#timers) {
      clearTimeout(timer);
    }
  }
  observe(target: Element) {
    this.#timers.add(
      setTimeout(() =>
        this.#callback(
          [
            {
              contentRect: target.getBoundingClientRect(),
              target,
            } as ResizeObserverEntry,
          ],
          this as unknown as ResizeObserver
        )
      )
    );
  }
  unobserve() {
    // Nothing to stop: it calls back once.
  }
}

describe("Arrangement, as an agent sees it", () => {
  it("reads a picture of the window: each track's clips, how loud it is across it, a MIDI track's notes", async () => {
    bench();
    const picture = () =>
      (entry("View") as unknown as { picture: ArrangementPicture }).picture;
    const whole = picture();
    expect(whole.columns).toBe(64);
    expect(whole.rows.map((row) => [row.name, row.kind])).toEqual([
      ["Drums", "audio"],
      ["Bass", "audio"],
      ["Keys", "midi"],
    ]);
    const [drums, , keys] = whole.rows;
    expect(drums?.clips.length).toBeGreaterThan(0);
    expect(drums?.peaks).toMatch(SIXTY_FOUR_DIGITS);
    expect(drums?.peaks).toMatch(SOME_SOUND);
    expect(keys?.notes?.length).toBeGreaterThan(0);
    await run([
      { action: "show", args: ["3.1", "5.1"], ref: "View" },
      { action: "mute", args: ["Bass"], ref: "Tracks" },
    ]);
    const shown = picture();
    expect(shown.range).toBe("3.1.1 to 5.1.1");
    expect(shown.rows[1]?.heard).toBe(false);
  });

  it("reads the position, the window, the loop, the punch, the locators, the signatures and the tempi", async () => {
    bench();
    await run([
      { action: "seek", args: ["2.1"], ref: "Transport" },
      { action: "loop", args: ["3.1", "5.1"], ref: "Transport" },
      { action: "punch", args: ["in", true], ref: "Transport" },
      { action: "show", args: ["3.1", "7.1"], ref: "View" },
      { action: "signature", args: ["5.1", "3/4"], ref: "Meter" },
      { action: "tempo", args: ["7.1", 90], ref: "Meter" },
    ]);
    expect(entry("Transport")).toEqual(
      expect.objectContaining({
        loop: "3.1.1 to 5.1.1",
        position: "2.1.1",
        punch: "in",
      })
    );
    // Shown in the meter's bars: past the 3/4 at bar 5, what was 7.1.1 is 7.3.1.
    expect(entry("View")).toEqual(
      expect.objectContaining({ shown: "3.1.1 to 7.3.1" })
    );
    expect(entry("Markers")).toEqual(
      expect.objectContaining({
        markers: expect.arrayContaining([
          expect.objectContaining({ name: "Verse" }),
        ]),
      })
    );
    expect(entry("Meter")).toEqual(
      expect.objectContaining({
        signatures: expect.arrayContaining([
          { place: "5.1.1", signature: "3/4" },
        ]),
        tempi: expect.arrayContaining([{ bpm: 90, place: "7.1.1" }]),
      })
    );
  });

  it("moves the window: shows all, zooms, and goes to the selection and back", async () => {
    bench();
    await run([
      { action: "show", args: ["1.1", "9.1"], ref: "View" },
      { action: "zoomIn", ref: "View" },
    ]);
    expect(entry("View")?.shown).toBe("3.1.1 to 7.1.1");
    await run([
      { action: "select", args: [["chords"]], ref: "Arrangement" },
      { action: "zoomToSelection", ref: "View" },
    ]);
    const selected = entry("View")?.shown;
    await run([{ action: "zoomBack", ref: "View" }]);
    expect(entry("View")?.shown).toBe("3.1.1 to 7.1.1");
    expect(selected).not.toBe("3.1.1 to 7.1.1");
    await run([{ action: "showAll", ref: "View" }]);
    expect(entry("View")?.shown).toBe("1.1.1 to 9.1.1");
  });

  it("is the arrangement, the transport, the markers, the meter, the view, the tracks, their takes and their automation, not the drawn timeline", () => {
    bench();
    expect(
      getAgent()
        .snapshot()
        .filter((each) => each.offPage !== true)
        .map((each) => each.label)
    ).toStrictEqual([
      "Arrangement",
      "Transport",
      "Markers",
      "Meter",
      "Selection",
      "Clips",
      "Clipboard",
      "Time",
      "Grid",
      "View",
      "Tracks",
      "Takes",
      "Automation",
      "Sources",
      "Clip view",
      "Clip notes",
      "Clip notes view",
      "Clip notes tools",
      "Clip notes grid",
      "Clip notes commands",
      "Recording",
      "Main volume",
      "Undo",
      "Redo",
      "Revert the agent",
    ]);
    expect(lanes()).toStrictEqual({
      bass: ["Groove"],
      drums: ["Beat"],
      keys: ["Chords"],
    });
  });

  it("moves a clip onto another track, which plays one clip at a time", async () => {
    const sources: string[] = [];
    bench({}, sources);
    const result = await run([
      {
        action: "move",
        args: ["groove", { at: "2.1", lane: "Drums" }],
        ref: "Arrangement",
      },
    ]);
    expect(result?.ok).toBe(true);
    expect(lanes()).toStrictEqual({
      bass: [],
      drums: ["Beat", "Groove", "Beat"],
      keys: ["Chords"],
    });
    expect(sources).toStrictEqual(["agent"]);
  });

  it("keeps notes on the MIDI keys and sounds on the audio tracks, and reads what a clip plays", async () => {
    bench();
    const refused = await run([
      {
        action: "move",
        args: ["chords", { at: "4.1", lane: "Bass" }],
        ref: "Arrangement",
      },
    ]);
    expect(refused?.ok).toBe(false);
    expect(lanes().keys).toEqual(["Chords"]);
    await run([{ action: "selectClips", args: ["Chords"], ref: "Selection" }]);
    const read = entry("Sources") as unknown as {
      selected: { clip: string; kind: string; notes: { note: string }[] }[];
      sources: { id: string; kind: string }[];
    };
    expect(read.sources.map((each) => `${each.id} ${each.kind}`)).toEqual([
      "beat audio",
      "groove audio",
      "chords-1 midi",
      "chords-2 midi",
      "chords-3 midi",
    ]);
    expect(read.selected[0]).toMatchObject({ clip: "Chords", kind: "midi" });
    expect(
      read.selected[0]?.notes.slice(0, 3).map((each) => each.note)
    ).toEqual(["A3", "C4", "E4"]);
    const tracks = entry("Tracks")?.tracks as { kind: string; name: string }[];
    expect(tracks.map((each) => `${each.name} ${each.kind}`)).toEqual([
      "Drums audio",
      "Bass audio",
      "Keys midi",
    ]);
  });

  it("splits a clip, and loops, mutes and plays in one turn", async () => {
    bench();
    const result = await run([
      { action: "split", args: ["groove", "5.1"], ref: "Arrangement" },
      { action: "loop", args: ["3.1", "5.1"], ref: "Transport" },
      { action: "mute", args: ["Drums", true], ref: "Tracks" },
      { action: "play", ref: "Transport" },
    ]);
    expect(result?.ok).toBe(true);
    expect(lanes().bass).toStrictEqual(["Groove", "Groove"]);
    expect(entry("Transport")).toStrictEqual(
      expect.objectContaining({ loop: "3.1.1 to 5.1.1", playing: true })
    );
    expect(
      screen
        .getByRole("button", { name: "Mute Drums" })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("takes back the agent's arranging with Revert the agent", async () => {
    bench();
    await run([
      { action: "remove", args: ["beat"], ref: "Arrangement" },
      { action: "solo", args: ["Keys", true], ref: "Tracks" },
    ]);
    expect(soloed()).toStrictEqual(["Keys"]);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Revert the agent" }));
    });
    expect(lanes().drums).toStrictEqual(["Beat"]);
    expect(soloed()).toStrictEqual([]);
  });

  it("arranges with the view gone, and the view shows it when it comes back", async () => {
    const view = bench({ offscreen: true });
    await run([
      {
        action: "add",
        args: [{ at: "1.1", lane: "Keys", length: 8, name: "Intro" }],
        ref: "Arrangement",
      },
    ]);
    view.again({});
    expect(lanes().keys).toStrictEqual(["Intro", "Chords"]);
  });

  it("every act() example names a model of the bench", () => {
    const refs = [
      "Arrangement",
      "Transport",
      "Markers",
      "Meter",
      "Selection",
      "Time",
      "Tracks",
      "Takes",
      "Automation",
      "Clip view",
      "Clip notes",
      "Beat's sound",
      "Recording",
    ];
    for (const example of arrangement.examples) {
      if ("steps" in example) {
        for (const step of example.steps) {
          expect(refs).toContain(step.ref);
        }
      }
    }
  });
});

/** A press on a clip's header, as a pointer makes it, with the keys held. */
/** The pointer over each menu's button in `scope`: a menu's items come into the page as its button is first reached. */
const reachMenus = (scope: ParentNode = document) =>
  act(async () => {
    for (const trigger of scope.querySelectorAll("ui-menu-trigger")) {
      fireEvent.pointerOver(trigger);
    }
    await wait(0);
  });

const press = (index: number, keys: { shiftKey?: boolean } = {}) => {
  const header = document.querySelectorAll(
    '[data-slot="timeline-clip-header"]'
  )[index];
  act(() => {
    fireEvent.pointerDown(header as Element, {
      button: 0,
      isPrimary: true,
      pointerId: 1,
      ...keys,
    });
    fireEvent.pointerUp(header as Element, { pointerId: 1, ...keys });
  });
};

const selected = () =>
  [...document.querySelectorAll('[data-slot="timeline-clip"]')].map((clip) =>
    clip.hasAttribute("data-selected")
  );

describe("Arrangement, its selection", () => {
  it("selects the clip pressed and no other", () => {
    bench();
    press(0);
    expect(selected()).toStrictEqual([true, false, false]);
    press(1);
    expect(selected()).toStrictEqual([false, true, false]);
  });

  it("adds a clip with Shift, and takes it out with Shift again", () => {
    bench();
    press(0);
    press(1, { shiftKey: true });
    expect(selected()).toStrictEqual([true, true, false]);
    press(1, { shiftKey: true });
    expect(selected()).toStrictEqual([true, false, false]);
  });
});

/** The shape a fade's handle draws, read from the handle around its input. */
const shapeOn = (label: string) =>
  document
    .querySelector(`input[aria-label="${label}"]`)
    ?.closest("[data-shape]")
    ?.getAttribute("data-shape");

describe("Arrangement, a fade's curve", () => {
  it("is set by the agent as the clip's fade shape, and its handle draws it", async () => {
    bench();
    const result = await run([
      {
        action: "set",
        args: ["groove", { fadeInShape: "fast" }],
        ref: "Arrangement",
      },
    ]);
    expect(result?.ok).toBe(true);
    expect(shapeOn("Groove fade in")).toBe("fast");
  });

  it("refuses a shape that is not one", async () => {
    bench();
    await run([
      {
        action: "set",
        args: ["groove", { fadeInShape: "wobbly" }],
        ref: "Arrangement",
      },
    ]);
    expect(shapeOn("Groove fade in")).toBe("linear");
  });

  it("takes the next curve with Enter on its handle, and with a click on it", () => {
    bench();
    const input = document.querySelector<HTMLElement>(
      'input[aria-label="Groove fade in"]'
    );
    act(() => {
      fireEvent.keyDown(input as HTMLElement, { key: "Enter" });
    });
    expect(shapeOn("Groove fade in")).toBe("fast");
    const handle = input?.closest("[data-shape]") as HTMLElement;
    act(() => {
      fireEvent.pointerDown(handle, { button: 0, clientX: 10, pointerId: 1 });
      fireEvent.pointerUp(handle, { button: 0, clientX: 10, pointerId: 1 });
    });
    expect(shapeOn("Groove fade in")).toBe("slow");
  });
});

const LETTERS = /[A-Za-z]/;
const UNDO_KEYS = /^(Meta|Control)\+Z$/;
const REDO_KEYS = /^(Meta|Control)\+Shift\+Z/;

describe("Arrangement, its markers", () => {
  const names = () =>
    [...document.querySelectorAll('[data-slot="timeline-mark"]')]
      .map((each) => each.textContent ?? "")
      .filter((text) => LETTERS.test(text));

  it("names the song's sections, as the agent reads them", () => {
    bench();
    expect(names()).toStrictEqual(["Intro", "Verse", "Chorus"]);
    expect(
      getAgent()
        .snapshot()
        .find((each) => each.offPage !== true && each.label === "Markers")
    ).toMatchObject({ component: "markers" });
  });

  it("adds, moves, renames and removes a marker by its name, in bars", async () => {
    bench();
    await run([
      { action: "add", args: ["Bridge", "6.1"], ref: "Markers" },
      { action: "move", args: ["Verse", "4.1"], ref: "Markers" },
      { action: "rename", args: ["Chorus", "Hook"], ref: "Markers" },
      { action: "remove", args: ["Intro"], ref: "Markers" },
    ]);
    expect(names()).toStrictEqual(["Verse", "Hook", "Bridge"]);
  });

  it("refuses a marker off the song, saying where the song goes", async () => {
    bench();
    const result = await run([
      { action: "add", args: ["Coda", "99.1"], ref: "Markers" },
    ]);
    expect(result?.ok).toBe(false);
    expect(result?.error?.message).toContain("A marker goes from");
    expect(names()).toStrictEqual(["Intro", "Verse", "Chorus"]);
  });

  it("is put back by Undo, as a person would", async () => {
    bench();
    await run([{ action: "remove", args: ["Intro"], ref: "Markers" }]);
    expect(names()).toStrictEqual(["Verse", "Chorus"]);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(names()).toStrictEqual(["Intro", "Verse", "Chorus"]);
  });

  it("puts a marker where its band is double-clicked, and none on a marker", () => {
    bench();
    const band = document.querySelector(
      '[aria-label="Loop and markers"]'
    ) as HTMLElement;
    act(() => {
      fireEvent.doubleClick(band, { clientX: 0 });
    });
    expect(names()).toContain("Marker 4");
    act(() => {
      fireEvent.doubleClick(mark("Verse") as HTMLElement);
    });
    expect(names()).not.toContain("Marker 5");
  });
});

const trusted = (key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, key, ...init });
  Object.defineProperty(event, "isTrusted", { value: true });
  return event;
};

const mark = (name: string) =>
  [
    ...document.querySelectorAll<HTMLElement>('[data-slot="timeline-mark"]'),
  ].find((each) => each.textContent === name);

const places = () =>
  Object.fromEntries(
    (
      getAgent()
        .snapshot()
        .find((each) => each.offPage !== true && each.label === "Markers") as
        | { markers: { name: string; place: string }[] }
        | undefined
    )?.markers.map((each) => [each.name, each.place]) ?? []
  );

describe("Arrangement, a marker from the keyboard", () => {
  it("is a button with its name and place, in the tab order", () => {
    bench();
    const verse = mark("Verse");
    expect(verse?.getAttribute("role")).toBe("button");
    expect(verse?.getAttribute("aria-label")).toBe("Marker Verse, 3.1.1");
    expect(verse?.tabIndex).toBe(0);
  });

  it("moves a beat with an arrow and a bar with Shift", () => {
    bench();
    const verse = mark("Verse");
    act(() => {
      verse?.dispatchEvent(trusted("ArrowRight"));
    });
    expect(places().Verse).toBe("3.2.1");
    act(() => {
      mark("Verse")?.dispatchEvent(trusted("ArrowLeft", { shiftKey: true }));
    });
    expect(places().Verse).toBe("2.2.1");
  });

  it("is taken away with Delete", () => {
    bench();
    act(() => {
      mark("Verse")?.dispatchEvent(trusted("Delete"));
    });
    expect(places().Verse).toBeUndefined();
    expect(places().Intro).toBe("1.1.1");
  });

  it("is named with Enter, Enter again keeps the name and Escape gives it up", () => {
    bench();
    act(() => {
      mark("Verse")?.dispatchEvent(trusted("Enter"));
    });
    const field = screen.getByLabelText("Marker name") as HTMLInputElement;
    expect(field.value).toBe("Verse");
    act(() => {
      fireEvent.change(field, { target: { value: "Refrain" } });
      fireEvent.keyDown(field, { key: "Enter" });
    });
    expect(Object.keys(places())).toContain("Refrain");
    act(() => {
      mark("Refrain")?.dispatchEvent(trusted("Enter"));
    });
    const again = screen.getByLabelText("Marker name") as HTMLInputElement;
    act(() => {
      fireEvent.change(again, { target: { value: "Nope" } });
      fireEvent.keyDown(again, { key: "Escape" });
    });
    expect(Object.keys(places())).toContain("Refrain");
    expect(Object.keys(places())).not.toContain("Nope");
  });
});

describe("Arrangement, a track's height", () => {
  const height = (name: string) =>
    Number(
      document
        .querySelector<HTMLElement>(
          `[aria-label="${name}"][data-slot="timeline-track"]`
        )
        ?.style.height.replace("px", "") || 0
    );

  const setBass = async (px: number) => {
    await run([{ action: "resize", args: ["Bass", px], ref: "Tracks" }]);
    // The track's parts are told of its new height a moment after.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  };

  it("has a handle named for its track, and shares the room until it is given a height", () => {
    bench();
    expect(screen.getByLabelText("Bass height")).toBeTruthy();
    expect(height("Bass")).toBe(0);
    expect(
      document
        .querySelector('[aria-label="Bass"][data-slot="timeline-track"]')
        ?.className.includes("grow")
    ).toBe(true);
  });

  it("reads its real height on its handle, so the arrows start from it", async () => {
    bench();
    await setBass(80);
    const input = screen.getByLabelText("Bass height") as HTMLInputElement;
    expect(input.value).toBe("80");
    input.focus();
    act(() => {
      input.dispatchEvent(trusted("ArrowDown"));
    });
    expect(height("Bass")).toBe(88);
  });

  it("is set by the agent in px, kept within the limits, and Undo gives it back", async () => {
    bench();
    await setBass(1000);
    expect(height("Bass")).toBe(240);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(height("Bass")).toBe(0);
  });

  it("refuses a track that is not there, saying which are", async () => {
    bench();
    const result = await run([
      { action: "resize", args: ["Lead", 80], ref: "Tracks" },
    ]);
    expect(result?.ok).toBe(false);
    expect(result?.error?.message).toContain("Drums, Bass, Keys");
  });

  it("is moved from the keyboard and Undo gives it back", async () => {
    bench();
    await setBass(80);
    const input = screen.getByLabelText("Bass height") as HTMLInputElement;
    input.focus();
    act(() => {
      input.dispatchEvent(trusted("ArrowDown"));
    });
    expect(height("Bass")).toBe(88);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(height("Bass")).toBe(80);
  });
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const MARKS = '[data-slot="timeline-mark"], audio-ui-timeline-mark';

describe.each([
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, as a person uses it", (_, settings) => {
  const show = async () => {
    const view = bench(settings);
    await act(() => wait(500));
    return view;
  };
  const marks = () =>
    [...document.querySelectorAll(MARKS)]
      .map((each) => each.textContent ?? "")
      .filter((text) => LETTERS.test(text));
  const find = (name: string) =>
    [...document.querySelectorAll<HTMLElement>(MARKS)].find(
      (each) => each.textContent === name
    );

  it("draws the three markers and the curve in each fade's handle", async () => {
    await show();
    expect(marks()).toStrictEqual(["Intro", "Verse", "Chorus"]);
    expect(shapeOn("Groove fade in")).toBe("linear");
    expect(
      document
        .querySelector('input[aria-label="Groove fade in"]')
        ?.closest("[data-shape]")
        ?.querySelector("svg path")
        ?.getAttribute("d")
    ).toBeTruthy();
  });

  it("steps a fade's shape with Enter on its handle, and the sequence keeps it", async () => {
    await show();
    act(() => {
      document
        .querySelector('input[aria-label="Groove fade in"]')
        ?.dispatchEvent(trusted("Enter"));
    });
    await act(() => wait(50));
    expect(shapeOn("Groove fade in")).toBe("fast");
  });

  it("names a marker with Enter, Enter keeps and Escape gives up", async () => {
    await show();
    act(() => {
      find("Verse")?.dispatchEvent(trusted("Enter"));
    });
    await act(() => wait(50));
    const field = screen.getByLabelText("Marker name") as HTMLInputElement;
    expect(field.value).toBe("Verse");
    act(() => {
      field.value = "Refrain";
      fireEvent.keyDown(field, { key: "Enter" });
    });
    await act(() => wait(50));
    expect(marks()).toStrictEqual(["Intro", "Refrain", "Chorus"]);
    act(() => {
      find("Refrain")?.dispatchEvent(trusted("Enter"));
    });
    await act(() => wait(50));
    const again = screen.getByLabelText("Marker name") as HTMLInputElement;
    act(() => {
      again.value = "Nope";
      fireEvent.keyDown(again, { key: "Escape" });
    });
    await act(() => wait(50));
    expect(marks()).toStrictEqual(["Intro", "Refrain", "Chorus"]);
  });

  it("keeps a marker's own element when it moves, so a key can follow a key", async () => {
    await show();
    const before = find("Verse");
    act(() => {
      before?.dispatchEvent(trusted("ArrowRight"));
    });
    await act(() => wait(50));
    expect(find("Verse")).toBe(before ?? undefined);
  });

  it("moves a marker a beat with an arrow and takes it away with Delete", async () => {
    await show();
    act(() => {
      find("Verse")?.dispatchEvent(trusted("ArrowRight"));
    });
    await act(() => wait(50));
    expect(places().Verse).toBe("3.2.1");
    act(() => {
      find("Verse")?.dispatchEvent(trusted("Delete"));
    });
    await act(() => wait(50));
    expect(marks()).toStrictEqual(["Intro", "Chorus"]);
  });

  it("moves a track's height from the keyboard, and Undo gives it back", async () => {
    await show();
    await run([{ action: "resize", args: ["Bass", 80], ref: "Tracks" }]);
    await act(() => wait(50));
    const input = document.querySelector<HTMLInputElement>(
      '[aria-label="Bass height"] input, input[aria-label="Bass height"]'
    );
    expect(input?.value).toBe("80");
    input?.focus();
    act(() => {
      input?.dispatchEvent(trusted("ArrowDown"));
    });
    await act(() => wait(50));
    const bass = () =>
      (
        document.querySelector(
          '[data-slot="timeline-track"][aria-label="Bass"], audio-ui-timeline-track[aria-label="Bass"]'
        ) as HTMLElement | null
      )?.style.height;
    expect(bass()).toBe("88px");
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(50));
    expect(bass()).toBe("80px");
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, punch in and out", (_, settings) => {
  it("marks the loop's edges that punch, from the agent and from the buttons", async () => {
    bench(settings);
    await act(() => wait(500));
    const loop = () =>
      document
        .querySelector('[data-region] [aria-label="Loop"]')
        ?.closest("[data-region]");
    expect(loop()?.hasAttribute("data-punch-in")).toBe(false);
    await run([{ action: "punch", args: ["in", true], ref: "Transport" }]);
    await act(() => wait(50));
    expect(loop()?.hasAttribute("data-punch-in")).toBe(true);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Punch out" }));
    });
    await act(() => wait(50));
    expect(loop()?.hasAttribute("data-punch-out")).toBe(true);
    expect(entry("Transport")).toEqual(
      expect.objectContaining({ punch: "in and out" })
    );
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)(
  "Arrangement in %s, the metronome and the main volume",
  (_, settings) => {
    it("switches the metronome from its button and from the agent, which reads it", async () => {
      bench(settings);
      await act(() => wait(500));
      const button = () =>
        screen.getByRole("button", { name: "Metronome" }) as HTMLElement;
      expect(button().getAttribute("aria-pressed")).toBe("false");
      act(() => {
        fireEvent.click(button());
      });
      await act(() => wait(50));
      expect(entry("Transport")).toEqual(
        expect.objectContaining({ metronome: "on" })
      );
      expect(button().getAttribute("aria-pressed")).toBe("true");
      await run([{ action: "metronome", args: [false], ref: "Transport" }]);
      await act(() => wait(50));
      expect(button().getAttribute("aria-pressed")).toBe("false");
    });

    it("sets the main volume for the agent, and its field beside the tempo shows it", async () => {
      bench(settings);
      await act(() => wait(500));
      const field = () =>
        document.querySelector<HTMLInputElement>(
          'input[aria-label="Main volume"]'
        );
      expect(field()?.value).toBe("0.0");
      await run([{ action: "set", args: ["-12 dB"], ref: "Main volume" }]);
      await act(() => wait(50));
      expect(field()?.value).toBe("-12.0");
      expect(entry("Main volume")).toEqual(
        expect.objectContaining({ value: -12 })
      );
    });
  }
);

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, the transport's keys", (_, settings) => {
  const pressKey = async (key: string, on: EventTarget = document.body) => {
    await act(async () => {
      on.dispatchEvent(trusted(key, { cancelable: true }));
      await wait(60);
    });
  };
  const read = () =>
    entry("Transport") as unknown as {
      loop: string;
      metronome: string;
      playing: boolean;
      position: string;
    };
  const button = (name: string) =>
    screen.getByRole("button", { name }) as HTMLElement;
  const open = async () => {
    bench(settings);
    await act(() => wait(500));
  };

  it("plays and pauses with Space anywhere but in a field, goes to the start with Home and the end with End, switches the loop with L and the metronome with N", async () => {
    await open();
    await pressKey(" ");
    expect(read().playing).toBe(true);
    await pressKey(" ");
    expect(read().playing).toBe(false);
    await pressKey(" ", screen.getByRole("textbox", { name: "Tempo" }));
    expect(read().playing).toBe(false);
    await pressKey("End");
    expect(read().position).toBe("9.1.1");
    await pressKey("Home");
    expect(read().position).toBe("1.1.1");
    await pressKey("l");
    expect(read().loop).not.toBe("off");
    await pressKey("l");
    expect(read().loop).toBe("off");
    await pressKey("n");
    expect(read().metronome).toBe("on");
    expect(button("Metronome").getAttribute("aria-pressed")).toBe("true");
  });

  it("leaves Space to a button the keys brought the focus to, and takes it on one a pointer pressed", async () => {
    await open();
    const loop = button("Loop");
    act(() => {
      loop.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      loop.focus();
    });
    await pressKey(" ", loop);
    expect(read().playing).toBe(true);
    await pressKey(" ", loop);
    expect(read().playing).toBe(false);
    await pressKey("Tab", loop);
    act(() => {
      loop.blur();
      loop.focus();
    });
    await pressKey(" ", loop);
    expect(read().playing).toBe(false);
  });

  it("says the keys of the record button, the loop and the metronome in their hints", async () => {
    await open();
    const said = (name: string) =>
      button(name).getAttribute("aria-keyshortcuts");
    expect(said("Play")).toBe("Space");
    expect(said("Record")).toBe("F9");
    expect(said("Loop")).toBe("L");
    expect(said("Metronome")).toBe("N");
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, undo and redo by key", (_, settings) => {
  const marks = () =>
    [...document.querySelectorAll('[data-slot="timeline-mark"]')]
      .map((each) => each.textContent ?? "")
      .filter((text) => LETTERS.test(text));
  const undoButton = () =>
    screen.getByRole("button", { name: "Undo" }) as HTMLElement;
  /** Command on Apple platforms and Control elsewhere, as the Undo button says its keys. */
  const mod = (init: KeyboardEventInit = {}) =>
    undoButton().getAttribute("aria-keyshortcuts")?.startsWith("Meta")
      ? { metaKey: true, ...init }
      : { ctrlKey: true, ...init };
  const pressMod = async (
    key: string,
    init: KeyboardEventInit,
    on: EventTarget = document.body
  ) => {
    await act(async () => {
      on.dispatchEvent(trusted(key, { cancelable: true, ...init }));
      await wait(60);
    });
  };

  it("undoes with Mod+Z and redoes with Mod+Shift+Z anywhere but in a text field, the buttons' hints saying the keys", async () => {
    bench(settings);
    await act(() => wait(500));
    expect(undoButton().getAttribute("aria-keyshortcuts")).toMatch(UNDO_KEYS);
    expect(
      screen
        .getByRole("button", { name: "Redo" })
        .getAttribute("aria-keyshortcuts")
    ).toMatch(REDO_KEYS);
    await run([{ action: "add", args: ["Bridge", "6.1"], ref: "Markers" }]);
    expect(marks()).toContain("Bridge");
    await pressMod("z", mod(), screen.getByRole("textbox", { name: "Tempo" }));
    expect(marks()).toContain("Bridge");
    await pressMod("z", mod());
    expect(marks()).not.toContain("Bridge");
    await pressMod("Z", mod({ shiftKey: true }));
    expect(marks()).toContain("Bridge");
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, going to its markers", (_, settings) => {
  const on = (name: string) =>
    [...document.querySelectorAll<HTMLElement>("[data-marker]")].find(
      (each) => each.textContent === name
    ) as HTMLElement;
  const at = () => (entry("Transport") as { position?: string }).position;
  const key = async (
    target: Element,
    pressed: string,
    init: KeyboardEventInit = {}
  ) => {
    await act(async () => {
      target.dispatchEvent(trusted(pressed, { cancelable: true, ...init }));
      await wait(50);
    });
  };

  it("goes with a press, with Space, and to the next and the previous", async () => {
    bench(settings);
    await act(() => wait(500));
    act(() => on("Chorus").click());
    expect(at()).toBe("5.1.1");
    await key(on("Verse"), " ");
    expect(at()).toBe("3.1.1");
    await key(on("Verse"), "ArrowRight", { altKey: true });
    expect(at()).toBe("5.1.1");
    const clip = document.querySelector(
      '[data-track] input[type="range"]'
    ) as Element;
    await key(clip, "ArrowLeft", { ctrlKey: true });
    expect(at()).toBe("3.1.1");
    // The marker and the clip the keys were on stay where they were.
    expect(places()).toMatchObject({ Chorus: "5.1.1", Verse: "3.1.1" });
  });

  it("puts one with M where the position is, and types an M in a name", async () => {
    bench(settings);
    await act(() => wait(500));
    await run([{ action: "seek", args: ["4.2"], ref: "Transport" }]);
    await key(on("Verse"), "m");
    expect(places()).toMatchObject({ "Marker 4": "4.2.1" });
    await key(on("Verse"), "Enter");
    const field = document.querySelector(
      'input[aria-label="Marker name"]'
    ) as Element;
    await key(field, "m");
    expect(Object.keys(places())).toHaveLength(4);
  });
});

describe("Arrangement, its signatures and tempi", () => {
  it("are read and set by the agent in bars, the clips following", async () => {
    bench();
    await run([
      { action: "signature", args: ["3", "7/8"], ref: "Meter" },
      { action: "tempo", args: ["5", 60], ref: "Meter" },
    ]);
    expect(entry("Meter")).toMatchObject({
      signatures: [
        { place: "1.1.1", signature: "4/4" },
        { place: "3.1.1", signature: "7/8" },
      ],
      tempi: [{ bpm: 60, place: "5.1.1" }],
    });
    // Chords start at beat 16: two bars of 4/4 and two of 7/8 make 15, an eighth note is half a beat.
    expect(JSON.stringify(entry("Arrangement"))).toContain('"start":"5.3.1"');
  });

  it("is taken back by Undo, as a person would", async () => {
    bench();
    await run([{ action: "signature", args: ["3", "3/4"], ref: "Meter" }]);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(entry("Meter")).toMatchObject({
      signatures: [{ place: "1.1.1", signature: "4/4" }],
    });
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, its meter's lane", (_, settings) => {
  const change = (label: string) =>
    document.querySelector<HTMLElement>(
      `[aria-label^="${label}"]`
    ) as HTMLElement;
  const typeKey = async (target: Element, key: string) => {
    await act(async () => {
      target.dispatchEvent(trusted(key, { cancelable: true }));
      await wait(50);
    });
  };

  it("shows each change, moves it with the arrows and takes it off with Delete", async () => {
    bench(settings);
    await act(() => wait(500));
    await run([{ action: "signature", args: ["3", "7/8"], ref: "Meter" }]);
    await act(() => wait(50));
    expect(change("Signature 4/4")).toBeTruthy();
    expect(change("Tempo 120 BPM")).toBeTruthy();
    await typeKey(change("Signature 7/8"), "ArrowRight");
    expect(change("Signature 7/8").getAttribute("aria-label")).toBe(
      "Signature 7/8, 4.1.1"
    );
    // The start's own signature stays.
    await typeKey(change("Signature 4/4"), "Delete");
    expect(change("Signature 4/4")).toBeTruthy();
    await typeKey(change("Signature 7/8"), "Delete");
    expect(change("Signature 7/8")).toBeNull();
  });

  it("names a change with Enter: a signature typed sets one, a number a tempo", async () => {
    bench(settings);
    await act(() => wait(500));
    await run([{ action: "tempo", args: ["5", 90], ref: "Meter" }]);
    await act(() => wait(50));
    // A beat each way, whatever the grid.
    await typeKey(change("Tempo 90 BPM"), "ArrowLeft");
    expect(change("Tempo 90 BPM, 4.4.1")).toBeTruthy();
    await typeKey(change("Tempo 90 BPM"), "ArrowRight");
    await typeKey(change("Tempo 90 BPM"), "Enter");
    const field = document.querySelector(
      'input[aria-label="Signature or tempo"]'
    ) as HTMLInputElement;
    field.value = "100";
    await typeKey(field, "Enter");
    expect(change("Tempo 100 BPM, 5.1.1")).toBeTruthy();
    await typeKey(change("Signature 4/4"), "Enter");
    const again = document.querySelector(
      'input[aria-label="Signature or tempo"]'
    ) as HTMLInputElement;
    again.value = "3/4";
    await typeKey(again, "Enter");
    expect(change("Signature 3/4, 1.1.1")).toBeTruthy();
  });

  it("draws a signature that cuts a bar short as such: its line dashed, its name saying so", async () => {
    bench(settings);
    await act(() => wait(500));
    await run([
      { action: "signature", args: ["2.3", "3/4", true], ref: "Meter" },
    ]);
    await act(() => wait(50));
    const cut = change("Signature 3/4, 3.1.1, the bar before cut short");
    expect(cut?.hasAttribute("data-cut")).toBe(true);
  });

  it("ramps a tempo change to the next one's with R, which the meter reads, and holds it again", async () => {
    bench(settings);
    await act(() => wait(500));
    await run([
      { action: "tempo", args: ["5", 90], ref: "Meter" },
      { action: "tempo", args: ["7", 120], ref: "Meter" },
    ]);
    await act(() => wait(50));
    await typeKey(change("Tempo 90 BPM"), "r");
    expect(change("Tempo 90 BPM, ramping to the next, 5.1.1")).toBeTruthy();
    expect(entry("Meter")).toMatchObject({
      tempi: [{ bpm: 90, ramp: true }, { bpm: 120 }],
    });
    await typeKey(change("Tempo 90 BPM"), "r");
    expect(change("Tempo 90 BPM, 5.1.1")).toBeTruthy();
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, its window", (_, settings) => {
  it("has one way back for a person's keys and an agent", async () => {
    bench(settings);
    await act(() => wait(500));
    const shown = () => (entry("View") as { shown?: string }).shown;
    const key = async (pressed: string) => {
      const clip = document.querySelector(
        '[data-track] input[type="range"]'
      ) as Element;
      await act(async () => {
        clip.dispatchEvent(trusted(pressed, { cancelable: true }));
        await wait(50);
      });
    };
    await run([
      { action: "select", args: [["chords"]], ref: "Arrangement" },
      { action: "show", args: ["1.1", "3.1"], ref: "View" },
      { action: "zoomToSelection", ref: "View" },
    ]);
    expect(shown()).toBe("5.1.1 to 9.1.1");
    await key("x");
    expect(shown()).toBe("1.1.1 to 3.1.1");
    await key("z");
    expect(shown()).toBe("5.1.1 to 9.1.1");
    await run([{ action: "zoomBack", ref: "View" }]);
    expect(shown()).toBe("1.1.1 to 3.1.1");
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, its time selection", (_, settings) => {
  const lane = (track: string) =>
    document.querySelector<HTMLElement>(
      `[data-track="${track}"]`
    ) as HTMLElement;
  const marker = () =>
    document.querySelector<HTMLElement>(
      '[aria-label="Insert marker"]'
    ) as HTMLElement;
  const read = () =>
    entry("Selection") as unknown as {
      clips: string[];
      marker: string;
      selection: { also?: string[]; range: string | null; tracks: string[] };
    };
  /** Each lane 320 px wide, ten a beat, and 100 px tall, one under the other. */
  const layOut = () => {
    ["drums", "bass", "keys"].forEach((track, index) => {
      lane(track).getBoundingClientRect = () =>
        new DOMRect(0, index * 100, 320, 100);
    });
  };
  const point = async (
    type: string,
    target: Element,
    at: [number, number],
    keys: PointerEventInit = {}
  ) => {
    await act(async () => {
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
          cancelable: true,
          clientX: at[0],
          clientY: at[1],
          isPrimary: true,
          pointerId: 1,
          pointerType: "mouse",
          ...keys,
        })
      );
      await wait(50);
    });
  };
  const key = async (pressed: string, init: KeyboardEventInit = {}) => {
    await act(async () => {
      (document.activeElement as Element).dispatchEvent(
        trusted(pressed, { cancelable: true, ...init })
      );
      await wait(50);
    });
  };

  it("puts the marker where a lane or a clip's body is pressed, and drags time through the tracks", async () => {
    bench(settings);
    await act(() => wait(500));
    layOut();
    const off = { ctrlKey: true };
    const body = lane("drums").querySelector(
      '[data-slot="timeline-clip"]'
    ) as Element;
    // On the grid, four bars at this width; off it with Ctrl.
    await point("pointerdown", body, [150, 50]);
    await point("pointerup", body, [150, 50]);
    expect(read()).toMatchObject({
      clips: [],
      marker: "5.1.1",
      selection: { range: null, tracks: ["Drums"] },
    });
    expect(entry("Transport")).toMatchObject({ position: "5.1.1" });
    expect(document.activeElement).toBe(marker());
    await point("pointerdown", lane("bass"), [40, 150], off);
    await point("pointermove", lane("bass"), [160, 250], off);
    await point("pointerup", lane("bass"), [160, 250], off);
    expect(read().selection).toEqual({
      range: "2.1.1 to 5.1.1",
      tracks: ["Bass", "Keys"],
    });
    expect(
      document.querySelectorAll(
        '[data-slot="timeline-time-selection"][data-range]'
      )
    ).toHaveLength(2);
    expect(marker().getAttribute("aria-valuetext")).toBe(
      "2.1.1 to 5.1.1, Bass, Keys"
    );
    await point("pointerdown", lane("drums"), [240, 50], {
      ...off,
      shiftKey: true,
    });
    await point("pointerup", lane("drums"), [240, 50], {
      ...off,
      shiftKey: true,
    });
    expect(read().selection).toEqual({
      range: "2.1.1 to 7.1.1",
      tracks: ["Drums", "Bass"],
    });
  });

  it("keeps the stretch selected with Alt beside the one a drag makes, Escape putting the selection back as it was", async () => {
    bench(settings);
    await act(() => wait(500));
    layOut();
    await run([
      { action: "select", args: ["2.1", "3.1", "Drums"], ref: "Selection" },
    ]);
    await act(() => wait(50));
    const alt = { altKey: true, ctrlKey: true };
    const kept = () => document.querySelectorAll("[data-selection-kept]");
    // Dropped with Escape: nothing kept, the stretch as it was.
    await point("pointerdown", lane("bass"), [160, 150], alt);
    await point("pointermove", lane("bass"), [200, 150], alt);
    expect(kept()).toHaveLength(1);
    await key("Escape");
    await point("pointerup", lane("bass"), [200, 150], alt);
    expect(read().selection).toEqual({
      range: "2.1.1 to 3.1.1",
      tracks: ["Drums"],
    });
    expect(kept()).toHaveLength(0);
    // Let go: both selected.
    await point("pointerdown", lane("bass"), [160, 150], alt);
    await point("pointermove", lane("bass"), [200, 150], alt);
    await point("pointerup", lane("bass"), [200, 150], alt);
    expect(read().selection).toEqual({
      also: ["2.1.1 to 3.1.1, Drums"],
      range: "5.1.1 to 6.1.1",
      tracks: ["Bass"],
    });
    expect(kept()).toHaveLength(1);
  });

  it("drops a drag its view stops in the middle of: the selection as it was, and what comes after it its own step", async () => {
    const view = bench(settings);
    await act(() => wait(500));
    layOut();
    await run([
      { action: "select", args: ["2.1", "3.1", "Drums"], ref: "Selection" },
    ]);
    await act(() => wait(50));
    const off = { ctrlKey: true };
    await point("pointerdown", lane("bass"), [160, 150], off);
    await point("pointermove", lane("bass"), [200, 150], off);
    expect(read().selection.range).toBe("5.1.1 to 6.1.1");
    // Another framework's view in its place.
    await act(async () => {
      view.again("vue" in settings || "web" in settings ? {} : { vue: true });
      await wait(500);
    });
    expect(read().selection).toEqual({
      range: "2.1.1 to 3.1.1",
      tracks: ["Drums"],
    });
    // No drag holds it: the transport waits where the agent puts the marker.
    await run([{ action: "place", args: ["7.1", "Keys"], ref: "Selection" }]);
    expect(entry("Transport")).toMatchObject({ position: "7.1.1" });
  });

  it("drags the selection's edges, the other staying, and moves them with the keys", async () => {
    bench(settings);
    await act(() => wait(500));
    layOut();
    await run([
      { action: "set", args: ["1/4"], ref: "Grid" },
      {
        action: "select",
        args: ["2.1", "5.1", ["Drums", "Bass"]],
        ref: "Selection",
      },
    ]);
    await act(() => wait(50));
    const edge = (which: "end" | "start") =>
      document.querySelector<HTMLElement>(
        `[data-slot="timeline-selection-edge"][data-edge="${which}"][role="slider"]`
      ) as HTMLElement;
    expect(edge("start").getAttribute("aria-valuetext")).toBe("2.1.1");
    expect(edge("end").getAttribute("aria-valuetext")).toBe("5.1.1");
    // Forty px a bar, off the grid with Ctrl: the end from bar 5 to bar 7.
    const off = { ctrlKey: true };
    await point("pointerdown", edge("end"), [160, 150], off);
    await point("pointermove", edge("end"), [240, 150], off);
    await point("pointerup", edge("end"), [240, 150], off);
    expect(read().selection).toEqual({
      range: "2.1.1 to 7.1.1",
      tracks: ["Drums", "Bass"],
    });
    // The start back to bar 1: the edge taken keeps the focus.
    await point("pointerdown", edge("start"), [40, 50], off);
    await point("pointermove", edge("start"), [0, 50], off);
    await point("pointerup", edge("start"), [0, 50], off);
    expect(read().selection.range).toBe("1.1.1 to 7.1.1");
    expect(document.activeElement).toBe(edge("start"));
    // A beat a key on this grid, never past the other edge; Home and End go as far as they go.
    await key("ArrowRight");
    expect(read().selection.range).toBe("1.2.1 to 7.1.1");
    await key("Home");
    expect(read().selection.range).toBe("1.1.1 to 7.1.1");
    edge("end").focus();
    await key("End");
    expect(read().selection).toEqual({
      range: "1.1.1 to 9.1.1",
      tracks: ["Drums", "Bass"],
    });
    expect(document.activeElement).toBe(edge("end"));
  });

  it("moves, extends, selects all and clears with the keys", async () => {
    bench(settings);
    await act(() => wait(500));
    await run([{ action: "place", args: ["3.1", "Bass"], ref: "Selection" }]);
    await act(() => wait(50));
    marker().focus();
    await key("PageDown");
    expect(read().marker).toBe("9.1.1");
    await key("PageUp");
    await key("ArrowDown");
    expect(read()).toMatchObject({
      marker: "3.1.1",
      selection: { tracks: ["Keys"] },
    });
    await key("ArrowUp", { shiftKey: true });
    await key("End", { shiftKey: true });
    expect(read().selection).toEqual({
      range: "3.1.1 to 9.1.1",
      tracks: ["Bass", "Keys"],
    });
    await key("z");
    expect(entry("View")).toMatchObject({ shown: "3.1.1 to 9.1.1" });
    await key("a", { ctrlKey: true });
    expect(read().clips).toEqual(["Beat", "Groove", "Chords"]);
    await key("Escape");
    expect(read().clips).toEqual([]);
  });

  it("selects a track's lane from its header, and leaves its switches alone", async () => {
    bench(settings);
    await act(() => wait(500));
    const header = lane("bass").parentElement?.querySelector(
      '[data-slot="timeline-track-header"]'
    ) as Element;
    await point(
      "pointerdown",
      header.querySelector("button") as Element,
      [0, 0]
    );
    expect(read().selection.range).toBeNull();
    await point("pointerdown", header, [0, 0]);
    expect(read().selection).toEqual({
      range: "1.1.1 to 9.1.1",
      tracks: ["Bass"],
    });
    // Its name takes the track's keys.
    expect(document.activeElement).toBe(
      header.querySelector("[data-track-label]")
    );
    expect(header.hasAttribute("data-selected")).toBe(true);
    // Ctrl, or Cmd, adds a track that is not beside it, or takes it out.
    const drums = lane("drums").parentElement?.querySelector(
      '[data-slot="timeline-track-header"]'
    ) as Element;
    const keys = lane("keys").parentElement?.querySelector(
      '[data-slot="timeline-track-header"]'
    ) as Element;
    await point("pointerdown", drums, [0, 0]);
    await point("pointerdown", keys, [0, 0], { ctrlKey: true });
    expect(read().selection.tracks).toEqual(["Drums", "Keys"]);
    expect(header.hasAttribute("data-selected")).toBe(false);
    expect(keys.hasAttribute("data-selected")).toBe(true);
    await point("pointerdown", drums, [0, 0], { ctrlKey: true });
    expect(read().selection.tracks).toEqual(["Keys"]);
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)(
  "Arrangement in %s, its transport in a narrow room",
  (_, settings) => {
    const open = async () => {
      const more = screen.getByLabelText("More");
      await act(async () => {
        fireEvent.pointerDown(more, { button: 0, pointerType: "mouse" });
        fireEvent.pointerUp(more, { button: 0, pointerType: "mouse" });
        fireEvent.click(more, { detail: 1 });
        await wait(100);
      });
    };
    const tempo = () =>
      [...document.querySelectorAll('[role="menuitem"]')].find(
        (item) => item.textContent === "Tempo and volume"
      );

    it("folds the tempo and the volume into the menu, which opens the same fields", async () => {
      bench(settings);
      await act(() => wait(500));
      const panel = document.querySelector(
        '[data-slot="transport-extra"]'
      ) as HTMLElement;
      expect(panel.querySelector('input[aria-label="Tempo"]')).toBeTruthy();
      expect(
        panel.querySelector('input[aria-label="Main volume"]')
      ).toBeTruthy();
      let shown = 0;
      panel.showPopover = () => {
        shown += 1;
      };
      // As the browser lays a popover out of the row, once the bar no longer puts it back.
      panel.style.position = "fixed";
      await open();
      await act(async () => {
        fireEvent.click(tempo() as Element);
        await wait(100);
      });
      expect(shown).toBe(1);
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Tempo");
    });

    it("leaves the tempo out of the menu while the bar holds it", async () => {
      bench(settings);
      await act(() => wait(500));
      const panel = document.querySelector(
        '[data-slot="transport-extra"]'
      ) as HTMLElement;
      panel.style.position = "static";
      await open();
      expect(tempo()).toBeUndefined();
    });
  }
);

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, its clips' commands", (_, settings) => {
  const clipOf = (name: string) =>
    [...document.querySelectorAll('[data-slot="timeline-clip-header"]')]
      .find((header) => header.textContent === name)
      ?.closest<HTMLElement>('[data-slot="timeline-clip"]');
  const hit = async (pressed: string, init: KeyboardEventInit = {}) => {
    await act(async () => {
      (document.activeElement as Element).dispatchEvent(
        trusted(pressed, { cancelable: true, ...init })
      );
      await wait(80);
    });
  };
  const onMarker = async (steps: Parameters<typeof run>[0]) => {
    bench(settings);
    await act(() => wait(500));
    await run(steps);
    await act(() => wait(50));
    document
      .querySelector<HTMLElement>('[aria-label="Insert marker"]')
      ?.focus();
  };

  it("deletes in every stretch selected, one kept with Alt beside the next, one step to undo", async () => {
    await onMarker([
      { action: "select", args: ["2.1", "3.1", "Drums"], ref: "Selection" },
      {
        action: "select",
        args: ["5.1", "6.1", "Bass", "add"],
        ref: "Selection",
      },
    ]);
    expect(entry("Selection")).toMatchObject({
      selection: { also: ["2.1.1 to 3.1.1, Drums"] },
    });
    expect(document.querySelectorAll("[data-selection-kept]")).toHaveLength(1);
    await hit("Delete");
    expect(lanes().drums).toHaveLength(2);
    expect(lanes().bass).toHaveLength(2);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(80);
    });
    expect(lanes().drums).toHaveLength(1);
    expect(lanes().bass).toHaveLength(1);
  });

  it("splits, duplicates, joins, deactivates, reverses and deletes with the keys", async () => {
    await onMarker([
      { action: "select", args: ["5.1.1", "7.1.1", "Keys"], ref: "Selection" },
    ]);
    const mod = { ctrlKey: true };
    await hit("e", mod);
    expect(lanes().keys).toHaveLength(2);
    await hit("d", mod);
    expect(entry("Selection")).toMatchObject({
      selection: { range: "7.1.1 to 9.1.1" },
    });
    await hit("0");
    expect(
      document.querySelectorAll('[data-slot="timeline-clip"][data-muted]')
    ).toHaveLength(1);
    await hit("r");
    expect(lanes().keys).toContain("Chords (reversed)");
    await hit("Delete");
    expect(lanes().keys).toEqual(["Chords"]);
    await run([
      { action: "select", args: ["5.1.1", "9.1.1", "Keys"], ref: "Selection" },
    ]);
    await hit("j", mod);
    expect(entry("Arrangement")).toMatchObject({
      items: expect.arrayContaining([
        expect.objectContaining({ length: "16 beats", name: "Chords" }),
      ]),
    });
    // Notes joined are the clip's own, not parts of it.
    expect(entry("Arrangement")).not.toMatchObject({
      items: expect.arrayContaining([
        expect.objectContaining({ joined: expect.anything() }),
      ]),
    });
  });

  it("crossfades the clips that meet in the time selected, and takes it off, with the keys", async () => {
    await onMarker([
      { action: "split", args: ["7.1.1", "Chords"], ref: "Clips" },
      { action: "select", args: ["6.3.1", "7.3.1", "Keys"], ref: "Selection" },
    ]);
    const crossfades = () =>
      (
        entry("Arrangement") as unknown as { items: { crossfade?: string }[] }
      ).items.flatMap((item) => item.crossfade ?? []);
    await hit("f", { altKey: true, code: "KeyF", ctrlKey: true });
    expect(crossfades()).toEqual(["1/1"]);
    await hit("Backspace", { altKey: true, ctrlKey: true });
    expect(crossfades()).toEqual([]);
    expect(lanes().keys).toHaveLength(2);
  });

  it("names a clip in place with F2, and shows its colour", async () => {
    await onMarker([
      { action: "selectClips", args: ["Groove"], ref: "Selection" },
      { action: "color", args: ["blue"], ref: "Clips" },
    ]);
    expect(clipOf("Groove")?.style.getPropertyValue("--primary")).toContain(
      "255"
    );
    await hit("F2");
    const field = screen.getByLabelText<HTMLInputElement>("Clip name");
    expect(field.value).toBe("Groove");
    field.value = "Sub";
    await hit("Enter");
    expect(lanes().bass).toEqual(["Sub"]);
  });

  it("inserts and deletes time through every track with the keys, and copies and pastes clips", async () => {
    await onMarker([
      { action: "select", args: ["3.1.1", "5.1.1", "Keys"], ref: "Selection" },
    ]);
    const mod = { ctrlKey: true };
    await hit("i", mod);
    expect(entry("Time")).toMatchObject({
      end: "11.1.1",
      selected: "3.1.1 to 5.1.1",
    });
    expect(places()).toMatchObject({ Chorus: "7.1.1", Verse: "5.1.1" });
    expect(lanes().drums).toEqual(["Beat", "Beat"]);
    await hit("Delete", { ...mod, shiftKey: true });
    expect(entry("Time")).toMatchObject({ end: "9.1.1" });
    expect(places()).toMatchObject({ Chorus: "5.1.1", Verse: "3.1.1" });
    await run([{ action: "selectClips", args: ["Groove"], ref: "Selection" }]);
    await hit("c", mod);
    expect(entry("Clipboard")).toMatchObject({
      copied: { clips: 1, time: false, tracks: ["Bass"] },
    });
    await run([{ action: "place", args: ["1.1", "Drums"], ref: "Selection" }]);
    await hit("v", mod);
    // The copy lands on the drums, over the start of the beat.
    expect(lanes().drums).toEqual(["Groove", "Beat"]);
  });

  it("holds the clipboard and the time commands in its menu, Paste off with nothing copied", async () => {
    await onMarker([]);
    await act(async () => {
      document.querySelector('[data-track="keys"]')?.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          button: 2,
          cancelable: true,
          clientX: 0,
          clientY: 10,
        })
      );
      await wait(80);
    });
    const item = (name: RegExp) => screen.getByRole("menuitem", { name });
    expect((item(PASTE) as unknown as { disabled: boolean }).disabled).toBe(
      true
    );
    // The clips' own Time, beside Paste: the notes' menu holds one too.
    const time = [
      ...(item(PASTE).parentElement?.querySelectorAll<HTMLElement>(
        '[aria-haspopup="menu"]'
      ) ?? []),
    ].find((each) => each.textContent === "Time");
    expect(time).toBeTruthy();
    await act(async () => {
      if (time) {
        fireEvent.click(time);
      }
      await wait(80);
    });
    await act(async () => {
      fireEvent.click(item(INSERT_SILENCE));
      await wait(120);
    });
    // A bar at the insert marker, at the start: every bar after it a bar later.
    expect(entry("Time")).toMatchObject({ end: "10.1.1" });
    expect(places()).toMatchObject({ Intro: "2.1.1" });
  });

  it("loops a clip from its menu and from its clip view, a MIDI clip by default", async () => {
    await onMarker([]);
    const looped = (name: string) =>
      (
        entry("Sources") as unknown as {
          selected: { clip: string; loop?: string }[];
        }
      ).selected.find((each) => each.clip === name)?.loop;
    await act(async () => {
      clipOf("Groove")?.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          button: 2,
          cancelable: true,
          clientX: 10,
          clientY: 10,
        })
      );
      await wait(80);
    });
    // A sound plays once until it is looped, over what it shows.
    const loop = screen.getByRole("menuitemcheckbox", { name: LOOP });
    expect(loop.getAttribute("aria-checked")).toBe("false");
    await act(async () => {
      fireEvent.click(loop);
      await wait(120);
    });
    expect(looped("Groove")).toBeTruthy();
    expect(clipOf("Groove")?.querySelector("[data-clip-turns]")).toBeTruthy();
    // A MIDI clip loops its source unless it says otherwise: its clip view's switch says so, and plays it once.
    await run([
      { action: "selectClips", args: ["Chords"], ref: "Selection" },
      { action: "open", args: ["Chords"], ref: "Clip view" },
    ]);
    await act(() => wait(80));
    const button = document.querySelector<HTMLButtonElement>(
      '[data-clip-view-action="loop"]'
    ) as HTMLButtonElement;
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(looped("Chords")).toBeTruthy();
    await act(async () => {
      fireEvent.click(button);
      await wait(120);
    });
    expect(looped("Chords")).toBeUndefined();
    expect(
      document
        .querySelector('[data-clip-view-action="loop"]')
        ?.getAttribute("aria-pressed")
    ).toBe("false");
  });

  it("opens a menu on the clip pressed, which does the same", async () => {
    await onMarker([]);
    await act(async () => {
      clipOf("Groove")?.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          button: 2,
          cancelable: true,
          clientX: 10,
          clientY: 10,
        })
      );
      await wait(80);
    });
    expect(entry("Selection")).toMatchObject({ clips: ["Groove"] });
    const item = screen.getByRole("menuitem", { name: DEACTIVATE });
    await act(async () => {
      fireEvent.click(item);
      await wait(120);
    });
    expect(clipOf("Groove")?.hasAttribute("data-muted")).toBe(true);
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, its grid and its drags", (_, settings) => {
  const lane = (track: string) =>
    document.querySelector(`[data-track="${track}"]`) as HTMLElement;
  const header = (name: string) =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="timeline-clip-header"]'
      ),
    ].find((each) => each.textContent === name) as HTMLElement;
  const startOf = (id: string) =>
    (
      entry("Arrangement") as unknown as {
        items: { id: string; lane: string; start: string }[];
      }
    ).items.find((item) => item.id === id);

  it("narrows, widens, goes in triplets and off with the keys, and its button says so", async () => {
    bench(settings);
    await act(() => wait(500));
    const button = () => screen.getByRole("button", { name: GRID });
    await run([{ action: "set", args: ["1/8"], ref: "Grid" }]);
    expect(button().getAttribute("aria-label")).toBe("Grid, 1/8");
    const marker = document.querySelector<HTMLElement>(
      '[aria-label="Insert marker"]'
    );
    const hit = async (digit: string) => {
      await act(async () => {
        marker?.dispatchEvent(
          trusted(digit, { cancelable: true, ctrlKey: true })
        );
        await wait(50);
      });
    };
    await hit("1");
    await hit("3");
    expect(entry("Grid")).toMatchObject({ snap: true, step: "1/16 T" });
    await hit("2");
    await hit("4");
    expect(button().getAttribute("aria-label")).toBe("Grid, 1/8 T, off");
  });

  it("moves the clips selected together, a clip's press keeping them all", async () => {
    bench(settings);
    await act(() => wait(500));
    await run([
      {
        action: "selectClips",
        args: ["Groove", "Chords"],
        ref: "Selection",
      },
      { action: "snap", args: [false], ref: "Grid" },
    ]);
    lane("bass").getBoundingClientRect = () => new DOMRect(0, 100, 320, 100);
    const handle = header("Groove");
    const point = (type: string, x: number) =>
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        cancelable: true,
        clientX: x,
        clientY: 110,
        isPrimary: true,
        pointerId: 1,
        pointerType: "mouse",
      });
    await act(async () => {
      handle.dispatchEvent(point("pointerdown", 100));
      await wait(30);
      handle.dispatchEvent(point("pointermove", 60));
      await wait(30);
      handle.dispatchEvent(point("pointerup", 60));
      await wait(50);
    });
    expect(startOf("groove")?.start).toBe("2.1.1");
    expect(startOf("chords")?.start).toBe("4.1.1");
    expect(entry("Selection")).toMatchObject({ clips: ["Groove", "Chords"] });
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, its tracks", (_, settings) => {
  const headerOf = (track: string) =>
    document
      .querySelector(`[data-track="${track}"]`)
      ?.parentElement?.querySelector<HTMLElement>(
        '[data-slot="timeline-track-header"]'
      ) as HTMLElement;
  const nameOf = (track: string) =>
    headerOf(track).querySelector<HTMLElement>(
      "[data-track-label]"
    ) as HTMLElement;
  const named = (label: string) =>
    document.querySelector<HTMLElement>(
      `button[aria-label="${label}"]`
    ) as HTMLElement;
  /** The tracks' names, in the order their rows are drawn. */
  const order = () =>
    [...document.querySelectorAll("[data-track]")].map((lane) =>
      lane.parentElement?.getAttribute("aria-label")
    );
  const click = async (target: Element, init: MouseEventInit = {}) => {
    await act(async () => {
      target.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          detail: 1,
          ...init,
        })
      );
      await wait(50);
    });
  };
  const hit = async (pressed: string, init: KeyboardEventInit = {}) => {
    await act(async () => {
      (document.activeElement as Element).dispatchEvent(
        trusted(pressed, { cancelable: true, ...init })
      );
      await wait(80);
    });
  };
  const pressOn = async (target: Element, clientX = 0) => {
    await act(async () => {
      target.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          cancelable: true,
          clientX,
          isPrimary: true,
          pointerId: 1,
          pointerType: "mouse",
        })
      );
      await wait(50);
    });
  };
  /** A right-click on `target`, and the item of the menu it opens, `Track` unless told, that says `label`. */
  const menuOn = async (target: Element, menu = "Track") => {
    await act(async () => {
      target.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          button: 2,
          cancelable: true,
          clientX: 10,
          clientY: 10,
        })
      );
      await wait(80);
    });
    return (label: string) =>
      [
        ...document.querySelectorAll<HTMLElement>(
          `[aria-label="${menu}"] [role="menuitem"]`
        ),
      ].find(
        (each) => each.querySelector("span")?.textContent === label
      ) as HTMLElement;
  };
  const open = async () => {
    bench(settings);
    await act(() => wait(500));
  };

  it("mutes, solos and arms from a header, solo and arm keeping one track alone unless Ctrl is held", async () => {
    await open();
    await click(named("Solo Drums"));
    await click(named("Solo Bass"));
    expect(soloed()).toStrictEqual(["Bass"]);
    await click(named("Solo Keys"), { ctrlKey: true });
    expect(soloed()).toStrictEqual(["Bass", "Keys"]);
    expect(named("Solo Drums").getAttribute("aria-pressed")).toBe("false");
    expect(named("Solo Keys").getAttribute("aria-pressed")).toBe("true");
    await click(named("Mute Drums"));
    await click(named("Arm Keys"));
    expect(
      tracksRead().map((track) => [track.name, track.muted, track.armed])
    ).toStrictEqual([
      ["Drums", true, false],
      ["Bass", false, false],
      ["Keys", false, true],
    ]);
    expect(named("Arm Keys").hasAttribute("data-pressed")).toBe(true);
    // What is not heard is dim: muted, or not soloed while another is.
    expect(
      [...document.querySelectorAll("[data-silent]")].map((track) =>
        track.getAttribute("aria-label")
      )
    ).toStrictEqual(["Drums"]);
  });

  it("renames a track with a double-click on its name, its clips following", async () => {
    await open();
    await act(async () => {
      fireEvent.doubleClick(nameOf("drums"));
      await wait(50);
    });
    const field = document.activeElement as HTMLInputElement;
    expect(field.getAttribute("aria-label")).toBe("Track name");
    await act(async () => {
      field.value = "Kit";
      field.dispatchEvent(trusted("Enter", { cancelable: true }));
      await wait(80);
    });
    expect(tracksRead()[0]?.name).toBe("Kit");
    expect(nameOf("drums").textContent).toBe("Kit");
    expect(document.querySelector('[aria-label="Kit, Beat"]')).not.toBeNull();
  });

  it("takes the keys on the header pressed: mute, solo, the track beside, duplicate, delete and fold", async () => {
    await open();
    // The insert marker's track is marked from the start.
    expect(headerOf("drums").hasAttribute("data-selected")).toBe(true);
    expect(nameOf("drums").getAttribute("aria-pressed")).toBe("true");
    await pressOn(headerOf("bass"));
    expect(document.activeElement).toBe(nameOf("bass"));
    await hit("0", { code: "Digit0" });
    await hit("s", { code: "KeyS" });
    expect(tracksRead()[1]).toMatchObject({
      muted: true,
      name: "Bass",
      soloed: true,
    });
    await hit("ArrowDown");
    expect(document.activeElement).toBe(nameOf("keys"));
    expect(nameOf("keys").getAttribute("aria-pressed")).toBe("true");
    expect(nameOf("bass").getAttribute("aria-pressed")).toBe("false");
    await hit("d", { code: "KeyD", ctrlKey: true });
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys", "Keys 2"]);
    // The copy takes the keys, and the insert marker is drawn in its lane: Delete deletes it, and gives them back.
    expect(document.activeElement?.textContent).toBe("Keys 2");
    expect(
      document
        .querySelector('[data-slot="timeline-time-selection"]')
        ?.closest('[role="group"]')
        ?.getAttribute("aria-label")
    ).toBe("Keys 2");
    await hit("Delete");
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys"]);
    expect(document.activeElement).toBe(nameOf("keys"));
    await hit("ArrowLeft");
    expect(tracksRead()[2]?.folded).toBe(true);
    expect(named("Fold Keys").getAttribute("aria-expanded")).toBe("false");
    await hit("u", { altKey: true, code: "KeyU" });
    expect(tracksRead().some((track) => track.folded)).toBe(false);
    // Right to left, the two keys are swapped, as the page is.
    headerOf("keys").style.direction = "rtl";
    await hit("ArrowRight");
    expect(tracksRead()[2]?.folded).toBe(true);
    await hit("ArrowLeft");
    expect(tracksRead()[2]?.folded).toBe(false);
  });

  it("makes the tracks selected taller and shorter with Alt, plus and minus, and H fits them all, then gives their heights back", async () => {
    await open();
    const heights = () => tracksRead().map((track) => track.height);
    await run([
      { action: "resize", args: [["Drums", "Bass"], 80], ref: "Tracks" },
    ]);
    await pressOn(headerOf("drums"));
    await hit("ArrowDown", { shiftKey: true });
    // What Alt types on a Mac, where a French keyboard has minus on the key an American one has plus on.
    await hit("\u2260", { altKey: true, code: "Equal" });
    expect(heights()).toStrictEqual([88, 88, "auto"]);
    await hit("\u2014", { altKey: true, code: "Equal" });
    await hit("-", { altKey: true, code: "Minus" });
    expect(heights()).toStrictEqual([72, 72, "auto"]);
    await hit("h", { code: "KeyH" });
    expect(heights()).toStrictEqual(["auto", "auto", "auto"]);
    await hit("h", { code: "KeyH" });
    expect(heights()).toStrictEqual([72, 72, "auto"]);
    // A folded track is the shortest there is: taller unfolds it.
    await hit("ArrowLeft");
    await hit("-", { altKey: true, code: "Minus" });
    expect(tracksRead()[1]).toMatchObject({ folded: true, height: 72 });
    await hit("+", { altKey: true, code: "Equal" });
    expect(tracksRead()[1]).toMatchObject({ folded: false, height: 72 });
  });

  it("gives every track the height of the one whose edge is moved with Alt", async () => {
    await open();
    await run([{ action: "resize", args: ["Bass", 80], ref: "Tracks" }]);
    await act(() => wait(50));
    const edge = document.querySelector(
      '[aria-label="Bass height"] input, input[aria-label="Bass height"]'
    ) as HTMLInputElement;
    edge.focus();
    await hit("ArrowDown");
    expect(tracksRead().map((track) => track.height)).toStrictEqual([
      "auto",
      88,
      "auto",
    ]);
    await hit("ArrowDown", { altKey: true });
    expect(tracksRead().map((track) => track.height)).toStrictEqual([
      96, 96, 96,
    ]);
    expect(
      [
        ...document.querySelectorAll<HTMLElement>(
          '[data-slot="timeline-track"]:not([data-automation-of])'
        ),
      ].map((track) => track.style.height)
    ).toStrictEqual(["96px", "96px", "96px"]);
  });

  /** Lays the tracks out 100 px each, in the order their rows are drawn. */
  const layOut = () => {
    const rows = [...document.querySelectorAll("[data-track]")].map(
      (lane) => lane.parentElement as HTMLElement
    );
    for (const [index, row] of rows.entries()) {
      const box = () =>
        new DOMRect(
          0,
          (Number(row.style.order || index + 1) - 1) * 100,
          9,
          100
        );
      row.getBoundingClientRect = box;
      (row.firstElementChild as HTMLElement).getBoundingClientRect = box;
    }
  };
  /** The tracks' names, in the order their rows are seen while one is dragged. */
  const seen = () =>
    [...document.querySelectorAll("[data-track]")]
      .map((lane) => lane.parentElement as HTMLElement)
      .sort((a, b) => Number(a.style.order) - Number(b.style.order))
      .map((row) => row.getAttribute("aria-label"));
  const point = async (target: Element, type: string, clientY: number) => {
    await act(async () => {
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
          cancelable: true,
          clientX: 5,
          clientY,
          isPrimary: true,
          pointerId: 1,
          pointerType: "mouse",
        })
      );
      await wait(40);
    });
  };
  const moving = () =>
    [...document.querySelectorAll("[data-moving]")].map((row) =>
      row.getAttribute("aria-label")
    );
  const chosen = () =>
    [
      ...document.querySelectorAll('[data-track-label][aria-pressed="true"]'),
    ].map((name) => name.textContent);

  it("takes a track to another place by its header, the others making room, one step to undo", async () => {
    await open();
    layOut();
    const header = headerOf("drums");
    await point(header, "pointerdown", 50);
    await point(header, "pointermove", 80);
    await point(header, "pointermove", 160);
    expect(seen()).toStrictEqual(["Bass", "Drums", "Keys"]);
    expect(moving()).toStrictEqual(["Drums"]);
    const copy = document.querySelector("[data-drag-preview]") as HTMLElement;
    expect(copy.textContent).toContain("Drums");
    // Nothing is moved until it is let go.
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys"]);
    await point(header, "pointerup", 160);
    expect(tracksRead().map((track) => track.name)).toStrictEqual([
      "Bass",
      "Drums",
      "Keys",
    ]);
    expect(order()).toStrictEqual(["Bass", "Drums", "Keys"]);
    expect(moving()).toStrictEqual([]);
    expect(document.querySelector("[data-drag-preview]")).toBeNull();
    expect(
      document.querySelector('[data-track="drums"]')?.parentElement?.style.order
    ).toBe("");
    expect(document.activeElement).toBe(nameOf("drums"));
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(50));
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys"]);
  });

  it("takes the tracks selected together, Escape putting them back, and a click on one selects it alone", async () => {
    await open();
    layOut();
    await pressOn(headerOf("drums"));
    await hit("ArrowDown", { shiftKey: true });
    const header = headerOf("drums");
    await point(header, "pointerdown", 50);
    await point(header, "pointermove", 90);
    await point(header, "pointermove", 260);
    expect(seen()).toStrictEqual(["Keys", "Drums", "Bass"]);
    expect(
      document
        .querySelector("[data-drag-preview]")
        ?.getAttribute("data-drag-count")
    ).toBe("2");
    await hit("Escape");
    expect(document.querySelector("[data-drag-preview]")).toBeNull();
    expect(moving()).toStrictEqual([]);
    await point(header, "pointerup", 260);
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys"]);
    await point(header, "pointerdown", 50);
    await point(header, "pointermove", 90);
    await point(header, "pointermove", 260);
    await point(header, "pointerup", 260);
    expect(order()).toStrictEqual(["Keys", "Drums", "Bass"]);
    expect(chosen()).toStrictEqual(["Drums", "Bass"]);
    await point(headerOf("bass"), "pointerdown", 250);
    await point(headerOf("bass"), "pointerup", 250);
    expect(chosen()).toStrictEqual(["Drums", "Bass"]);
    await click(headerOf("bass"));
    expect(chosen()).toStrictEqual(["Bass"]);
  });

  it("moves a track with Ctrl, Up and Down and from its menu, the keys staying on it, and goes no further than the ends", async () => {
    await open();
    await pressOn(headerOf("keys"));
    await hit("ArrowUp", { ctrlKey: true });
    expect(order()).toStrictEqual(["Drums", "Keys", "Bass"]);
    expect(document.activeElement).toBe(nameOf("keys"));
    await act(() => wait(150));
    expect(document.body.textContent).toContain("Keys, position 2 of 3.");
    await hit("ArrowUp", { ctrlKey: true });
    await hit("ArrowUp", { ctrlKey: true });
    expect(order()).toStrictEqual(["Keys", "Drums", "Bass"]);
    const item = await menuOn(headerOf("keys"));
    expect(item("Move up").getAttribute("aria-disabled")).toBe("true");
    await act(async () => {
      fireEvent.click(item("Move down"));
      await wait(120);
    });
    expect(order()).toStrictEqual(["Drums", "Keys", "Bass"]);
    expect(document.activeElement).toBe(nameOf("keys"));
  });

  it("makes a track for a clip let go under the last one, one step to undo, and draws it where it would go", async () => {
    await open();
    (
      document.querySelector("[data-timeline-viewport]") as HTMLElement
    ).getBoundingClientRect = () => new DOMRect(0, 0, 320, 400);
    const under = document.querySelector("[data-under-tracks]") as HTMLElement;
    const rows = [
      ...document.querySelectorAll<HTMLElement>("[data-track]"),
      under.querySelector("[data-timeline-lane]") as HTMLElement,
    ];
    // 100 px each, the last one once it has opened.
    for (const [index, lane] of rows.entries()) {
      lane.getBoundingClientRect = () =>
        new DOMRect(
          0,
          index * 100,
          320,
          index < 3 || under.hasAttribute("data-drop") ? 100 : 0
        );
    }
    const title = [
      ...document.querySelectorAll('[data-slot="timeline-clip-header"]'),
    ].find((each) => each.textContent === "Beat") as HTMLElement;
    const beat = title.closest('[data-slot="timeline-clip"]') as HTMLElement;
    await point(title, "pointerdown", 10);
    await point(title, "pointermove", 130);
    expect(beat.style.getPropertyValue("--clip-drag-y")).toBe("100px");
    expect(under.hasAttribute("data-drop")).toBe(false);
    await point(title, "pointermove", 330);
    expect(beat.style.getPropertyValue("--clip-drag-y")).toBe("300px");
    expect(under.textContent).toContain("New track");
    await point(title, "pointerup", 330);
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys", "Track 4"]);
    expect(lanes().drums).toStrictEqual([]);
    expect(Object.values(lanes()).at(-1)).toStrictEqual(["Beat"]);
    expect(entry("Selection")).toMatchObject({ clips: ["Beat"] });
    expect(under.hasAttribute("data-drop")).toBe(false);
    expect(under.textContent).not.toContain("New track");
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(50));
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys"]);
    expect(lanes().drums).toStrictEqual(["Beat"]);
  });

  it("passes a clip held over the tracks of the other kind, and makes a track of its kind under the last one", async () => {
    await open();
    (
      document.querySelector("[data-timeline-viewport]") as HTMLElement
    ).getBoundingClientRect = () => new DOMRect(0, 0, 320, 400);
    const under = document.querySelector("[data-under-tracks]") as HTMLElement;
    const rows = [
      ...document.querySelectorAll<HTMLElement>("[data-track]"),
      under.querySelector("[data-timeline-lane]") as HTMLElement,
    ];
    for (const [index, lane] of rows.entries()) {
      lane.getBoundingClientRect = () =>
        new DOMRect(
          0,
          index * 100,
          320,
          index < 3 || under.hasAttribute("data-drop") ? 100 : 0
        );
    }
    const title = [
      ...document.querySelectorAll('[data-slot="timeline-clip-header"]'),
    ].find((each) => each.textContent === "Chords") as HTMLElement;
    const chords = title.closest('[data-slot="timeline-clip"]') as HTMLElement;
    const refuses = (track: string) =>
      document
        .querySelector(`[data-track="${track}"]`)
        ?.hasAttribute("data-refuses-drop");
    await point(title, "pointerdown", 210);
    expect([refuses("drums"), refuses("bass"), refuses("keys")]).toStrictEqual([
      true,
      true,
      false,
    ]);
    // Over the bass, an audio track: the clip stays on its own.
    await point(title, "pointermove", 130);
    expect(["", "0px"]).toContain(
      chords.style.getPropertyValue("--clip-drag-y")
    );
    await point(title, "pointermove", 330);
    expect(under.textContent).toContain("New track");
    await point(title, "pointerup", 330);
    await act(() => wait(50));
    expect(document.querySelector("[data-refuses-drop]")).toBeNull();
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys", "Track 4"]);
    expect(tracksRead().at(-1)).toMatchObject({ kind: "midi" });
    expect(Object.values(lanes()).at(-1)).toStrictEqual(["Chords"]);
  });

  it("refuses a clip pasted on a track of the other kind, and says why", async () => {
    await open();
    await run([
      { action: "selectClips", args: ["Chords"], ref: "Selection" },
      { action: "copy", ref: "Clips" },
      { action: "place", args: ["5.1", "Bass"], ref: "Selection" },
    ]);
    const said = await run([{ action: "paste", ref: "Clips" }]);
    expect(JSON.stringify(said)).toContain(
      "Bass is an audio track, and Chords plays notes."
    );
    expect(lanes().bass).toStrictEqual(["Groove"]);
  });

  it("inserts an audio or a MIDI track and deletes one from a header's menu, which says what it would do", async () => {
    await open();
    await run([{ action: "mute", args: ["Bass", true], ref: "Tracks" }]);
    let item = await menuOn(headerOf("bass"));
    expect(item("Unmute")).toBeDefined();
    await act(async () => {
      fireEvent.click(item("Insert MIDI track"));
      await wait(120);
    });
    expect(order()).toStrictEqual(["Drums", "Bass", "Track 4", "Keys"]);
    expect(tracksRead()[2]).toMatchObject({ kind: "midi", name: "Track 4" });
    const added = document
      .querySelectorAll("[data-track]")[2]
      ?.getAttribute("data-track") as string;
    expect(nameOf(added).getAttribute("aria-description")).toBe("MIDI track");
    expect(nameOf("bass").getAttribute("aria-description")).toBe("Audio track");
    item = await menuOn(headerOf("bass"));
    await act(async () => {
      fireEvent.click(item("Insert audio track"));
      await wait(120);
    });
    expect(tracksRead()[2]).toMatchObject({ kind: "audio", name: "Track 5" });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(50));
    item = await menuOn(headerOf(added));
    await act(async () => {
      fireEvent.click(item("Delete"));
      await wait(120);
    });
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys"]);
  });

  it("goes on under the last track: a press on its grid is on that one, and its column's menu adds a track at the end", async () => {
    await open();
    const [column, grid] = document.querySelectorAll(
      "[data-under-tracks] > *"
    ) as unknown as [HTMLElement, HTMLElement];
    (
      document.querySelector('[data-track="keys"]') as HTMLElement
    ).getBoundingClientRect = () => new DOMRect(0, 0, 320, 64);
    await pressOn(grid, 80);
    expect(entry("Selection")).toMatchObject({ marker: "3.1.1" });
    expect(nameOf("keys").getAttribute("aria-pressed")).toBe("true");
    const item = await menuOn(column, "Tracks");
    await act(async () => {
      fireEvent.click(item("Insert MIDI track"));
      await wait(120);
    });
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys", "Track 4"]);
    expect(tracksRead().at(-1)).toMatchObject({ kind: "midi" });
  });

  it("adds an audio or a MIDI track at the end from the corner under the headers, the keys going to it", async () => {
    await open();
    const corner = document.querySelector("[data-add-track]") as HTMLElement;
    const button = corner.querySelector("button") as HTMLElement;
    expect(button.textContent).toBe("Add track");
    const pick = async (label: string) => {
      await click(button);
      await act(() => wait(80));
      const item = [
        ...document.querySelectorAll<HTMLElement>(
          '[aria-label="Add track"] [role="menuitem"]'
        ),
      ].find((each) => each.querySelector("span")?.textContent === label);
      await act(async () => {
        fireEvent.click(item as HTMLElement);
        await wait(120);
      });
    };
    await pick("MIDI track");
    expect(order()).toStrictEqual(["Drums", "Bass", "Keys", "Track 4"]);
    expect(tracksRead().at(-1)).toMatchObject({ kind: "midi" });
    expect(document.activeElement?.textContent).toBe("Track 4");
    await pick("Audio track");
    expect(tracksRead().at(-1)).toMatchObject({
      kind: "audio",
      name: "Track 5",
    });
  });

  it("dresses the clips with no colour of their own in their track's", async () => {
    await open();
    await run([{ action: "color", args: ["red", "Bass"], ref: "Tracks" }]);
    const groove = headerOf("bass").parentElement?.querySelector<HTMLElement>(
      '[data-slot="timeline-clip"]'
    ) as HTMLElement;
    expect(groove.style.getPropertyValue("--primary")).toBe(CLIP_HUES.red);
    expect(headerOf("bass").style.getPropertyValue("--track-color")).toBe(
      CLIP_HUES.red
    );
  });

  it("adds, moves and deletes tracks for an agent, a deleted track's clips coming back with it on Undo", async () => {
    await open();
    await run([
      { action: "add", args: ["Vox", "Keys"], ref: "Tracks" },
      { action: "move", args: ["Vox", 1], ref: "Tracks" },
      { action: "remove", args: [["Drums"]], ref: "Tracks" },
    ]);
    expect(order()).toStrictEqual(["Vox", "Bass", "Keys"]);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(50));
    expect(order()).toStrictEqual(["Vox", "Drums", "Bass", "Keys"]);
    expect(lanes().drums).toStrictEqual(["Beat"]);
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, its take lanes", (_, settings) => {
  /** The lanes drawn, by name: the tracks' and their take lanes'. */
  const rows = () =>
    [...document.querySelectorAll("[data-track]")].map((lane) =>
      lane.parentElement?.getAttribute("aria-label")
    );
  const laneOf = (id: string) =>
    document.querySelector(`[data-track="${id}"]`) as HTMLElement;
  const clipsOn = (id: string) =>
    [...laneOf(id).querySelectorAll('[data-slot="timeline-clip-header"]')].map(
      (header) => header.textContent
    );
  /** What the track plays from a take lane, as it is drawn in it: where, and how long. */
  const played = (id: string) =>
    [...laneOf(id).children]
      .filter((each) => each.hasAttribute("data-take-played"))
      .map((band) => [
        (band as HTMLElement).style.getPropertyValue("--timeline-offset"),
        (band as HTMLElement).style.getPropertyValue("--timeline-length"),
      ]);
  const takeName = (name: string) =>
    [...document.querySelectorAll<HTMLElement>("[data-take-label]")].find(
      (label) => label.textContent === name
    ) as HTMLElement;
  const hit = async (pressed: string, init: KeyboardEventInit = {}) => {
    await act(async () => {
      (document.activeElement as Element).dispatchEvent(
        trusted(pressed, { cancelable: true, ...init })
      );
      await wait(80);
    });
  };
  const open = async () => {
    bench(settings);
    await act(() => wait(500));
  };
  const showTakes = async () => {
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Take lanes of Keys" })
      );
      await wait(80);
    });
  };

  it("shows the keys' take lanes from the button in its header, draws the take its track plays, and hides them with Mod+Alt+U", async () => {
    await open();
    expect(rows()).toStrictEqual(["Drums", "Bass", "Keys"]);
    await showTakes();
    expect(rows()).toStrictEqual([
      "Drums",
      "Bass",
      "Keys",
      "Keys, Take 1",
      "Keys, Take 2",
      "Keys, Take 3",
    ]);
    expect(
      screen
        .getByRole("button", { name: "Take lanes of Keys" })
        .getAttribute("aria-expanded")
    ).toBe("true");
    expect(clipsOn("keys-take-3")).toStrictEqual(["Chords 3"]);
    expect(played("keys-take-2")).toStrictEqual([["16", "16"]]);
    expect(played("keys-take-1")).toStrictEqual([]);
    takeName("Take 2").focus();
    await hit("u", { altKey: true, code: "KeyU", ctrlKey: true });
    expect(rows()).toStrictEqual(["Drums", "Bass", "Keys"]);
  });

  it("auditions a take from the button in its header and with T, the track's lane silent meanwhile, and says it to an agent", async () => {
    await open();
    await showTakes();
    const button = () =>
      screen.getByRole("button", { name: "Audition Take 3" });
    const rowOf = (id: string) => laneOf(id).parentElement as HTMLElement;
    expect(button().getAttribute("aria-pressed")).toBe("false");
    await act(async () => {
      fireEvent.click(button());
      await wait(80);
    });
    expect(button().getAttribute("aria-pressed")).toBe("true");
    expect(rowOf("keys-take-3").hasAttribute("data-auditioned")).toBe(true);
    expect(rowOf("keys").hasAttribute("data-silent")).toBe(true);
    expect(entry("Takes")).toMatchObject({
      tracks: [{ audition: "Take 3", track: "Keys" }],
    });
    // T on another take's name: that one heard alone instead.
    takeName("Take 1").focus();
    await hit("t", { code: "KeyT" });
    expect(button().getAttribute("aria-pressed")).toBe("false");
    expect(
      screen
        .getByRole("button", { name: "Audition Take 1" })
        .getAttribute("aria-pressed")
    ).toBe("true");
    await hit("t", { code: "KeyT" });
    expect(rowOf("keys").hasAttribute("data-silent")).toBe(false);
    expect(rowOf("keys-take-1").hasAttribute("data-auditioned")).toBe(false);
  });

  it("comps a take by a drag on it in the draw mode, and a clip pressed on one whole", async () => {
    await open();
    await showTakes();
    await run([{ action: "draw", args: [true], ref: "Automation" }]);
    expect(laneOf("keys-take-1").hasAttribute("data-drawing")).toBe(true);
    /** Ten px a beat, as the selection's tests lay the lanes out. */
    for (const id of ["keys-take-1", "keys-take-3"]) {
      laneOf(id).getBoundingClientRect = () => new DOMRect(0, 400, 320, 48);
    }
    const point = async (type: string, target: Element, x: number) => {
      await act(async () => {
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            cancelable: true,
            clientX: x,
            clientY: 420,
            // Off the grid.
            ctrlKey: true,
            isPrimary: true,
            pointerId: 1,
            pointerType: "mouse",
          })
        );
        await wait(50);
      });
    };
    // Bars 6 and 7 of the first take, in the track on release.
    await point("pointerdown", laneOf("keys-take-1"), 200);
    await point("pointermove", laneOf("keys-take-1"), 240);
    await point("pointerup", laneOf("keys-take-1"), 240);
    expect(clipsOn("keys")).toStrictEqual(["Chords", "Chords 1", "Chords"]);
    expect(played("keys-take-1")).toStrictEqual([["20", "4"]]);
    // A press with no drag on the third take's clip: the whole of it.
    const third = laneOf("keys-take-3").querySelector(
      '[data-slot="timeline-clip"]'
    ) as Element;
    await point("pointerdown", third, 250);
    await point("pointerup", third, 250);
    expect(played("keys-take-3")).toStrictEqual([["20", "12"]]);
    expect(clipsOn("keys")).toStrictEqual(["Chords", "Chords 3"]);
    // Out of the draw mode, a drag only selects.
    await run([{ action: "draw", args: [false], ref: "Automation" }]);
    await point("pointerdown", laneOf("keys-take-1"), 200);
    await point("pointermove", laneOf("keys-take-1"), 240);
    await point("pointerup", laneOf("keys-take-1"), 240);
    expect(clipsOn("keys")).toStrictEqual(["Chords", "Chords 3"]);
  });

  it("moves the edge between two pieces of a comp by a drag on its band's edge, one step to undo, and by the arrows", async () => {
    await open();
    await showTakes();
    await run([
      { action: "comp", args: ["Keys, Take 1", "6.1", "7.1"], ref: "Takes" },
    ]);
    /** The edges of the comp drawn in a take lane: which end of its band, and where. */
    const edges = (id: string) =>
      [...laneOf(id).querySelectorAll<HTMLElement>("[data-take-edge]")].map(
        (edge) => [
          edge.getAttribute("data-take-edge"),
          edge.style.getPropertyValue("--timeline-offset"),
        ]
      );
    await act(() => wait(50));
    expect(edges("keys-take-1")).toStrictEqual([
      ["start", "20"],
      ["end", "24"],
    ]);
    expect(edges("keys-take-2")).toStrictEqual([
      ["end", "20"],
      ["start", "24"],
    ]);
    const [start] = laneOf("keys-take-1").querySelectorAll("[data-take-edge]");
    expect(start?.getAttribute("role")).toBe("slider");
    expect(start?.getAttribute("aria-label")).toBe(
      "Edge between Take 2 and Take 1"
    );
    expect(start?.getAttribute("aria-valuetext")).toBe("6.1.1");
    /** Ten px a beat, as the selection's tests lay the lanes out. */
    laneOf("keys-take-1").getBoundingClientRect = () =>
      new DOMRect(0, 400, 320, 48);
    const point = async (type: string, x: number) => {
      await act(async () => {
        (start as Element).dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            cancelable: true,
            clientX: x,
            clientY: 420,
            // Off the grid.
            ctrlKey: true,
            isPrimary: true,
            pointerId: 1,
            pointerType: "mouse",
          })
        );
        await wait(50);
      });
    };
    // Two beats earlier: Take 1 from bar 5, beat 3.
    await point("pointerdown", 200);
    await point("pointermove", 190);
    await point("pointermove", 180);
    await point("pointerup", 180);
    expect(played("keys-take-1")).toStrictEqual([["18", "6"]]);
    expect(played("keys-take-2")).toStrictEqual([
      ["16", "2"],
      ["24", "8"],
    ]);
    expect(clipsOn("keys")).toStrictEqual(["Chords", "Chords 1", "Chords"]);
    expect(entry("Takes")).toMatchObject({
      tracks: [{ edges: [{ at: "5.3.1" }, { at: "7.1.1" }], track: "Keys" }],
    });
    // The drag is one step.
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(80);
    });
    expect(played("keys-take-1")).toStrictEqual([["20", "4"]]);
    // Focused, the arrows move it by a grid step.
    (start as HTMLElement).focus();
    // To the grid line after, held where Take 1 keeps a step.
    await hit("ArrowRight");
    expect(played("keys-take-1")).toStrictEqual([["23.75", "0.25"]]);
    expect(document.activeElement).toBe(start);
    expect(start?.getAttribute("aria-valuetext")).toBe("6.4.4");
    // And back past where it was, to the grid line before, held where Take 2 keeps one.
    await hit("ArrowLeft");
    expect(played("keys-take-1")).toStrictEqual([["16.25", "7.75"]]);
  });

  it("resizes a take lane by its edge, every take lane of its track with Alt, and with Alt, plus and minus on its name, its track's height its own", async () => {
    await open();
    await showTakes();
    const rowHeight = (name: string) =>
      document.querySelector<HTMLElement>(
        `[data-take-of][aria-label="${name}"]`
      )?.style.height;
    const takeHeights = () =>
      (
        entry("Takes") as unknown as {
          tracks: { takes: { height?: number }[] }[];
        }
      ).tracks[0]?.takes.map((take) => take.height);
    await run([{ action: "resize", args: ["Keys, Take 2", 96], ref: "Takes" }]);
    await act(() => wait(50));
    expect(rowHeight("Keys, Take 2")).toBe("96px");
    const edge = document.querySelector(
      '[aria-label="Keys, Take 2 height"] input, input[aria-label="Keys, Take 2 height"]'
    ) as HTMLInputElement;
    expect(edge.value).toBe("96");
    edge.focus();
    await hit("ArrowDown");
    expect(takeHeights()).toStrictEqual([undefined, 104, undefined]);
    await hit("ArrowDown", { altKey: true });
    expect(takeHeights()).toStrictEqual([112, 112, 112]);
    expect(rowHeight("Keys, Take 1")).toBe("112px");
    // The track keeps its own.
    expect(tracksRead()[2]?.height).toBe("auto");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(80);
    });
    expect(takeHeights()).toStrictEqual([undefined, 104, undefined]);
    takeName("Take 1").focus();
    await hit("=", { altKey: true, code: "Equal" });
    expect(takeHeights()).toStrictEqual([56, 104, undefined]);
    await hit("-", { altKey: true, code: "Minus" });
    expect(takeHeights()).toStrictEqual([48, 104, undefined]);
    expect(tracksRead()[2]?.height).toBe("auto");
  });

  it("copies the time selected on a take into its track with Enter, and puts the take after in place with Ctrl and Down", async () => {
    await open();
    await showTakes();
    await run([
      {
        action: "select",
        args: ["6.1", "7.1", "Keys, Take 1"],
        ref: "Selection",
      },
    ]);
    (
      document.querySelector('[aria-label="Insert marker"]') as HTMLElement
    ).focus();
    await hit("Enter");
    expect(clipsOn("keys")).toStrictEqual(["Chords", "Chords 1", "Chords"]);
    expect(played("keys-take-1")).toStrictEqual([["20", "4"]]);
    expect(played("keys-take-2")).toStrictEqual([
      ["16", "4"],
      ["24", "8"],
    ]);
    await hit("ArrowDown", { ctrlKey: true });
    expect(clipsOn("keys")).toStrictEqual(["Chords", "Chords 2", "Chords"]);
    expect(entry("Selection")).toMatchObject({
      selection: { tracks: ["Keys, Take 2"] },
    });
    expect(played("keys-take-2")).toStrictEqual([["16", "16"]]);
  });

  it("takes the keys on a take lane's name: duplicate, rename, move, delete, insert, and Left hides them", async () => {
    await open();
    await showTakes();
    takeName("Take 1").focus();
    await hit("d", { code: "KeyD", ctrlKey: true });
    expect(rows().slice(3)).toStrictEqual([
      "Keys, Take 1",
      "Keys, Take 4",
      "Keys, Take 2",
      "Keys, Take 3",
    ]);
    // The copy takes the keys, and has the take's clips.
    expect(document.activeElement?.textContent).toBe("Take 4");
    await hit("F2");
    await act(async () => {
      const field = document.activeElement as HTMLInputElement;
      field.value = "Best";
      field.dispatchEvent(trusted("Enter", { cancelable: true }));
      await wait(80);
    });
    await hit("ArrowUp", { ctrlKey: true });
    expect(rows().slice(3)).toStrictEqual([
      "Keys, Best",
      "Keys, Take 1",
      "Keys, Take 2",
      "Keys, Take 3",
    ]);
    expect(document.activeElement?.textContent).toBe("Best");
    await hit("Delete");
    expect(rows().slice(3)).toStrictEqual([
      "Keys, Take 1",
      "Keys, Take 2",
      "Keys, Take 3",
    ]);
    await hit("T", { altKey: true, code: "KeyT", shiftKey: true });
    expect(rows().at(-1)).toBe("Keys, Take 4");
    expect(document.activeElement?.textContent).toBe("Take 4");
    await hit("ArrowLeft");
    expect(rows()).toStrictEqual(["Drums", "Bass", "Keys"]);
    expect(document.activeElement?.textContent).toBe("Keys");
  });

  it("opens a take lane's menu on a right-click on its header, which deletes the ones its track plays nothing from", async () => {
    await open();
    await showTakes();
    await act(async () => {
      takeName("Take 3").dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          button: 2,
          cancelable: true,
          clientX: 10,
          clientY: 10,
        })
      );
      await wait(80);
    });
    const item = [
      ...document.querySelectorAll<HTMLElement>(
        '[aria-label="Take lane"] [role="menuitem"]'
      ),
    ].find(
      (each) =>
        each.querySelector("span")?.textContent === "Delete unused take lanes"
    ) as HTMLElement;
    await act(async () => {
      fireEvent.click(item);
      await wait(120);
    });
    expect(rows()).toStrictEqual(["Drums", "Bass", "Keys", "Keys, Take 2"]);
  });

  it("is read and comped by an agent, and Undo takes the comp back", async () => {
    await open();
    expect(entry("Takes")).toMatchObject({
      tracks: [
        {
          shown: false,
          takes: [
            { name: "Take 1", played: [] },
            { name: "Take 2", played: ["5.1.1 to 9.1.1"] },
            { name: "Take 3", played: [] },
          ],
          track: "Keys",
        },
      ],
    });
    await run([
      { action: "show", args: ["Keys"], ref: "Takes" },
      { action: "comp", args: ["Keys, Take 3", "7.1", "9.1"], ref: "Takes" },
    ]);
    expect(clipsOn("keys")).toStrictEqual(["Chords", "Chords 3"]);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(80));
    expect(clipsOn("keys")).toStrictEqual(["Chords"]);
  });
});

describe("Arrangement, its automation", () => {
  const automationRead = () =>
    entry("Automation") as unknown as {
      tracks: {
        automation?: {
          lane: string;
          points: { at: string; curve?: number; id: string; value: string }[];
        }[];
        lanes: string[];
        shown: boolean;
        track: string;
      }[];
    };

  it("is read by an agent: Volume and Pan on every track, the keys' cutoff and the drums' room their own", () => {
    bench();
    const { tracks } = automationRead();
    expect(
      tracks.map((one) => ({
        lanes: one.lanes,
        shown: one.shown,
        track: one.track,
      }))
    ).toStrictEqual([
      { lanes: [], shown: false, track: "Drums" },
      { lanes: [], shown: false, track: "Bass" },
      { lanes: ["Keys, Cutoff"], shown: true, track: "Keys" },
    ]);
    expect(tracks[2]?.automation?.[0]?.points).toStrictEqual([
      { at: "5.1.1", id: "cutoff-1", value: "400 Hz" },
      { at: "8.1.1", curve: 0.4, id: "cutoff-2", value: "12 kHz" },
      { at: "9.1.1", id: "cutoff-3", value: "12 kHz" },
    ]);
  });

  it("puts points for an agent in bars and in the parameter's unit, and Undo takes them back", async () => {
    bench();
    await run([
      { action: "add", args: ["Pan", "Bass"], ref: "Automation" },
      { action: "put", args: ["Bass, Pan", "3.1", -30], ref: "Automation" },
    ]);
    const bass = () => automationRead().tracks[1];
    expect(bass()?.lanes).toStrictEqual(["Bass, Pan"]);
    expect(
      bass()?.automation?.find((each) => each.lane === "Bass, Pan")
    ).toMatchObject({ points: [{ at: "3.1.1", value: "30L" }] });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(
      bass()?.automation?.find((each) => each.lane === "Bass, Pan")
    ).toBeUndefined();
    expect(bass()?.lanes).toStrictEqual(["Bass, Pan"]);
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, its automation lanes", (_, settings) => {
  /** The rows drawn, by name: the tracks' and their automation lanes'. */
  const rows = () =>
    [...document.querySelectorAll("[data-track], [data-automation-lane]")].map(
      (lane) =>
        (
          lane.closest("[data-automation-of]") ?? lane.parentElement
        )?.getAttribute("aria-label")
    );
  const drawnIn = (id: string) =>
    document.querySelector(`[data-automation-lane="${id}"]`) as HTMLElement;
  const pointsOf = (id: string) =>
    [
      ...drawnIn(id).querySelectorAll<HTMLElement>("[data-automation-point]"),
    ].map((point) => point.getAttribute("data-automation-point"));
  const label = (name: string) =>
    [...document.querySelectorAll<HTMLElement>("[data-automation-label]")].find(
      (each) => each.textContent === name
    ) as HTMLElement;
  const hit = async (pressed: string, init: KeyboardEventInit = {}) => {
    await act(async () => {
      (document.activeElement as Element).dispatchEvent(
        trusted(pressed, { cancelable: true, ...init })
      );
      await wait(80);
    });
  };
  const open = async () => {
    bench(settings);
    await act(() => wait(500));
  };
  const toggle = async (track: string) => {
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: `Automation of ${track}` })
      );
      await wait(80);
    });
  };

  it("draws the keys' cutoff under its track, its line and its points, and its value at the position", async () => {
    await open();
    expect(rows()).toStrictEqual(["Drums", "Bass", "Keys", "Keys, Cutoff"]);
    expect(pointsOf("keys/cutoff")).toStrictEqual([
      "cutoff-1",
      "cutoff-2",
      "cutoff-3",
    ]);
    expect(
      drawnIn("keys/cutoff").querySelector("polyline")?.getAttribute("points")
    ).toBeTruthy();
    expect(
      drawnIn("keys/cutoff")
        .closest("[data-automation-of]")
        ?.querySelector("[data-automation-value]")?.textContent
    ).toBe("400 Hz");
    expect(
      screen
        .getByRole("button", { name: "Automation of Keys" })
        .getAttribute("aria-expanded")
    ).toBe("true");
  });

  it("shows a track's lanes from the button in its header, a parameter with points first on one with none, and hides them", async () => {
    await open();
    await toggle("Drums");
    expect(rows()).toStrictEqual([
      "Drums",
      "Drums, Room",
      "Bass",
      "Keys",
      "Keys, Cutoff",
    ]);
    expect(pointsOf("drums/room")).toStrictEqual([
      "room-1",
      "room-2",
      "room-3",
    ]);
    await toggle("Keys");
    expect(rows()).toStrictEqual(["Drums", "Drums, Room", "Bass", "Keys"]);
  });

  it("chooses the lane's parameter from its menu, those with points marked", async () => {
    await open();
    await toggle("Drums");
    await act(async () => {
      fireEvent.click(label("Room"));
      await wait(80);
    });
    const choices = [
      ...document.querySelectorAll<HTMLElement>(
        '[aria-label="Automation lane"] ui-menu-radio-item'
      ),
    ];
    expect(choices.map((each) => each.textContent)).toStrictEqual([
      "Volume",
      "Pan",
      "RoomAutomated",
    ]);
    await act(async () => {
      fireEvent.click(choices[2] as HTMLElement);
      await wait(120);
    });
    expect(rows()).toContain("Drums, Room");
    expect(pointsOf("drums/room")).toStrictEqual([
      "room-1",
      "room-2",
      "room-3",
    ]);
  });

  it("hides a lane with Delete and clears it with Mod+Delete on its parameter, and Left hides the lanes", async () => {
    await open();
    label("Cutoff").focus();
    await hit("Delete", { ctrlKey: true });
    expect(pointsOf("keys/cutoff")).toStrictEqual([]);
    expect(rows()).toContain("Keys, Cutoff");
    await run([{ action: "add", args: ["Pan", "Keys"], ref: "Automation" }]);
    await act(() => wait(80));
    label("Pan").focus();
    await hit("Delete");
    expect(rows()).toStrictEqual(["Drums", "Bass", "Keys", "Keys, Cutoff"]);
    expect(document.activeElement?.textContent).toBe("Cutoff");
    await hit("ArrowLeft");
    expect(rows()).toStrictEqual(["Drums", "Bass", "Keys"]);
    expect(document.activeElement?.textContent).toBe("Keys");
  });

  it("resizes a lane by its edge, every lane of its track with Alt, and with Alt, plus and minus over its row, its track's height its own", async () => {
    await open();
    await run([{ action: "add", args: ["Pan", "Keys"], ref: "Automation" }]);
    await act(() => wait(80));
    const rowHeight = (name: string) =>
      document.querySelector<HTMLElement>(
        `[data-automation-of][aria-label="${name}"]`
      )?.style.height;
    const heights = () =>
      (
        entry("Automation") as unknown as {
          tracks: { heights?: Record<string, number> }[];
        }
      ).tracks[2]?.heights;
    await run([
      { action: "resize", args: ["Keys, Cutoff", 96], ref: "Automation" },
    ]);
    await act(() => wait(50));
    expect(rowHeight("Keys, Cutoff")).toBe("96px");
    const edge = document.querySelector(
      '[aria-label="Keys, Cutoff height"] input, input[aria-label="Keys, Cutoff height"]'
    ) as HTMLInputElement;
    expect(edge.value).toBe("96");
    edge.focus();
    await hit("ArrowDown");
    expect(heights()).toStrictEqual({ "Keys, Cutoff": 104 });
    await hit("ArrowDown", { altKey: true });
    expect(heights()).toStrictEqual({ "Keys, Cutoff": 112, "Keys, Pan": 112 });
    expect(rowHeight("Keys, Pan")).toBe("112px");
    // The track keeps its own.
    expect(tracksRead()[2]?.height).toBe("auto");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(80);
    });
    expect(heights()).toStrictEqual({ "Keys, Cutoff": 104 });
    label("Pan").focus();
    await hit("=", { altKey: true, code: "Equal" });
    expect(heights()).toStrictEqual({ "Keys, Cutoff": 104, "Keys, Pan": 72 });
    await hit("-", { altKey: true, code: "Minus" });
    expect(heights()).toStrictEqual({ "Keys, Cutoff": 104, "Keys, Pan": 64 });
    expect(rowHeight("Keys, Pan")).toBe("64px");
    expect(tracksRead()[2]?.height).toBe("auto");
  });

  it("shows the handles that stretch and tilt a stretch selected on a lane, over it alone", async () => {
    await open();
    const handles = () =>
      document.querySelector<HTMLElement>(
        '[data-automation-lane="keys/cutoff"] [data-automation-handles]'
      );
    expect(handles()?.hasAttribute("data-hidden") ?? true).toBe(true);
    await run([
      {
        action: "select",
        args: ["2.1", "4.1", ["Keys, Cutoff"]],
        ref: "Selection",
      },
    ]);
    await act(() => wait(80));
    expect(handles()?.hasAttribute("data-hidden")).toBe(false);
    expect(
      [...(handles()?.children ?? [])].map((each) =>
        each.getAttribute("data-automation-handle")
      )
    ).toEqual(["start", "scale", "end"]);
    await run([{ action: "selectAll", ref: "Selection" }]);
    await act(() => wait(80));
    expect(handles()?.hasAttribute("data-hidden")).toBe(true);
  });

  it("draws each track's first lane over its clips while asked, its points there too, and stops", async () => {
    await open();
    const over = () =>
      document.querySelector(
        '[data-track="keys"] [data-over-clips][data-automation-lane="keys/cutoff"]'
      );
    expect(over()).toBeNull();
    await run([{ action: "overClips", args: [true], ref: "Automation" }]);
    await act(() => wait(120));
    expect(entry("Automation")).toMatchObject({ overClips: true });
    expect(over()?.querySelectorAll("[data-automation-point]").length).toBe(3);
    await run([{ action: "overClips", args: [false], ref: "Automation" }]);
    await act(() => wait(120));
    expect(over()).toBeNull();
  });

  it("switches latch from a lane's menu, which an agent reads", async () => {
    await open();
    const opened = async () => {
      await act(async () => {
        fireEvent.click(label("Cutoff"));
        await wait(80);
      });
      return screen.getByRole("menuitemcheckbox", { name: LATCH });
    };
    const latch = await opened();
    expect(latch.getAttribute("aria-checked")).toBe("false");
    await act(async () => {
      fireEvent.click(latch);
      await wait(80);
    });
    expect(entry("Automation")).toMatchObject({ latch: true });
    await hit("Escape");
    expect((await opened()).getAttribute("aria-checked")).toBe("true");
  });

  it("shows and hides a track's lanes with A on its name", async () => {
    await open();
    (
      [...document.querySelectorAll<HTMLElement>("[data-track-label]")].find(
        (each) => each.textContent === "Bass"
      ) as HTMLElement
    ).focus();
    await hit("a", { code: "KeyA" });
    expect(rows()).toStrictEqual([
      "Drums",
      "Bass",
      "Bass, Volume",
      "Keys",
      "Keys, Cutoff",
    ]);
    expect(pointsOf("bass/volume")).toStrictEqual(["volume-1", "volume-2"]);
    await hit("a", { code: "KeyA" });
    expect(rows()).toStrictEqual(["Drums", "Bass", "Keys", "Keys, Cutoff"]);
  });

  it("plays a lane's value by hand from its control, with the arrows or a drag, its line grey until the button beside it, the menu or the agent gives it back", async () => {
    await open();
    const row = () =>
      drawnIn("keys/cutoff").closest("[data-automation-of]") as HTMLElement;
    const value = () =>
      row().querySelector("[data-automation-value]") as HTMLElement;
    const held = () =>
      (entry("Automation") as unknown as { held?: { lane: string }[] }).held;
    const overridden = () => row().hasAttribute("data-overridden");
    expect(value().getAttribute("role")).toBe("slider");
    expect(value().getAttribute("aria-label")).toBe("Keys, Cutoff value");
    expect(value().getAttribute("aria-valuetext")).toBe("400 Hz");
    expect(value().getAttribute("aria-keyshortcuts")).toContain("ArrowUp");
    // The arrows: held while pressed, played by hand once let go.
    value().focus();
    await hit("ArrowUp");
    await act(async () => {
      value().dispatchEvent(
        new KeyboardEvent("keyup", { bubbles: true, key: "ArrowUp" })
      );
      await wait(80);
    });
    expect(overridden()).toBe(true);
    expect(row().getAttribute("data-hand")).toBe("override");
    expect(held()).toMatchObject([{ lane: "Keys, Cutoff" }]);
    expect(value().textContent).not.toBe("400 Hz");
    expect(value().getAttribute("aria-valuetext")).toBe(value().textContent);
    // Its points stay.
    expect(pointsOf("keys/cutoff")).toHaveLength(3);
    await act(async () => {
      fireEvent.click(
        row().querySelector("[data-automation-reenable]") as HTMLElement
      );
      await wait(80);
    });
    expect(overridden()).toBe(false);
    expect(row().getAttribute("data-hand")).toBe("line");
    expect(held()).toBeUndefined();
    expect(value().textContent).toBe("400 Hz");
    expect(document.activeElement).toBe(value());
    // A drag up: higher.
    const pointer = async (type: string, y: number) => {
      await act(async () => {
        value().dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            cancelable: true,
            clientX: 10,
            clientY: y,
            isPrimary: true,
            pointerId: 1,
            pointerType: "mouse",
          })
        );
        await wait(40);
      });
    };
    const before = Number(value().getAttribute("aria-valuenow"));
    await pointer("pointerdown", 200);
    await pointer("pointermove", 150);
    await pointer("pointerup", 150);
    expect(overridden()).toBe(true);
    expect(Number(value().getAttribute("aria-valuenow"))).toBeGreaterThan(
      before
    );
    // The lane's menu gives it back too.
    await act(async () => {
      fireEvent.click(label("Cutoff"));
      await wait(80);
    });
    const item = document.querySelector<HTMLElement & { disabled?: boolean }>(
      '[aria-label="Automation lane"] ui-menu-item[value="automation-reenable"]'
    );
    expect(item?.textContent).toContain("Re-enable automation");
    expect(item?.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(item as HTMLElement);
      await wait(120);
    });
    expect(overridden()).toBe(false);
    // An agent's.
    await run([
      { action: "touch", args: ["Keys, Cutoff", "2 kHz"], ref: "Automation" },
    ]);
    await act(() => wait(80));
    expect(overridden()).toBe(true);
    await run([{ action: "reenable", ref: "Automation" }]);
    await act(() => wait(80));
    expect(overridden()).toBe(false);
  });

  it("moves a clip's points with it, one step of undo, unless the padlock beside the grid, Mod+Shift+L or the agent locks them", async () => {
    await open();
    const cutoff = () =>
      (
        entry("Automation") as unknown as {
          tracks: {
            automation?: { lane: string; points: { at: string }[] }[];
          }[];
        }
      ).tracks
        .flatMap((track) => track.automation ?? [])
        .find((lane) => lane.lane === "Keys, Cutoff")
        ?.points.map((point) => point.at);
    const padlock = () =>
      screen.getByRole("button", { name: "Lock automation" }) as HTMLElement;
    const locked = () =>
      (entry("Automation") as unknown as { locked: string }).locked;
    expect(padlock().getAttribute("aria-pressed")).toBe("false");
    expect(padlock().getAttribute("aria-keyshortcuts")).toContain("Shift+L");
    // Its hint says what it does.
    const hint = () =>
      padlock().closest("ui-tooltip")?.querySelector("ui-tooltip-content")
        ?.textContent;
    expect(hint()).toContain("Lock automation: points stay as clips move");
    await run([
      { action: "move", args: ["chords", { at: "3.1" }], ref: "Arrangement" },
    ]);
    await act(() => wait(80));
    expect(cutoff()?.[0]).toBe("3.1.1");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(80);
    });
    expect(cutoff()).toStrictEqual(["5.1.1", "8.1.1", "9.1.1"]);
    // Locked from the padlock: the points stay.
    await act(async () => {
      fireEvent.click(padlock());
      await wait(80);
    });
    expect(locked()).toBe("on");
    expect(padlock().getAttribute("aria-pressed")).toBe("true");
    expect(hint()).toContain("Unlock automation");
    await run([
      { action: "move", args: ["chords", { at: "3.1" }], ref: "Arrangement" },
    ]);
    await act(() => wait(80));
    expect(cutoff()).toStrictEqual(["5.1.1", "8.1.1", "9.1.1"]);
    // Mod+Shift+L opens it, and the agent shuts it.
    label("Cutoff").focus();
    await hit("L", { ctrlKey: true, shiftKey: true });
    expect(locked()).toBe("off");
    expect(padlock().getAttribute("aria-pressed")).toBe("false");
    await run([{ action: "lock", args: [true], ref: "Automation" }]);
    await act(() => wait(80));
    expect(padlock().getAttribute("aria-pressed")).toBe("true");
  });

  it("moves every lane's points with the time, the line kept, in the clips' step", async () => {
    await open();
    const cutoff = () =>
      (
        entry("Automation") as unknown as {
          tracks: {
            automation?: { lane: string; points: { at: string }[] }[];
          }[];
        }
      ).tracks
        .flatMap((track) => track.automation ?? [])
        .find((lane) => lane.lane === "Keys, Cutoff")
        ?.points.map((point) => point.at);
    expect(cutoff()).toStrictEqual(["5.1.1", "8.1.1", "9.1.1"]);
    await run([{ action: "insert", args: ["2/1", "6.1"], ref: "Time" }]);
    await act(() => wait(80));
    // Held at the value the line had at 6.1 through the two bars opened.
    expect(cutoff()).toStrictEqual([
      "5.1.1",
      "6.1.1",
      "8.1.1",
      "10.1.1",
      "11.1.1",
    ]);
    expect(pointsOf("keys/cutoff")).toHaveLength(5);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(80);
    });
    expect(cutoff()).toStrictEqual(["5.1.1", "8.1.1", "9.1.1"]);
    expect(pointsOf("keys/cutoff")).toStrictEqual([
      "cutoff-1",
      "cutoff-2",
      "cutoff-3",
    ]);
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)(
  "Arrangement in %s, an automation line's gestures",
  (_, settings) => {
    const drawnIn = (id: string) =>
      document.querySelector(`[data-automation-lane="${id}"]`) as HTMLElement;
    const square = (id: string) =>
      document.querySelector(`[data-automation-point="${id}"]`) as HTMLElement;
    const lineOf = (id: string) =>
      drawnIn(id).querySelector("[data-automation-line]") as Element;
    const inputOf = (id: string) =>
      drawnIn(id).querySelector("[data-automation-input]") as HTMLInputElement;
    const readout = () =>
      drawnIn("keys/cutoff").querySelector(
        "[data-automation-readout]"
      ) as HTMLElement;
    const read = () =>
      entry("Automation") as unknown as {
        editing?: { lane: string; point?: { at: string; id: string } };
        tracks: {
          automation?: {
            lane: string;
            points: { at: string; curve?: number; id: string; value: string }[];
          }[];
        }[];
      };
    const cutoff = () =>
      read().tracks[2]?.automation?.find((each) => each.lane === "Keys, Cutoff")
        ?.points ?? [];
    /** The cutoff's lane 320 px wide, ten a beat, and 100 px tall, from 300 down; 400 Hz is 43 px up it on its log scale. */
    const LOW = 356.6;
    const open = async () => {
      bench(settings);
      await act(() => wait(500));
      drawnIn("keys/cutoff").getBoundingClientRect = () =>
        new DOMRect(0, 300, 320, 100);
    };
    const point = async (
      type: string,
      target: Element,
      at: [number, number],
      keys: PointerEventInit = {}
    ) => {
      await act(async () => {
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            cancelable: true,
            clientX: at[0],
            clientY: at[1],
            isPrimary: true,
            pointerId: 1,
            pointerType: "mouse",
            ...keys,
          })
        );
        await wait(50);
      });
    };
    const doubleClick = async (
      target: Element,
      at: [number, number],
      keys: MouseEventInit = {}
    ) => {
      await act(async () => {
        target.dispatchEvent(
          new MouseEvent("dblclick", {
            bubbles: true,
            cancelable: true,
            clientX: at[0],
            clientY: at[1],
            ...keys,
          })
        );
        await wait(50);
      });
    };
    const hit = async (pressed: string, init: KeyboardEventInit = {}) => {
      await act(async () => {
        (document.activeElement as Element).dispatchEvent(
          trusted(pressed, { cancelable: true, ...init })
        );
        await wait(50);
      });
    };

    it("drags a point one way alone with Shift, writes its value as it goes, and Escape drops a drag", async () => {
      await open();
      const low = square("cutoff-1");
      await point("pointerdown", low, [160, LOW]);
      // Off the grid with Ctrl: here it is four bars wide.
      await point("pointermove", low, [200, LOW + 4], {
        ctrlKey: true,
        shiftKey: true,
      });
      expect(readout().hidden).toBe(false);
      expect(readout().textContent).toBe("400 Hz");
      await point("pointerup", low, [200, LOW + 4], {
        ctrlKey: true,
        shiftKey: true,
      });
      expect(readout().hidden).toBe(true);
      expect(cutoff()[0]).toMatchObject({ at: "6.1.1", value: "400 Hz" });
      expect(read().editing).toMatchObject({
        lane: "Keys, Cutoff",
        point: { id: "cutoff-1" },
      });
      expect(document.activeElement).toBe(inputOf("keys/cutoff"));
      // Up the travel, as far as the pointer, then dropped.
      await point("pointerdown", low, [200, LOW]);
      await point("pointermove", low, [200, LOW - 30]);
      expect(cutoff()[0]?.value).not.toBe("400 Hz");
      await hit("Escape");
      await point("pointerup", low, [200, LOW - 30]);
      expect(cutoff()[0]).toMatchObject({ at: "6.1.1", value: "400 Hz" });
      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      });
      expect(cutoff()[0]).toMatchObject({ at: "5.1.1", value: "400 Hz" });
    });

    it("puts a point where the line is with a press on it, changing nothing, and takes one off with a double-click", async () => {
      await open();
      await point("pointerdown", lineOf("keys/cutoff"), [100, LOW], {
        ctrlKey: true,
      });
      await point("pointerup", lineOf("keys/cutoff"), [100, LOW], {
        ctrlKey: true,
      });
      expect(cutoff().map((each) => [each.at, each.value])).toStrictEqual([
        ["3.3.1", "400 Hz"],
        ["5.1.1", "400 Hz"],
        ["8.1.1", "12 kHz"],
        ["9.1.1", "12 kHz"],
      ]);
      const made = cutoff()[0]?.id as string;
      await doubleClick(square(made), [100, LOW]);
      expect(cutoff()).toHaveLength(3);
    });

    it("bends the line with Alt and a drag, and straightens it with Alt and a double-click", async () => {
      await open();
      await point("pointerdown", lineOf("keys/cutoff"), [220, 332], {
        altKey: true,
      });
      await point("pointermove", lineOf("keys/cutoff"), [220, 320], {
        altKey: true,
      });
      await point("pointerup", lineOf("keys/cutoff"), [220, 320], {
        altKey: true,
      });
      expect(cutoff()[0]?.curve).toBeLessThan(0);
      expect(cutoff()).toHaveLength(3);
      await doubleClick(lineOf("keys/cutoff"), [220, 320], { altKey: true });
      expect(cutoff()[0]?.curve).toBeUndefined();
    });

    it("takes the keys on a lane's range input: point to point, a value, a step in time, a point put at the marker, one taken off, the lane cleared", async () => {
      await open();
      const input = inputOf("keys/cutoff");
      await act(async () => {
        input.focus();
        await wait(50);
      });
      expect(read().editing?.point?.id).toBe("cutoff-1");
      expect(input.getAttribute("aria-valuetext")).toBe(
        "Point 1 of 3, 5.1.1, 400 Hz"
      );
      await hit("ArrowRight");
      expect(read().editing?.point?.id).toBe("cutoff-2");
      await hit("End");
      expect(read().editing?.point?.id).toBe("cutoff-3");
      await hit("Home");
      expect(read().editing?.point?.id).toBe("cutoff-1");
      await hit("ArrowUp");
      expect(cutoff()[0]?.value).not.toBe("400 Hz");
      await hit("ArrowRight", { shiftKey: true });
      expect(cutoff()[0]?.at).not.toBe("5.1.1");
      await hit("Enter");
      expect(read().editing?.point?.at).toBe("1.1.1");
      expect(cutoff()).toHaveLength(4);
      await hit("Delete");
      expect(cutoff()).toHaveLength(3);
      expect(document.activeElement).toBe(input);
      await hit("Delete", { ctrlKey: true });
      expect(cutoff()).toStrictEqual([]);
    });

    it("bends a segment by the handle at its middle, writes its curve as it goes, straightens it with a double-click, and with Alt and the arrows", async () => {
      await open();
      const handles = () =>
        [
          ...drawnIn("keys/cutoff").querySelectorAll("[data-automation-curve]"),
        ].map((each) => each.getAttribute("data-automation-curve"));
      // The last segment is flat, 12 kHz to 12 kHz: nothing to bend.
      expect(handles()).toStrictEqual(["cutoff-1"]);
      const handle = drawnIn("keys/cutoff").querySelector(
        '[data-automation-curve="cutoff-1"]'
      ) as Element;
      await point("pointerdown", handle, [220, 332]);
      await point("pointermove", handle, [220, 320]);
      expect(readout().textContent).toMatch(CURVE_TEXT);
      expect(handle.hasAttribute("data-dragging")).toBe(true);
      await point("pointerup", handle, [220, 320]);
      expect(cutoff()[0]?.curve).toBeLessThan(0);
      expect(readout().hidden).toBe(true);
      await doubleClick(handle, [220, 320]);
      expect(cutoff()[0]?.curve).toBeUndefined();
      // From the keys: Up lifts the middle of a rising segment.
      await hit("ArrowUp", { altKey: true });
      expect(cutoff()[0]?.curve).toBeCloseTo(-0.05, 5);
      await hit("ArrowUp", { altKey: true, shiftKey: true });
      expect(cutoff()[0]?.curve).toBeCloseTo(-0.55, 5);
      expect(inputOf("keys/cutoff").getAttribute("aria-valuetext")).toBe(
        "Point 1 of 3, 5.1.1, 400 Hz, Curve -55%"
      );
      await hit("Backspace", { altKey: true });
      expect(cutoff()[0]?.curve).toBeUndefined();
      expect(cutoff()).toHaveLength(3);
    });

    /** The cutoff's lane, where the selection measures a press: as wide and tall as its line. */
    const laneOf = () => {
      const lane = drawnIn("keys/cutoff").parentElement as HTMLElement;
      lane.getBoundingClientRect = () => new DOMRect(0, 300, 320, 100);
      return lane;
    };
    const band = () =>
      laneOf().querySelector(
        '[data-slot="timeline-time-selection"]'
      ) as HTMLElement;
    const drag = async (lane: Element, from: number, to: number) => {
      await point("pointerdown", lane, [from, 310], { ctrlKey: true });
      await point("pointermove", lane, [to, 310], { ctrlKey: true });
      await point("pointerup", lane, [to, 310], { ctrlKey: true });
    };
    const undo = async () => {
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
        await wait(50);
      });
    };

    it("puts the insert marker on the lane with a press off the line, and selects time on it alone with a drag", async () => {
      await open();
      const lane = laneOf();
      await point("pointerdown", lane, [80, 310], { ctrlKey: true });
      await point("pointerup", lane, [80, 310], { ctrlKey: true });
      expect(entry("Selection")).toMatchObject({
        marker: "3.1.1",
        selection: { tracks: ["Keys, Cutoff"] },
      });
      expect(cutoff()).toHaveLength(3);
      await drag(lane, 120, 200);
      expect(entry("Selection")).toMatchObject({
        selection: { range: "4.1.1 to 6.1.1", tracks: ["Keys, Cutoff"] },
      });
      expect(document.activeElement).toBe(band());
      expect(entry("Automation")).toMatchObject({
        available: ["copy", "duplicate", "cut", "erase"],
      });
    });

    it("copies, duplicates, deletes and pastes the stretch with its band's keys, each a step", async () => {
      await open();
      const lane = laneOf();
      await drag(lane, 120, 200);
      await hit("c", { ctrlKey: true });
      expect(entry("Clipboard")).toMatchObject({
        copied: { points: 3, tracks: ["Keys, Cutoff"] },
      });
      await hit("d", { ctrlKey: true });
      expect(entry("Selection")).toMatchObject({
        selection: { range: "6.1.1 to 8.1.1", tracks: ["Keys, Cutoff"] },
      });
      // The copy holds the line from 4.1 to 6.1: flat, then rising from the first point.
      expect(cutoff().map((each) => each.at)).toContain("7.1.1");
      await hit("Delete");
      expect(
        cutoff().filter((each) => ["6.3.1", "7.1.1"].includes(each.at))
      ).toStrictEqual([]);
      await hit("v", { ctrlKey: true });
      expect(cutoff().map((each) => each.at)).toContain("7.1.1");
      await undo();
      await undo();
      await undo();
      expect(cutoff().map((each) => each.id)).toStrictEqual([
        "cutoff-1",
        "cutoff-2",
        "cutoff-3",
      ]);
    });

    it("raises the line in the stretch with a drag on it, a point at each edge, and moves its points together with a drag on one", async () => {
      await open();
      const lane = laneOf();
      await drag(lane, 120, 260);
      // The line at 7.1 is high up the lane: down 20 px, a fifth of the travel.
      await point("pointerdown", lineOf("keys/cutoff"), [240, 320]);
      await point("pointermove", lineOf("keys/cutoff"), [240, 340]);
      expect(readout().hidden).toBe(false);
      await point("pointerup", lineOf("keys/cutoff"), [240, 340]);
      expect(cutoff().map((each) => each.at)).toStrictEqual([
        "4.1.1",
        "4.1.1",
        "5.1.1",
        "7.3.1",
        "7.3.1",
        "8.1.1",
        "9.1.1",
      ]);
      await undo();
      // The point at 5.1 takes its stretch a bar on, off the grid with Ctrl.
      await point("pointerdown", square("cutoff-1"), [160, LOW]);
      await point("pointermove", square("cutoff-1"), [200, LOW], {
        ctrlKey: true,
      });
      await point("pointerup", square("cutoff-1"), [200, LOW], {
        ctrlKey: true,
      });
      expect(cutoff()[0]).toMatchObject({ at: "6.1.1", id: "cutoff-1" });
      expect(entry("Selection")).toMatchObject({
        selection: { range: "5.1.1 to 8.3.1" },
      });
    });

    it("has the stretch's commands in the lane's menu, which a right-click on the lane opens", async () => {
      await open();
      const lane = laneOf();
      await drag(lane, 120, 200);
      await act(async () => {
        lane.dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 160,
            clientY: 310,
          })
        );
        await wait(80);
      });
      const item = (label: string) =>
        [
          ...document.querySelectorAll<HTMLElement>(
            '[aria-label="Automation lane"] ui-menu-item'
          ),
        ].find((each) => each.textContent?.startsWith(label)) as HTMLElement & {
          disabled: boolean;
        };
      expect(item("Copy").disabled).toBe(false);
      expect(item("Paste").disabled).toBe(true);
      await act(async () => {
        fireEvent.click(item("Copy"));
        await wait(120);
      });
      expect(entry("Clipboard")).toMatchObject({ copied: { points: 3 } });
    });

    it("draws steps with B on, a quarter of the grid wide with Shift, freehand with Mod, the mode in the grid's menu", async () => {
      await open();
      const lane = laneOf();
      await act(async () => {
        inputOf("keys/cutoff").focus();
        await wait(50);
      });
      await hit("b", { code: "KeyB" });
      expect(entry("Automation")).toMatchObject({ drawing: true });
      expect(lane.hasAttribute("data-drawing")).toBe(true);
      await reachMenus();
      const item = document.querySelector(
        '[aria-label="Grid"] ui-menu-checkbox-item[value="draw"]'
      ) as HTMLElement & { checked: boolean };
      expect(item.checked).toBe(true);
      // Here the grid is four bars wide: a quarter of it is a bar.
      const shift = { shiftKey: true };
      await point("pointerdown", lane, [40, 330], shift);
      await point("pointermove", lane, [80, 330], shift);
      await point("pointermove", lane, [120, 330], shift);
      expect(readout().hidden).toBe(false);
      await point("pointerup", lane, [120, 330], shift);
      expect(cutoff().map((each) => each.at)).toStrictEqual([
        "2.1.1",
        "2.1.1",
        "5.1.1",
        "5.1.1",
        "8.1.1",
        "9.1.1",
      ]);
      await undo();
      expect(cutoff()).toHaveLength(3);
      // Freehand, then dropped with Escape; the keys go to the lane drawn on.
      (document.activeElement as HTMLElement).blur();
      const free = { ctrlKey: true };
      await point("pointerdown", lane, [40, 330], free);
      expect(document.activeElement).toBe(inputOf("keys/cutoff"));
      await point("pointermove", lane, [60, 340], free);
      await point("pointermove", lane, [80, 320], free);
      expect(cutoff().length).toBeGreaterThan(5);
      await hit("Escape");
      await point("pointerup", lane, [80, 320], free);
      expect(cutoff().map((each) => each.id)).toStrictEqual([
        "cutoff-1",
        "cutoff-2",
        "cutoff-3",
      ]);
      await hit("b", { code: "KeyB" });
      expect(entry("Automation")).not.toHaveProperty("drawing");
      expect(lane.hasAttribute("data-drawing")).toBe(false);
    });
  }
);

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, what its clips play", (_, settings) => {
  it("gives every clip an element its content is drawn in, and draws the sound in the look an agent or the settings ask", async () => {
    const asked: Settings[] = [];
    const props = {
      onChange: () => true,
      onSettingsChange: (changes: Settings) => asked.push(changes),
    };
    const view = render(<ArrangementBench {...props} settings={settings} />);
    await act(() => wait(500));
    expect(
      [...document.querySelectorAll("[data-clip-content]")].map((each) => [
        each.getAttribute("data-clip-content"),
        each.closest('[data-slot="timeline-clip"]') !== null,
      ])
    ).toStrictEqual([
      ["beat", true],
      ["groove", true],
      ["chords", true],
    ]);
    await run([{ action: "look", args: [{ fill: "rms" }], ref: "View" }]);
    expect(entry("View")).toMatchObject({ look: { fill: "rms" } });
    expect(asked.at(-1)).toMatchObject({ "clips-fill.rms": true });
    view.rerender(
      <ArrangementBench
        {...props}
        settings={{ ...settings, "clips-color.centroid": true }}
      />
    );
    await act(() => wait(100));
    expect(entry("View")).toMatchObject({
      look: { color: "centroid", fill: "density" },
    });
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, its clip view", (_, settings) => {
  const panel = () =>
    document.querySelector<HTMLElement>("[data-clip-view]") as HTMLElement;
  const bar = () =>
    panel().querySelector<HTMLElement>(
      '[data-clip-view-action="toggle"]'
    ) as HTMLElement;
  const clipInput = (clip: string) =>
    document.querySelector<HTMLElement>(
      `[data-slot="timeline-clip"][data-clip="${clip}"] [data-slot="timeline-clip-input"]`
    ) as HTMLElement;
  const notesShown = () =>
    panel().querySelectorAll('[data-slot="piano-roll-note"]').length;
  const key = async (pressed: string) => {
    await act(async () => {
      (document.activeElement as Element).dispatchEvent(
        trusted(pressed, { cancelable: true })
      );
      await wait(120);
    });
  };
  const open = async () => {
    bench(settings);
    await act(() => wait(500));
  };

  it("opens on a double-click on a clip's body, its notes in a piano roll, and gives the keys there and back with Escape", async () => {
    await open();
    expect(bar().getAttribute("aria-expanded")).toBe("false");
    expect(bar().textContent).toBe("Clip");
    await act(async () => {
      document
        .querySelector('[data-slot="timeline-clip"][data-clip="chords"]')
        ?.dispatchEvent(
          new MouseEvent("dblclick", { bubbles: true, cancelable: true })
        );
      await wait(150);
    });
    expect(panel().hasAttribute("data-open")).toBe(true);
    expect(bar().getAttribute("aria-expanded")).toBe("true");
    expect(bar().textContent).toBe("ChordsMIDI");
    expect(notesShown()).toBe(36);
    expect(entry("Clip view")).toMatchObject({
      clip: "Chords",
      kind: "midi",
      open: true,
    });
    // The roll takes the keys once it is drawn, however long that takes.
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("data-slot")).toBe(
        "piano-roll-grid"
      )
    );
    await key("Escape");
    expect(document.activeElement).toBe(clipInput("chords"));
  });

  it("opens on a press on a clip, the keys staying where they are, and not on a drag or a press with Shift", async () => {
    await open();
    const at = async (slot: string, to: number, shiftKey = false) => {
      const target = document.querySelector(
        `[data-slot="timeline-clip"][data-clip="chords"]${slot}`
      ) as HTMLElement;
      const init = { bubbles: true, button: 0, clientY: 10, shiftKey };
      await act(async () => {
        target.dispatchEvent(
          new PointerEvent("pointerdown", { ...init, clientX: 10 })
        );
        target.dispatchEvent(
          new PointerEvent("pointerup", { ...init, clientX: to })
        );
        target.dispatchEvent(
          new MouseEvent("click", { ...init, clientX: to, detail: 1 })
        );
        await wait(450);
      });
    };
    const header = ' [data-slot="timeline-clip-header"]';
    await at(header, 40);
    expect(panel().hasAttribute("data-open")).toBe(false);
    await at(header, 10, true);
    expect(panel().hasAttribute("data-open")).toBe(false);
    await at(header, 10);
    expect(panel().hasAttribute("data-open")).toBe(true);
    expect(bar().textContent).toBe("ChordsMIDI");
    expect(panel().contains(document.activeElement)).toBe(false);
    await act(async () => {
      fireEvent.click(bar());
      await wait(50);
    });
    await at("", 10);
    expect(panel().hasAttribute("data-open")).toBe(true);
  });

  it("follows the clip selected while open, opens with Enter on a clip and closes from its bar", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await run([{ action: "selectClips", args: ["Beat"], ref: "Selection" }]);
    await act(() => wait(50));
    expect(bar().textContent).toBe("BeatAudio");
    expect(
      panel().querySelector('[data-slot="waveform-region"]')
    ).not.toBeNull();
    expect(notesShown()).toBe(0);
    await act(async () => {
      fireEvent.click(bar());
      await wait(50);
    });
    expect(entry("Clip view")).toMatchObject({ open: false });
    expect(panel().hasAttribute("data-open")).toBe(false);
    act(() => clipInput("chords").focus());
    await key("Enter");
    expect(entry("Clip view")).toMatchObject({ clip: "Chords", open: true });
    expect(notesShown()).toBe(36);
  });

  it("shows an audio clip's sound with the stretch it plays, which its edges trim, a key a step and an agent too, each one step", async () => {
    await open();
    await run([{ action: "open", args: ["Beat"], ref: "Clip view" }]);
    await act(() => wait(100));
    const start = screen.getByRole("slider", { name: "Clip start" });
    expect(start.getAttribute("aria-valuetext")).toBe("1.1.1");
    expect(
      screen
        .getByRole("slider", { name: "Clip end" })
        .getAttribute("aria-valuetext")
    ).toBe("9.1.1");
    expect(entry("Clip view")).toMatchObject({
      plays: ["1.1.1", "9.1.1"],
      sourceEnds: "9.1.1",
    });
    act(() => start.focus());
    await key("ArrowRight");
    expect(entry("Clip view")).toMatchObject({ plays: ["1.1.2", "9.1.1"] });
    expect(
      screen
        .getByRole("slider", { name: "Clip start" })
        .getAttribute("aria-valuetext")
    ).toBe("1.1.2");
    await run([{ action: "trim", args: ["2.1", null], ref: "Clip view" }]);
    await act(() => wait(50));
    expect(entry("Clip view")).toMatchObject({ plays: ["2.1.1", "9.1.1"] });
    // The transport's position, in the source: the clip begins at bar 2 of it now.
    await run([{ action: "seek", args: ["3.1"], ref: "Transport" }]);
    await act(() => wait(50));
    expect(
      screen
        .getByRole("slider", { name: "Beat's sound" })
        .getAttribute("aria-valuetext")
    ).toBe("3.1.1");
    // The agent's trim, then the key's.
    const undo = screen.getByRole("button", { name: "Undo" });
    act(() => {
      fireEvent.click(undo);
      fireEvent.click(undo);
    });
    await act(() => wait(50));
    expect(entry("Clip view")).toMatchObject({ plays: ["1.1.1", "9.1.1"] });
    act(() => screen.getByRole("slider", { name: "Clip start" }).focus());
    await key("Escape");
    expect(document.activeElement).toBe(clipInput("beat"));
  });

  it("draws a looped clip's brace over its notes and over its sound in place of the stretch it plays, which an agent and its edges' keys move, each one step", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    const loops = () => (entry("Clip view") as { loops?: string[] }).loops;
    const said = (name: string) =>
      screen.getByRole("slider", { name }).getAttribute("aria-valuetext");
    // A MIDI clip loops its whole source: the brace over all its notes.
    expect(loops()).toEqual(["1.1.1", "5.1.1"]);
    await run([{ action: "loop", args: ["1.1", "3.1"], ref: "Clip view" }]);
    await act(() => wait(80));
    expect(loops()).toEqual(["1.1.1", "3.1.1"]);
    expect(
      panel()
        .querySelector<HTMLElement>('[data-slot="timeline-region"]')
        ?.style.getPropertyValue("--timeline-length")
    ).toBe("8");
    // Its edges say where it is now, in Vue too.
    expect(said("Clip loop end")).toBe("8");
    act(() => screen.getByRole("slider", { name: "Clip loop end" }).focus());
    await key("ArrowLeft");
    // A sixteenth, the step the roll puts the notes on, in every view.
    expect(loops()?.[1]).toBe("2.4.4");
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(80));
    expect(loops()).toEqual(["1.1.1", "3.1.1"]);
    // A sound plays once until it loops: its stretch's edges, then the brace's.
    await run([{ action: "open", args: ["Groove"], ref: "Clip view" }]);
    await act(() => wait(150));
    expect(loops()).toBeUndefined();
    expect(screen.queryByRole("slider", { name: "Clip loop end" })).toBeNull();
    await run([{ action: "loop", args: ["1.1", "2.1"], ref: "Clip view" }]);
    await act(() => wait(150));
    expect(loops()).toEqual(["1.1.1", "2.1.1"]);
    expect(screen.queryByRole("slider", { name: "Clip end" })).toBeNull();
    expect(said("Clip loop start")).toBe("1.1.1");
    expect(said("Clip loop end")).toBe("2.1.1");
    expect(
      document.querySelectorAll(
        '[data-slot="timeline-clip"][data-clip="groove"] [data-clip-turn]'
      ).length
    ).toBeGreaterThan(1);
  });

  it("marks the start and end of a clip that plays once over its notes, its edges trimming it, a key a step and an agent too, each one step, what it does not play shaded", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    const plays = () => (entry("Clip view") as { plays?: string[] }).plays;
    const shade = (side: "after" | "before") =>
      panel().querySelector<HTMLElement>(`[data-clip-shade="${side}"]`);
    const unit = (beats: number) => `calc(var(--timeline-unit) * ${beats})`;
    const said = (name: string) =>
      screen.getByRole("slider", { name }).getAttribute("aria-valuetext");
    // Looped, its brace: nothing shaded before the loop, the rest past it.
    expect(screen.queryByRole("slider", { name: "Clip end" })).toBeNull();
    expect(shade("before")?.style.width).toBe(unit(0));
    expect(shade("after")?.style.left).toBe(unit(16));
    // Played once, its region in place of the brace.
    await act(async () => {
      fireEvent.click(
        document.querySelector('[data-clip-view-action="loop"]') as HTMLElement
      );
      await wait(120);
    });
    expect(screen.queryByRole("slider", { name: "Clip loop end" })).toBeNull();
    expect(said("Clip start")).toBe("0");
    expect(said("Clip end")).toBe("16");
    // Its end a sixteenth sooner, the notes after it shaded.
    act(() => screen.getByRole("slider", { name: "Clip end" }).focus());
    await key("ArrowLeft");
    expect(plays()).toEqual(["1.1.1", "4.4.4"]);
    expect(shade("after")?.style.left).toBe(unit(15.75));
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(80));
    expect(plays()).toEqual(["1.1.1", "5.1.1"]);
    // An agent's trim: the region and the shades where it says.
    await run([{ action: "trim", args: ["2.1", "4.1"], ref: "Clip view" }]);
    await act(() => wait(80));
    expect(plays()).toEqual(["2.1.1", "4.1.1"]);
    expect(said("Clip start")).toBe("4");
    expect(said("Clip end")).toBe("12");
    expect(shade("before")?.style.width).toBe(unit(4));
    expect(shade("after")?.style.left).toBe(unit(12));
  });

  it("holds a reversed clip's start to its source's end and its end to its source's start, as its edges trim the other end of what it plays", async () => {
    await open();
    // Groove plays its whole source, 24 beats: four taken off its end, then reversed.
    await run([
      { action: "open", args: ["Groove"], ref: "Clip view" },
      { action: "trim", args: [null, "6.1"], ref: "Clip view" },
      { action: "reverse", args: ["Groove"], ref: "Clips" },
    ]);
    await act(() => wait(120));
    const placed = () => {
      const clip = document.querySelector<HTMLElement>(
        '[data-slot="timeline-clip"][data-clip="groove"]'
      );
      return ["--timeline-offset", "--timeline-length", "--clip-offset"].map(
        (name) => clip?.style.getPropertyValue(name)
      );
    };
    expect(placed()).toEqual(["8", "20", "0"]);
    // Its start shows the end of what it plays: as far back as the source goes.
    act(() => screen.getByRole("slider", { name: "Groove start" }).focus());
    await key("Home");
    expect(placed()).toEqual(["4", "24", "0"]);
    // Its end shows the source's start, where the source begins already.
    act(() => screen.getByRole("slider", { name: "Groove end" }).focus());
    await key("End");
    expect(placed()).toEqual(["4", "24", "0"]);
    // Shorter from its end, the stretch it plays begins later in the source.
    await key("Home");
    expect(placed()[2]).not.toBe("0");
  });

  it("edits an audio clip's sound with the transport's waveform: a cue an agent puts is written to the clip's source, one step", async () => {
    await open();
    await run([{ action: "open", args: ["Beat"], ref: "Clip view" }]);
    await act(() => wait(100));
    const cued = () =>
      (
        entry("Sources") as unknown as { sources: { cues?: number }[] }
      ).sources.filter((each) => each.cues).length;
    // Between two of the cues found in the beat, a sixteenth apart.
    const result = await run([
      { action: "addCue", args: [0.44], ref: "Beat's sound" },
    ]);
    expect(result?.ok).toBe(true);
    await act(() => wait(50));
    expect(cued()).toBe(1);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(50));
    expect(cued()).toBe(0);
  });

  it("draws a clip's notes and writes them back as they are, zoomed out, the shortest an edit makes a sixteenth", async () => {
    await open();
    // The roll laid out narrow, as a browser does: zoomed out, its grid a beat or more.
    const width = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "clientWidth"
    );
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 200,
    });
    try {
      await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
      await act(() => wait(150));
    } finally {
      if (width) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", width);
      }
    }
    const notesNow = () => [
      ...panel().querySelectorAll<HTMLElement>('[data-slot="piano-roll-note"]'),
    ];
    const drawn = () =>
      new Set(
        notesNow().map((each) =>
          each.style.getPropertyValue("--timeline-length")
        )
      );
    const written = () =>
      (
        entry("Clip notes") as unknown as {
          items: { id: string; lane: string; length: string }[];
        }
      ).items;
    // The keys' second pass: a beat and a half, a beat, a beat and a half, each bar.
    expect(drawn()).toEqual(new Set(["1.5", "1"]));
    const before = written();
    const beat = notesNow().find(
      (each) => each.style.getPropertyValue("--timeline-length") === "1"
    ) as HTMLElement;
    const id = beat.getAttribute("data-note");
    act(() => beat.focus());
    await key("ArrowUp");
    // Only that note moved, a semitone up: every other kept its length.
    const after = written();
    expect(after.filter((item) => item.id !== id)).toEqual(
      before.filter((item) => item.id !== id)
    );
    expect(after.find((item) => item.id === id)?.lane).not.toBe(
      before.find((item) => item.id === id)?.lane
    );
    expect(drawn()).toEqual(new Set(["1.5", "1"]));
    // Shortened with Shift and Left down to a sixteenth, and no further.
    const focused = () =>
      panel().querySelector<HTMLElement>(
        `[data-slot="piano-roll-note"][data-note="${id}"]`
      ) as HTMLElement;
    const shorten = async () => {
      await act(async () => {
        focused().focus();
        focused().dispatchEvent(
          trusted("ArrowLeft", { cancelable: true, shiftKey: true })
        );
        await wait(80);
      });
    };
    await shorten();
    await shorten();
    await shorten();
    await shorten();
    expect(focused().style.getPropertyValue("--timeline-length")).toBe("0.25");
  });

  it("zooms the notes as an agent asks, in bars of the source: the roll wider, its grid finer", async () => {
    await open();
    // Laid out 800 px wide, as a browser does: the window has room to be shown.
    const width = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "clientWidth"
    );
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 800,
    });
    const Observer = globalThis.ResizeObserver;
    globalThis.ResizeObserver = LaidOutObserver;
    try {
      await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
      await act(() => wait(150));
      const grid = () =>
        panel().querySelector<HTMLElement>(
          '[data-slot="piano-roll-grid"]'
        ) as HTMLElement;
      // The grid's lines: on the layer a zoom stretches where the roll has one, on the grid in the studio's own look.
      const lines = () =>
        (grid().querySelector<HTMLElement>("[data-lane-stretch]") ?? grid())
          .style.backgroundSize;
      // Opened on the clip's notes, whole.
      expect(entry("Clip notes view")).toMatchObject({
        shown: "1.1.1 to 5.1.1",
      });
      expect(entry("Clip notes view")).not.toHaveProperty("look");
      const fitted = lines();
      const zoomed = await run([{ action: "zoomIn", ref: "Clip notes view" }]);
      await act(() => wait(150));
      expect(zoomed?.steps[0]).toMatchObject({
        result: { ok: true, shown: "2.1.1 to 4.1.1" },
      });
      // The roll's unit is px now, and its lines come closer together, as the grid follows the zoom.
      expect(grid().style.getPropertyValue("--timeline-unit")).toMatch(IN_PX);
      const closer = lines();
      expect(closer).not.toBe(fitted);
      await run([{ action: "showAll", ref: "Clip notes view" }]);
      await act(() => wait(150));
      expect(entry("Clip notes view")).toMatchObject({
        shown: "1.1.1 to 5.1.1",
      });
      expect(lines()).not.toBe(closer);
    } finally {
      globalThis.ResizeObserver = Observer;
      if (width) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", width);
      }
    }
  });

  it("draws the transport's playhead across the notes, in the source's time, past the loop's end in the loop again", async () => {
    await open();
    await run([
      { action: "open", args: ["Chords"], ref: "Clip view" },
      { action: "loop", args: ["1.1", "3.1"], ref: "Clip view" },
      // Bar 7.3 is ten beats into the clip, which plays from bar 5: the loop's eight, then two.
      { action: "seek", args: ["7.3"], ref: "Transport" },
    ]);
    await act(() => wait(150));
    const playhead = panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll-grid"] [data-slot="timeline-playhead"]'
    );
    expect(playhead?.style.getPropertyValue("--timeline-offset")).toBe("2");
  });

  it("zooms the rows' height with Alt and the wheel, the same in every view", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    const frame = () =>
      panel().querySelector<HTMLElement>(
        '[style*="--piano-roll-row-height"]'
      ) as HTMLElement;
    const tall = () =>
      Number.parseFloat(
        frame().style.getPropertyValue("--piano-roll-row-height")
      );
    expect(tall()).toBe(12);
    const viewport = panel().querySelector(
      '[data-slot="timeline-viewport"]'
    ) as HTMLElement;
    const wheel = (altKey: boolean, deltaY: number) => {
      const event = new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        deltaY,
      });
      // The DOM of the tests drops a wheel's modifier keys.
      Object.defineProperty(event, "altKey", { value: altKey });
      return event;
    };
    await act(async () => {
      viewport.dispatchEvent(wheel(true, -100));
      await wait(50);
    });
    expect(tall()).toBeCloseTo(13.8, 6);
    // Without Alt, the wheel scrolls: the rows stay as tall.
    await act(async () => {
      viewport.dispatchEvent(wheel(false, 100));
      await wait(50);
    });
    expect(tall()).toBeCloseTo(13.8, 6);
  });

  /** Opens Chords' notes laid out 800 px wide, as a browser does, and the drag of its first note by the pointer. */
  const dragFirstNote = async () => {
    await open();
    const width = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "clientWidth"
    );
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 800,
    });
    const Observer = globalThis.ResizeObserver;
    globalThis.ResizeObserver = LaidOutObserver;
    try {
      await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
      await act(() => wait(150));
    } finally {
      globalThis.ResizeObserver = Observer;
      if (width) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", width);
      }
    }
    const grid = panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll-grid"]'
    ) as HTMLElement;
    grid.getBoundingClientRect = () => new DOMRect(0, 0, 800, 480);
    const note = panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll-note"]'
    ) as HTMLElement;
    const id = note.getAttribute("data-note");
    const noteRead = () =>
      (
        entry("Clip notes") as unknown as {
          items: { id: string; lane: string; length: string; start: string }[];
        }
      ).items.find((item) => item.id === id);
    const point = async (type: string, clientX: number) => {
      await act(async () => {
        note.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            cancelable: true,
            clientX,
            clientY: 10,
            isPrimary: true,
            pointerId: 1,
            pointerType: "mouse",
          })
        );
        await wait(30);
      });
    };
    return { id, note, noteRead, point };
  };
  const sourcesCount = () =>
    (entry("Sources") as unknown as { sources: unknown[] }).sources.length;
  const undoable = () =>
    screen
      .getByRole("button", { name: "Undo" })
      .getAttribute("aria-disabled") !== "true";
  const gestureShown = () =>
    panel()
      .querySelector('[data-slot="piano-roll"]')
      ?.getAttribute("data-gesture");

  it("deletes every note with Cmd+A then Delete or Backspace on the grid, one step, undone", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    const grid = panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll-grid"]'
    ) as HTMLElement;
    act(() => grid.focus());
    await act(async () => {
      grid.dispatchEvent(trusted("a", { cancelable: true, metaKey: true }));
      await wait(80);
    });
    expect(
      panel().querySelectorAll('[data-slot="piano-roll-note"][data-selected]')
        .length
    ).toBe(36);
    await key("Backspace");
    expect(notesShown()).toBe(0);
    expect(entry("Clip notes")).toMatchObject({ items: [] });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(80));
    expect(notesShown()).toBe(36);
  });

  it("moves every note with Cmd+A then the arrows on the grid, each key one step, undone", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    const written = () =>
      new Map(
        (
          entry("Clip notes") as unknown as {
            items: {
              id: string;
              lane: string;
              length: string;
              start: string;
            }[];
          }
        ).items.map((item) => [item.id, item])
      );
    const before = written();
    const grid = panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll-grid"]'
    ) as HTMLElement;
    act(() => grid.focus());
    await act(async () => {
      grid.dispatchEvent(trusted("a", { cancelable: true, metaKey: true }));
      await wait(80);
    });
    // Up a semitone: every note on another row, where it was in time.
    await key("ArrowUp");
    const up = written();
    expect(up.size).toBe(36);
    for (const [id, note] of before) {
      expect(up.get(id)?.lane).not.toBe(note.lane);
      expect(up.get(id)?.start).toBe(note.start);
    }
    // Then a step shorter, with Shift: the chords fill the clip, so they could not move in time.
    await act(async () => {
      grid.dispatchEvent(
        trusted("ArrowLeft", { cancelable: true, shiftKey: true })
      );
      await wait(120);
    });
    const shorter = written();
    for (const [id, note] of up) {
      expect(shorter.get(id)?.start).toBe(note.start);
      expect(shorter.get(id)?.length).not.toBe(note.length);
    }
    // Two keys, two steps.
    const undo = async () => {
      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      });
      await act(() => wait(80));
    };
    await undo();
    await undo();
    expect(written()).toStrictEqual(before);
  });

  it("draws a note on a triplet, off the sixteenths, and keeps it there through the roll's edits", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    const added = await run([
      {
        action: "add",
        args: [{ at: 1 / 3, lane: "C6", length: "1/16" }],
        ref: "Clip notes",
      },
    ]);
    expect(added?.ok).toBe(true);
    await act(() => wait(80));
    const id = (
      entry("Clip notes") as unknown as {
        items: { id: string; lane: string }[];
      }
    ).items.find((item) => item.lane === "C6")?.id as string;
    const offset = () =>
      panel()
        .querySelector<HTMLElement>(
          `[data-slot="piano-roll-note"][data-note="${id}"]`
        )
        ?.style.getPropertyValue("--timeline-offset");
    expect(Number(offset())).toBeCloseTo(1 / 3);
    // Up a semitone from the grid: still on its triplet.
    await run([{ action: "select", args: [id], ref: "Clip notes" }]);
    const grid = panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll-grid"]'
    ) as HTMLElement;
    act(() => grid.focus());
    await key("ArrowUp");
    expect(
      (
        entry("Clip notes") as unknown as {
          items: { id: string; lane: string }[];
        }
      ).items.find((item) => item.id === id)?.lane
    ).toBe("C#6");
    expect(Number(offset())).toBeCloseTo(1 / 3);
  });

  it("draws a note's chance and its deactivation as an agent sets them, and keeps both through the roll's edits", async () => {
    await open();
    await run([
      { action: "open", args: ["Chords"], ref: "Clip view" },
      { action: "lane", args: ["chance", true], ref: "Clip notes tools" },
    ]);
    await act(() => wait(150));
    const read = () =>
      (
        entry("Clip notes") as unknown as {
          items: { active?: boolean; chance?: number; id: string }[];
        }
      ).items;
    const id = read()[0]?.id as string;
    await run([
      {
        action: "set",
        args: [id, { active: false, chance: 0.5 }],
        ref: "Clip notes",
      },
    ]);
    await act(() => wait(80));
    const note = () =>
      panel().querySelector(`[data-slot="piano-roll-note"][data-note="${id}"]`);
    const chance = () =>
      [...panel().querySelectorAll('[data-slot="piano-roll-velocity-lane"]')]
        .find(
          (lane) =>
            (lane.getAttribute("data-level") ?? lane.getAttribute("level")) ===
            "chance"
        )
        ?.querySelector<HTMLElement>(
          `[data-slot="piano-roll-velocity"][data-note="${id}"]`
        );
    expect(note()?.hasAttribute("data-muted")).toBe(true);
    expect(chance()?.style.getPropertyValue("--piano-roll-level")).toBe("0.5");
    // Every note up a semitone from the grid: this one still half likely, still off.
    const grid = panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll-grid"]'
    ) as HTMLElement;
    act(() => grid.focus());
    await act(async () => {
      grid.dispatchEvent(trusted("a", { cancelable: true, metaKey: true }));
      await wait(80);
    });
    await key("ArrowUp");
    expect(read().find((item) => item.id === id)).toMatchObject({
      active: false,
      chance: 0.5,
    });
    expect(note()?.hasAttribute("data-muted")).toBe(true);
    expect(chance()?.style.getPropertyValue("--piano-roll-level")).toBe("0.5");
  });

  it("gives a drag of a note up with Escape: the note where it was, nothing written, nothing to undo, the drag read while it goes", async () => {
    const { note, noteRead, point } = await dragFirstNote();
    const before = noteRead();
    const copies = sourcesCount();
    expect(undoable()).toBe(false);
    await point("pointerdown", 100);
    await point("pointermove", 180);
    await point("pointermove", 260);
    expect(noteRead()?.start).not.toBe(before?.start);
    // While it goes: the roll says what it does, and the agent reads the notes a person's drag holds.
    expect(gestureShown()).toBe("move");
    expect(entry("Clip notes")).toMatchObject({ gesture: "drag" });
    await act(async () => {
      note.dispatchEvent(trusted("Escape", { cancelable: true }));
      await wait(60);
    });
    expect(noteRead()).toEqual(before);
    expect(entry("Clip notes")).not.toHaveProperty("gesture");
    expect(gestureShown()).toBeNull();
    // Nothing written: the clip has no copy of its source, and no step.
    expect(sourcesCount()).toBe(copies);
    expect(undoable()).toBe(false);
    // The pointer let go after changes nothing.
    await point("pointerup", 260);
    expect(noteRead()).toEqual(before);
    expect(undoable()).toBe(false);
  });

  it("gives a drag of a note up when the clip view closes under it, an agent's move after it its own step", async () => {
    const { id, noteRead, point } = await dragFirstNote();
    const before = noteRead();
    await point("pointerdown", 100);
    await point("pointermove", 260);
    expect(noteRead()?.start).not.toBe(before?.start);
    await run([{ action: "close", ref: "Clip view" }]);
    await act(() => wait(80));
    expect(entry("Clip view")).toMatchObject({ open: false });
    expect(entry("Clip notes")).not.toHaveProperty("gesture");
    expect(noteRead()).toEqual(before);
    expect(undoable()).toBe(false);
    const moved = await run([
      { action: "move", args: [id, { at: "1.1.2" }], ref: "Clip notes" },
    ]);
    expect(moved?.ok).toBe(true);
    await act(() => wait(50));
    expect(noteRead()).toMatchObject({ start: "1.1.2" });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(80));
    expect(noteRead()).toEqual(before);
    expect(undoable()).toBe(false);
  });

  it("runs the notes' commands an agent asks for, each one step, the roll drawing what they leave and the notes they select", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    const drawn = () =>
      panel().querySelectorAll<HTMLElement>('[data-slot="piano-roll-note"]');
    const count = drawn().length;
    const first = drawn()[0] as HTMLElement;
    const id = first.getAttribute("data-note") as string;
    const length = Number(first.style.getPropertyValue("--timeline-length"));
    const command = (action: string, args: unknown[]) =>
      run([{ action, args, ref: "Clip notes commands" }]);
    // Chopped in two: one note more, each half as long.
    expect((await command("chop", [2, [id]]))?.ok).toBe(true);
    await act(() => wait(80));
    expect(drawn()).toHaveLength(count + 1);
    const half = panel().querySelector<HTMLElement>(
      `[data-slot="piano-roll-note"][data-note="${id}"]`
    );
    expect(Number(half?.style.getPropertyValue("--timeline-length"))).toBe(
      length / 2
    );
    // The notes an agent finds are selected on the roll: the halves, and any as long.
    expect((await command("find", [{ length: length / 2 }]))?.ok).toBe(true);
    await act(() => wait(80));
    const lit = [...drawn()].filter((note) =>
      note.hasAttribute("data-selected")
    );
    expect(lit.length).toBeGreaterThanOrEqual(2);
    expect(lit.length).toBe(
      (entry("Clip notes commands") as unknown as { count: number }).count
    );
    // Joined again, then each step undone.
    expect((await command("join", []))?.ok).toBe(true);
    await act(() => wait(80));
    expect(drawn()).toHaveLength(count);
    const undo = async () => {
      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      });
      await act(() => wait(80));
    };
    await undo();
    expect(drawn()).toHaveLength(count + 1);
    await undo();
    expect(drawn()).toHaveLength(count);
  });

  it("writes a fine drag of a note off the sixteenths, one step, and an agent's move after it another", async () => {
    await open();
    // The roll laid out as a browser does, 800 px wide: React's zoom fits the clip to it, its grid a sixteenth or so.
    const width = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "clientWidth"
    );
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 800,
    });
    try {
      await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
      await act(() => wait(150));
    } finally {
      if (width) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", width);
      }
    }
    const grid = panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll-grid"]'
    ) as HTMLElement;
    grid.getBoundingClientRect = () => new DOMRect(0, 0, 800, 480);
    const note = panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll-note"]'
    ) as HTMLElement;
    const id = note.getAttribute("data-note");
    const noteRead = () =>
      (
        entry("Clip notes") as unknown as {
          items: { id: string; length: string; start: string }[];
        }
      ).items.find((item) => item.id === id);
    const sourcesNow = () =>
      (entry("Sources") as unknown as { sources: unknown[] }).sources.length;
    const before = noteRead();
    const copies = sourcesNow();
    const point = async (type: string, clientX: number) => {
      await act(async () => {
        note.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            cancelable: true,
            clientX,
            clientY: 10,
            ctrlKey: true,
            isPrimary: true,
            pointerId: 1,
            pointerType: "mouse",
          })
        );
        await wait(30);
      });
    };
    const offset = () =>
      Number(note.style.getPropertyValue("--timeline-offset"));
    const start = offset();
    // Off the grid with Ctrl, and off the notes' sixteenths: written where it is dropped.
    await point("pointerdown", 100);
    await point("pointermove", 107);
    await point("pointermove", 109);
    await point("pointerup", 109);
    const dropped = offset();
    expect(dropped).toBeGreaterThan(start);
    expect(Math.abs(dropped * 4 - Math.round(dropped * 4))).toBeGreaterThan(
      0.01
    );
    // Written: the clip has its own copy of the notes it plays now.
    expect(sourcesNow()).toBe(copies + 1);
    const moved = await run([
      { action: "move", args: [id, { at: "1.1.2" }], ref: "Clip notes" },
    ]);
    expect(moved?.ok).toBe(true);
    await act(() => wait(50));
    expect(noteRead()).toMatchObject({
      id,
      length: before?.length,
      start: "1.1.2",
    });
    const undo = async () => {
      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      });
      await act(() => wait(80));
    };
    // The agent's move a step, the drag another.
    await undo();
    expect(offset()).toBeCloseTo(dropped);
    await undo();
    expect(noteRead()).toEqual(before);
    expect(offset()).toBeCloseTo(start);
    expect(sourcesNow()).toBe(copies);
  });

  it("writes the notes an agent edits to the clip's own copy of its source, one step to undo", async () => {
    await open();
    const sourcesNow = () =>
      (entry("Sources") as unknown as { sources: { id: string }[] }).sources;
    const before = sourcesNow().length;
    await run([
      { action: "open", args: ["Chords"], ref: "Clip view" },
      {
        action: "add",
        args: [[{ at: "1.1", lane: "C6", length: "1/4" }]],
        ref: "Clip notes",
      },
    ]);
    await act(() => wait(50));
    expect(notesShown()).toBe(37);
    // The take that plays the same notes keeps them: the clip has its own now.
    expect(sourcesNow()).toHaveLength(before + 1);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(50));
    expect(notesShown()).toBe(36);
    expect(sourcesNow()).toHaveLength(before);
  });

  const toolsBar = () =>
    panel().querySelector<HTMLElement>("[data-note-tools]") as HTMLElement;
  const roll = () =>
    panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll"]'
    ) as HTMLElement;
  const rows = (only = "") =>
    panel().querySelectorAll(`[data-slot="piano-roll-row"]${only}`).length;
  const lanesShown = () =>
    [...panel().querySelectorAll('[data-slot="piano-roll-velocity-lane"]')].map(
      (lane) => lane.getAttribute("data-level") ?? lane.getAttribute("level")
    );
  const pressTool = async (name: string) => {
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name }));
      await wait(80);
    });
  };

  it("draws or selects, folds the rows, lights a scale and shows the lanes from its bar, B and an agent, each read", async () => {
    await open();
    expect(toolsBar().hidden).toBe(true);
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    expect(toolsBar().hidden).toBe(false);
    expect(entry("Clip notes tools")).toMatchObject({
      fold: false,
      lanes: ["velocity"],
      mode: "select",
      scale: null,
    });
    // Draw from its button, then B on the notes selects again.
    await pressTool("Draw mode");
    expect(roll().getAttribute("data-mode")).toBe("draw");
    expect(
      screen
        .getByRole("button", { name: "Draw mode" })
        .getAttribute("aria-pressed")
    ).toBe("true");
    act(() =>
      (
        panel().querySelector('[data-slot="piano-roll-grid"]') as HTMLElement
      ).focus()
    );
    await key("b");
    expect(roll().getAttribute("data-mode")).toBe("select");
    expect(entry("Clip notes tools")).toMatchObject({ mode: "select" });
    // Folded, only the seven pitches the chords play, a key beside each; with D dorian lit, its rows too.
    const keysShown = () =>
      panel().querySelectorAll('[data-slot="piano-key"]').length;
    await pressTool("Fold rows");
    expect(rows()).toBe(7);
    expect(keysShown()).toBe(7);
    await run([
      { action: "scale", args: ["D dorian"], ref: "Clip notes tools" },
    ]);
    await act(() => wait(80));
    expect(rows()).toBe(rows("[data-in-scale]"));
    expect(rows()).toBeGreaterThan(7);
    expect(keysShown()).toBe(rows());
    expect(
      screen.getByRole("button", { name: "Scale, D dorian" })
    ).not.toBeNull();
    await reachMenus(panel());
    const lit = panel().querySelector(
      'ui-menu-checkbox-item[value="lit"]'
    ) as HTMLElement & { checked: boolean };
    expect(lit.checked).toBe(true);
    // Its checkbox turns it off, the last one kept for lighting it again.
    await act(async () => {
      lit.dispatchEvent(
        new CustomEvent("checkedchange", { detail: { value: false } })
      );
      await wait(80);
    });
    expect(entry("Clip notes tools")).toMatchObject({ scale: null });
    expect(
      screen.getByRole("button", { name: "Scale, D dorian, off" })
    ).not.toBeNull();
    expect(rows()).toBe(7);
    // The chances under the velocities, then neither.
    await run([
      { action: "lane", args: ["chance", true], ref: "Clip notes tools" },
    ]);
    await act(() => wait(80));
    expect(lanesShown()).toStrictEqual(["velocity", "chance"]);
    await run([
      { action: "lane", args: ["velocity", false], ref: "Clip notes tools" },
      { action: "lane", args: ["chance", false], ref: "Clip notes tools" },
    ]);
    await act(() => wait(80));
    expect(lanesShown()).toStrictEqual([]);
    expect(panel().querySelector('[data-slot="piano-roll-lanes"]')).toBeNull();
  });

  it("sets the notes' grid from its bar, its keys and an agent, the arrangement's grid as it was", async () => {
    await open();
    await run([
      { action: "open", args: ["Chords"], ref: "Clip view" },
      { action: "set", args: ["1/8"], ref: "Clip notes grid" },
    ]);
    await act(() => wait(150));
    const gridButton = () =>
      toolsBar().querySelector("[data-grid-menu] button") as HTMLElement;
    expect(gridButton().getAttribute("aria-label")).toBe("Notes grid, 1/8");
    const grid = panel().querySelector(
      '[data-slot="piano-roll-grid"]'
    ) as HTMLElement;
    const hit = async (on: Element, digit: string) => {
      await act(async () => {
        on.dispatchEvent(trusted(digit, { cancelable: true, ctrlKey: true }));
        await wait(50);
      });
    };
    await hit(grid, "3");
    await hit(grid, "4");
    expect(entry("Clip notes grid")).toMatchObject({
      snap: false,
      step: "1/8 T",
    });
    expect(gridButton().getAttribute("aria-label")).toBe(
      "Notes grid, 1/8 T, off"
    );
    expect(entry("Grid")).toMatchObject({ snap: true, triplets: false });
    // A sound shown: its keys are not the notes'.
    await run([{ action: "open", args: ["Beat"], ref: "Clip view" }]);
    await act(() => wait(100));
    expect(toolsBar().hidden).toBe(true);
    await hit(bar(), "3");
    await act(async () => {
      bar().dispatchEvent(trusted("b", { cancelable: true }));
      await wait(50);
    });
    expect(entry("Clip notes grid")).toMatchObject({ triplets: true });
    expect(entry("Clip notes tools")).toMatchObject({ mode: "select" });
  });

  it("folds its tools into a ⋯ menu that holds every one while its head has no room for them beside the clip's name, and unfolds them once it has", async () => {
    // happy-dom lays nothing out and tells no observer: the widths are given, and the head's observer told.
    const observers: { look: () => void; targets: Element[] }[] = [];
    const Observer = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      readonly #seen: { look: () => void; targets: Element[] };
      constructor(callback: ResizeObserverCallback) {
        this.#seen = {
          look: () => callback([], this as unknown as ResizeObserver),
          targets: [],
        };
        observers.push(this.#seen);
      }
      observe(target: Element) {
        this.#seen.targets.push(target);
      }
      unobserve() {
        // Nothing is measured here.
      }
      disconnect() {
        this.#seen.targets = [];
      }
    } as unknown as typeof ResizeObserver;
    try {
      await open();
      await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
      await act(() => wait(150));
      const head = toolsBar().parentElement as HTMLElement;
      const [row, more] = [...toolsBar().children] as HTMLElement[];
      // The tools 380 px wide, the Loop switch 70: they fold under 144 + 380 + 70.
      const widths = [
        [row, 380],
        [head.querySelector('[data-clip-view-action="loop"]'), 70],
      ] as const;
      for (const [element, width] of widths) {
        (element as HTMLElement).getBoundingClientRect = () =>
          ({ width }) as DOMRect;
      }
      const resize = (width: number) => {
        Object.defineProperty(head, "clientWidth", {
          configurable: true,
          value: width,
        });
        act(() => {
          for (const { look, targets } of observers) {
            if (targets.includes(head)) {
              look();
            }
          }
        });
      };
      const moreButton = () =>
        screen.queryByRole("button", { name: "More note tools" });
      resize(640);
      expect(row.hasAttribute("data-folded")).toBe(false);
      expect(moreButton()).toBeNull();
      resize(560);
      expect(row.hasAttribute("data-folded")).toBe(true);
      expect(row.inert).toBe(true);
      expect(moreButton()).not.toBeNull();
      await reachMenus(more);
      // Every tool is in the menu: Draw and its key, Fold, the scale, the lanes and the grid.
      const item = (value: string) =>
        more.querySelector(
          `ui-menu-checkbox-item[value="${value}"]`
        ) as HTMLElement & { checked: boolean };
      expect(item("draw").textContent).toContain("Draw mode");
      expect(item("fold").textContent).toContain("Fold rows");
      expect(item("lit").textContent).toContain("Show scale");
      const subs = () =>
        [...more.querySelectorAll("ui-menu-sub-trigger")].map(
          (trigger) => trigger.textContent
        );
      expect(subs()).toStrictEqual([
        "RootC",
        "ScaleMajor",
        "LanesVelocity",
        `Grid${(entry("Clip notes grid") as unknown as { step: string }).step}`,
        // The notes' commands, as the bar's Notes menu holds them.
        "NotesAll",
        "Chop",
        "Stretch",
        "Pitch",
        "Chance",
        "Time",
        "Select",
      ]);
      // Its picks switch the tools as the bar's do.
      const pick = async (value: string) => {
        await act(async () => {
          item(value).dispatchEvent(
            new CustomEvent("checkedchange", { detail: { value: true } })
          );
          await wait(80);
        });
      };
      await pick("draw");
      await pick("fold");
      await pick("chance");
      await pick("triplets");
      expect(entry("Clip notes tools")).toMatchObject({
        fold: true,
        lanes: ["velocity", "chance"],
        mode: "draw",
      });
      expect(entry("Clip notes grid")).toMatchObject({ triplets: true });
      expect(roll().getAttribute("data-mode")).toBe("draw");
      expect(rows()).toBe(7);
      expect(item("draw").checked).toBe(true);
      expect(subs()[2]).toBe("LanesVelocity, Chance");
      // Unfolded, the bar says what the menu chose.
      resize(1000);
      expect(row.hasAttribute("data-folded")).toBe(false);
      expect(row.inert).toBe(false);
      expect(moreButton()).toBeNull();
      expect(
        screen
          .getByRole("button", { name: "Draw mode" })
          .getAttribute("aria-pressed")
      ).toBe("true");
    } finally {
      globalThis.ResizeObserver = Observer;
    }
  });

  it("holds the notes' commands in its Notes menu, each with its key, on the notes selected or else every note, one step each", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    await reachMenus(toolsBar());
    const menu = toolsBar().querySelector(
      'ui-menu-content[aria-label="Notes"]'
    ) as HTMLElement;
    const item = (label: string) =>
      [...menu.querySelectorAll<HTMLElement>("ui-menu-item")].find((each) =>
        each.textContent?.startsWith(label)
      ) as HTMLElement & { disabled: boolean };
    expect(item("Quantize").textContent).toContain("Q");
    expect(item("Reverse").textContent).toContain("R");
    const time = [...menu.querySelectorAll("ui-menu-sub-trigger")].find(
      (trigger) => trigger.textContent === "Time"
    ) as HTMLElement & { disabled: boolean };
    // The time the notes cover: none selected, none to take.
    expect(time.disabled).toBe(true);
    // Where each note starts, by its id: React and Vue draw them in the order they play.
    const starts = () =>
      Object.fromEntries(
        [
          ...panel().querySelectorAll<HTMLElement>(
            '[data-slot="piano-roll-note"]'
          ),
        ].map((note) => [
          note.getAttribute("data-note"),
          Number(note.style.getPropertyValue("--timeline-offset")),
        ])
      );
    const before = starts();
    const pick = async (label: string) => {
      await act(async () => {
        item(label).dispatchEvent(new CustomEvent("select"));
        await wait(80);
      });
    };
    // Every note, backwards across their span.
    await pick("Reverse");
    expect(starts()).not.toEqual(before);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(80));
    expect(starts()).toEqual(before);
    // The notes selected: deactivated, the item then saying it activates them.
    const ids = (
      entry("Clip notes") as unknown as { items: { id: string }[] }
    ).items
      .slice(0, 2)
      .map((note) => note.id);
    await run([{ action: "select", args: [ids], ref: "Clip notes" }]);
    await act(() => wait(80));
    expect(time.disabled).toBe(false);
    await pick("Deactivate");
    expect(
      panel().querySelectorAll('[data-slot="piano-roll-note"][data-muted]')
    ).toHaveLength(2);
    expect(item("Activate")).toBeDefined();
  });

  it("runs the notes' commands from their keys on the panel while it shows notes, 0 before the roll's viewport takes it to zoom", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    const grid = panel().querySelector<HTMLElement>(
      '[data-slot="piano-roll-grid"]'
    ) as HTMLElement;
    const muted = () =>
      panel().querySelectorAll('[data-slot="piano-roll-note"][data-muted]')
        .length;
    const count = panel().querySelectorAll(
      '[data-slot="piano-roll-note"]'
    ).length;
    act(() => grid.focus());
    const hit = async (target: Element, pressed: string, init = {}) => {
      await act(async () => {
        target.dispatchEvent(trusted(pressed, { cancelable: true, ...init }));
        await wait(80);
      });
    };
    // 0 on the notes: every note selected off, then on again.
    await hit(grid, "a", { metaKey: true });
    await hit(grid, "0");
    expect(muted()).toBe(count);
    await hit(grid, "0");
    expect(muted()).toBe(0);
    // From the bar too.
    const draw = screen.getByRole("button", { name: "Draw mode" });
    await hit(draw, "0");
    expect(muted()).toBe(count);
    // Mod is Control here, Meta on a Mac.
    expect(
      panel()
        .getAttribute("aria-keyshortcuts")
        ?.split(" ")
        .some((keys) => keys.endsWith("+J"))
    ).toBe(true);
    // Each key a step.
    const undo = async () => {
      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      });
      await act(() => wait(80));
    };
    await undo();
    expect(muted()).toBe(0);
    await undo();
    expect(muted()).toBe(count);
  });

  it("plays a key of the roll through the clip's track while its tools preview, read as sounding, and nothing once Preview is off", async () => {
    await open();
    await run([{ action: "open", args: ["Chords"], ref: "Clip view" }]);
    await act(() => wait(150));
    const c4 = panel().querySelector<HTMLElement>(
      '[data-slot="piano-key"][aria-label="C4"]'
    ) as HTMLElement;
    const play = async (type: "keydown" | "keyup") => {
      await act(async () => {
        c4.dispatchEvent(
          new KeyboardEvent(type, {
            bubbles: true,
            cancelable: true,
            key: "Enter",
          })
        );
        await wait(50);
      });
    };
    const sounding = () => entry("Clip notes tools")?.sounding;
    await play("keydown");
    expect(sounding()).toEqual(["C4"]);
    await play("keyup");
    expect(sounding()).toBeUndefined();
    // Off from its button: the key is silent, and the agent reads it off.
    const preview = screen.getByRole("button", { name: "Preview notes" });
    expect(preview.getAttribute("aria-pressed")).toBe("true");
    await act(async () => {
      fireEvent.click(preview);
      await wait(80);
    });
    expect(preview.getAttribute("aria-pressed")).toBe("false");
    expect(entry("Clip notes tools")).toMatchObject({ preview: false });
    // The ⋯ menu's switch says so too.
    await reachMenus(panel());
    const previewItem = panel().querySelector(
      'ui-menu-checkbox-item[value="preview"]'
    ) as HTMLElement & { checked: boolean };
    expect(previewItem.checked).toBe(false);
    await play("keydown");
    expect(sounding()).toBeUndefined();
    await play("keyup");
    // On again for an agent.
    await run([{ action: "preview", args: [true], ref: "Clip notes tools" }]);
    await act(() => wait(80));
    expect(preview.getAttribute("aria-pressed")).toBe("true");
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Arrangement in %s, recording", (_, settings) => {
  const open = async () => {
    bench(settings);
    await act(() => wait(500));
  };
  const recordingRead = () =>
    entry("Recording") as unknown as {
      passes: number;
      phase?: string;
      recording: boolean;
      notes?: { at: string; beats: number; played: number };
      take?: { at: string; beats: number };
    };
  const sourceCount = () =>
    (entry("Sources") as unknown as { sources: unknown[] }).sources.length;
  const f9 = async (after: number) => {
    await act(async () => {
      document.body.dispatchEvent(trusted("F9", { cancelable: true }));
      await wait(after);
    });
  };

  it("records the input into the armed drums with the record button, the take drawn over their lane as it comes, one step", async () => {
    await open();
    await run([{ action: "arm", args: ["Drums", true], ref: "Tracks" }]);
    const before = sourceCount();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });
    await act(() => wait(300));
    expect(recordingRead().recording).toBe(true);
    expect(
      screen
        .getByRole("button", { name: "Record" })
        .getAttribute("aria-pressed")
    ).toBe("true");
    expect(
      document.querySelector(
        '[data-timeline-lane][data-track="drums"] [data-recording-take]'
      )
    ).not.toBeNull();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });
    await act(() => wait(50));
    expect(recordingRead()).toMatchObject({ passes: 1, recording: false });
    expect(sourceCount()).toBe(before + 1);
    expect(document.querySelector("[data-recording-take]")).toBeNull();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    await act(() => wait(50));
    expect(sourceCount()).toBe(before);
  });

  it("records the notes made in code into the armed keys, drawn over their lane as they come, a MIDI take in one step", async () => {
    await open();
    await run([
      { action: "arm", args: ["Keys", true], ref: "Tracks" },
      { action: "seek", args: ["9.1"], ref: "Transport" },
    ]);
    const before = sourceCount();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });
    await act(() => wait(400));
    expect(recordingRead()).toMatchObject({
      notes: { at: "9.1.1" },
      recording: true,
    });
    // A note a beat, the first at once.
    expect(recordingRead().notes?.played).toBeGreaterThanOrEqual(1);
    expect(
      document.querySelector(
        '[data-timeline-lane][data-track="keys"] [data-recording-take]'
      )
    ).not.toBeNull();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });
    await act(() => wait(50));
    expect(recordingRead()).toMatchObject({ passes: 1, recording: false });
    const made = (
      entry("Sources") as unknown as {
        sources: { kind: string; notes?: number }[];
      }
    ).sources.at(-1);
    expect(made?.kind).toBe("midi");
    expect(made?.notes).toBeGreaterThanOrEqual(1);
    expect(sourceCount()).toBe(before + 1);
    expect(document.querySelector("[data-recording-take]")).toBeNull();
  });

  it("starts and stops with F9, and records nothing with no audio track armed", async () => {
    await open();
    await f9(50);
    expect(recordingRead().recording).toBe(false);
    await run([{ action: "arm", args: ["Drums", true], ref: "Tracks" }]);
    await f9(200);
    expect(recordingRead().recording).toBe(true);
    await f9(50);
    expect(recordingRead()).toMatchObject({ passes: 1, recording: false });
  });

  it("records and stops for an agent, which reads where the take is", async () => {
    await open();
    expect((await run([{ action: "record", ref: "Recording" }]))?.ok).toBe(
      false
    );
    await run([
      { action: "arm", args: ["Drums", true], ref: "Tracks" },
      { action: "seek", args: ["9.1"], ref: "Transport" },
      { action: "record", ref: "Recording" },
    ]);
    await act(() => wait(300));
    expect(recordingRead().take?.at.startsWith("9.1")).toBe(true);
    await run([{ action: "stop", ref: "Recording" }]);
    expect(recordingRead()).toMatchObject({ passes: 1, recording: false });
  });

  it("offsets the takes as the settings and the agent say, each moving the other", async () => {
    const asked: Settings[] = [];
    const props = {
      onChange: () => true,
      onSettingsChange: (changes: Settings) => asked.push(changes),
      settings: { ...settings, "offset.-10": true },
    };
    const view = render(<ArrangementBench {...props} />);
    await act(() => wait(500));
    expect(entry("Recording")).toMatchObject({ offset: "-10 ms" });
    await run([{ action: "offset", args: [12], ref: "Recording" }]);
    expect(entry("Recording")).toMatchObject({ offset: "12 ms" });
    // The nearest the settings offer.
    expect(asked.at(-1)).toMatchObject({
      "offset.-10": false,
      "offset.10": true,
    });
    view.unmount();
  });

  it("switches the count-in from its button, Shift+N and the agent, which reads it, its key said in its hint", async () => {
    await open();
    const button = () =>
      screen.getByRole("button", { name: "Count-in" }) as HTMLElement;
    const countIn = () =>
      (entry("Transport") as unknown as { countIn: string }).countIn;
    expect(button().getAttribute("aria-pressed")).toBe("false");
    expect(button().getAttribute("aria-keyshortcuts")).toBe("Shift+N");
    act(() => {
      fireEvent.click(button());
    });
    await act(() => wait(50));
    expect(countIn()).toBe("1 bar");
    expect(button().getAttribute("aria-pressed")).toBe("true");
    await act(async () => {
      document.body.dispatchEvent(
        trusted("N", { cancelable: true, shiftKey: true })
      );
      await wait(60);
    });
    expect(countIn()).toBe("off");
    expect(button().getAttribute("aria-pressed")).toBe("false");
    await run([{ action: "countIn", args: [2], ref: "Transport" }]);
    await act(() => wait(50));
    expect(countIn()).toBe("2 bars");
    expect(button().getAttribute("aria-pressed")).toBe("true");
  });

  it("switches the automation arm from its button, Shift+A and the agent, which reads it, its key said in its hint", async () => {
    await open();
    const button = () =>
      screen.getByRole("button", { name: "Automation arm" }) as HTMLElement;
    const arm = () =>
      (entry("Transport") as unknown as { automationArm: string })
        .automationArm;
    expect(button().getAttribute("aria-pressed")).toBe("false");
    expect(button().getAttribute("aria-keyshortcuts")).toBe("Shift+A");
    act(() => {
      fireEvent.click(button());
    });
    await act(() => wait(50));
    expect(arm()).toBe("on");
    expect(button().getAttribute("aria-pressed")).toBe("true");
    await act(async () => {
      document.body.dispatchEvent(
        trusted("A", { cancelable: true, shiftKey: true })
      );
      await wait(60);
    });
    expect(arm()).toBe("off");
    expect(button().getAttribute("aria-pressed")).toBe("false");
    await run([{ action: "automationArm", args: [true], ref: "Transport" }]);
    await act(() => wait(50));
    expect(button().getAttribute("aria-pressed")).toBe("true");
  });

  it("writes a lane's line while it records with the automation arm on, a control held, and plays it by hand once the recording stops", async () => {
    await open();
    await run([
      { action: "automationArm", args: [true], ref: "Transport" },
      { action: "arm", args: ["Drums", true], ref: "Tracks" },
      { action: "seek", args: ["3.1"], ref: "Transport" },
      { action: "record", ref: "Recording" },
    ]);
    await act(() => wait(200));
    await run([
      {
        action: "touch",
        args: ["Keys, Cutoff", "2 kHz"],
        ref: "Automation",
      },
    ]);
    const read = () =>
      entry("Automation") as unknown as {
        held?: { lane: string; writes?: boolean }[];
        tracks: {
          automation?: { lane: string; points: { at: string }[] }[];
        }[];
      };
    const hand = () =>
      document
        .querySelector('[data-automation-lane="keys/cutoff"]')
        ?.closest("[data-automation-of]")
        ?.getAttribute("data-hand");
    expect(read().held).toMatchObject([{ lane: "Keys, Cutoff", writes: true }]);
    expect(hand()).toBe("writing");
    await act(() => wait(300));
    await run([{ action: "stop", ref: "Recording" }]);
    await act(() => wait(80));
    const cutoff = read()
      .tracks.flatMap((track) => track.automation ?? [])
      .find((lane) => lane.lane === "Keys, Cutoff");
    // Written in bar 3, before the line's first point: 400 Hz on either side of it.
    expect(cutoff?.points.length).toBe(7);
    expect(cutoff?.points[0]?.at.startsWith("3.1")).toBe(true);
    expect(read().held).toMatchObject([{ lane: "Keys, Cutoff" }]);
    expect(read().held?.[0]?.writes).toBeUndefined();
    expect(hand()).toBe("override");
  });

  it("latched, a control let go writes on, read as latched on its row and by the agent, its line back once the recording stops", async () => {
    await open();
    await run([
      { action: "automationArm", args: [true], ref: "Transport" },
      { action: "latch", args: [true], ref: "Automation" },
      { action: "arm", args: ["Drums", true], ref: "Tracks" },
      { action: "seek", args: ["3.1"], ref: "Transport" },
      { action: "record", ref: "Recording" },
    ]);
    await act(() => wait(200));
    await run([
      { action: "touch", args: ["Keys, Cutoff", "2 kHz"], ref: "Automation" },
      { action: "release", args: ["Keys, Cutoff"], ref: "Automation" },
    ]);
    await act(() => wait(100));
    const hand = () =>
      document
        .querySelector('[data-automation-lane="keys/cutoff"]')
        ?.closest("[data-automation-of]")
        ?.getAttribute("data-hand");
    expect(entry("Automation")).toMatchObject({
      held: [{ lane: "Keys, Cutoff", latched: true, writes: true }],
    });
    expect(hand()).toBe("latched");
    await run([{ action: "stop", ref: "Recording" }]);
    await act(() => wait(80));
    expect(entry("Automation")).not.toHaveProperty("held");
    expect(hand()).toBe("line");
  });

  it("counts a recording in: the position counts the beats left and the record button waits, then it plays and records from where it was asked", async () => {
    await open();
    await run([
      { action: "countIn", args: [true], ref: "Transport" },
      { action: "arm", args: ["Drums", true], ref: "Tracks" },
      { action: "seek", args: ["9.1"], ref: "Transport" },
      { action: "record", ref: "Recording" },
    ]);
    await act(() => wait(100));
    const record = screen.getByRole("button", { name: "Record" });
    const position = () =>
      document.querySelector('[data-slot="transport-position"]')?.textContent;
    const read = () =>
      entry("Transport") as unknown as { counting?: string; playing: boolean };
    expect(position()).toBe("-1.1");
    expect(record.hasAttribute("data-counting")).toBe(true);
    expect(record.hasAttribute("data-record-waiting")).toBe(true);
    expect(read()).toMatchObject({ counting: "4 beats left", playing: false });
    expect(recordingRead().phase).toBe("counting");
    // A bar of four at 120 BPM: two seconds.
    await act(() => wait(2100));
    expect(record.hasAttribute("data-counting")).toBe(false);
    expect(read().playing).toBe(true);
    expect(position()?.startsWith("9.1")).toBe(true);
    await act(() => wait(200));
    expect(recordingRead().take?.at.startsWith("9.1")).toBe(true);
    expect(recordingRead().phase).toBe("recording");
    expect(record.hasAttribute("data-record-waiting")).toBe(false);
    await run([{ action: "stop", ref: "Recording" }]);
    expect(recordingRead()).toMatchObject({ passes: 1, recording: false });
    expect(recordingRead().phase).toBeUndefined();
  });

  it("waits for the punch in, its record button blinking and the agent reading it, then takes from the loop's start", async () => {
    await open();
    await run([
      { action: "loop", args: ["9.1", "11.1"], ref: "Transport" },
      { action: "punch", args: ["in", true], ref: "Transport" },
      { action: "arm", args: ["Drums", true], ref: "Tracks" },
      // A beat before the punch in: half a second at 120 BPM.
      { action: "seek", args: ["8.4"], ref: "Transport" },
      { action: "record", ref: "Recording" },
    ]);
    await act(() => wait(150));
    const record = screen.getByRole("button", { name: "Record" });
    expect(recordingRead()).toMatchObject({
      phase: "waiting",
      recording: true,
    });
    expect(record.getAttribute("aria-pressed")).toBe("true");
    expect(record.hasAttribute("data-record-waiting")).toBe(true);
    await act(() => wait(700));
    expect(recordingRead().phase).toBe("recording");
    expect(record.hasAttribute("data-record-waiting")).toBe(false);
    expect(recordingRead().take?.at.startsWith("9.1")).toBe(true);
    await run([{ action: "stop", ref: "Recording" }]);
    expect(recordingRead()).toMatchObject({ passes: 1, recording: false });
  });
});
