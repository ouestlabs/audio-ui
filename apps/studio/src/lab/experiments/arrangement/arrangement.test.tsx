import { afterEach, describe, expect, it } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { arrangement } from "@/lab/experiments/arrangement";
import { ArrangementBench } from "@/lab/experiments/arrangement/arrangement.bench";
import type { BenchChange, Settings } from "@/lab/types";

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

describe("Arrangement, as an agent sees it", () => {
  it("is the arrangement, the transport, the markers and each track's switches, not the view", () => {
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
      "Layout",
      "Mute Drums",
      "Solo Drums",
      "Mute Bass",
      "Solo Bass",
      "Mute Keys",
      "Solo Keys",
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
        args: ["chords", { at: "4.1", lane: "Bass" }],
        ref: "Arrangement",
      },
    ]);
    expect(result?.ok).toBe(true);
    expect(lanes()).toStrictEqual({
      bass: ["Groove", "Chords", "Groove"],
      drums: ["Beat"],
      keys: [],
    });
    expect(sources).toStrictEqual(["agent"]);
  });

  it("splits a clip, and loops, mutes and plays in one turn", async () => {
    bench();
    const result = await run([
      { action: "split", args: ["groove", "5.1"], ref: "Arrangement" },
      { action: "loop", args: ["3.1", "5.1"], ref: "Transport" },
      { action: "set", args: [true], ref: "Mute Drums" },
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
      { action: "set", args: [true], ref: "Solo Keys" },
    ]);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Revert the agent" }));
    });
    expect(lanes().drums).toStrictEqual(["Beat"]);
    expect(entry("Solo Keys")?.value).toBe(false);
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
      "Layout",
      "Mute Drums",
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

describe("Arrangement, a fade's curve", () => {
  it("is set by the agent as the clip's fade shape, and the curve handle follows", async () => {
    bench();
    const result = await run([
      {
        action: "set",
        args: ["groove", { fadeInShape: "fast" }],
        ref: "Arrangement",
      },
    ]);
    expect(result?.ok).toBe(true);
    const handle = document.querySelector('input[aria-label$="curve"]');
    expect(handle?.getAttribute("aria-valuetext")).toBe("Fast");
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
    const handle = document.querySelector('input[aria-label$="curve"]');
    expect(handle?.getAttribute("aria-valuetext")).toBe("Linear");
  });

  it("changes with the arrows on its handle, as the keyboard", () => {
    bench();
    const handle = document.querySelector<HTMLElement>(
      'input[aria-label$="curve"]'
    );
    handle?.focus();
    act(() => {
      fireEvent.keyDown(handle as HTMLElement, { key: "ArrowUp" });
    });
    expect(
      document
        .querySelector('input[aria-label$="curve"]')
        ?.getAttribute("aria-valuetext")
    ).toBe("Fast");
  });
});

const LETTERS = /[A-Za-z]/;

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

  it("puts a marker at the playhead from its button, and jumps with the arrows", () => {
    bench();
    act(() => {
      fireEvent.click(
        screen.getByRole("button", { name: "Add a marker at the playhead" })
      );
    });
    expect(names()).toContain("Marker 4");
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Next marker" }));
    });
    expect(
      document
        .querySelector('output[aria-label="Position"]')
        ?.textContent?.startsWith("3.1")
    ).toBe(true);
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
    await run([{ action: "resize", args: ["bass", px], ref: "Layout" }]);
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
      { action: "resize", args: ["lead", 80], ref: "Layout" },
    ]);
    expect(result?.ok).toBe(false);
    expect(result?.error?.message).toContain("drums, bass, keys");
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
const CURVE = 'input[aria-label$="curve"]';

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

  it("draws the three markers and a handle on the fade that has a length", async () => {
    await show();
    expect(marks()).toStrictEqual(["Intro", "Verse", "Chorus"]);
    expect(document.querySelectorAll(CURVE)).toHaveLength(1);
    expect(document.querySelector(CURVE)?.getAttribute("aria-valuetext")).toBe(
      "Linear"
    );
  });

  it("steps a fade's shape with the arrows on its handle, and the sequence keeps it", async () => {
    await show();
    const handle = document.querySelector<HTMLElement>(CURVE);
    handle?.focus();
    act(() => {
      handle?.dispatchEvent(trusted("ArrowUp"));
    });
    await act(() => wait(50));
    expect(document.querySelector(CURVE)?.getAttribute("aria-valuetext")).toBe(
      "Fast"
    );
    act(() => {
      document.querySelector(CURVE)?.dispatchEvent(trusted("End"));
    });
    await act(() => wait(50));
    expect(document.querySelector(CURVE)?.getAttribute("aria-valuetext")).toBe(
      "Fast"
    );
    act(() => {
      document.querySelector(CURVE)?.dispatchEvent(trusted("Home"));
    });
    await act(() => wait(50));
    expect(document.querySelector(CURVE)?.getAttribute("aria-valuetext")).toBe(
      "Slow"
    );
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
    await run([{ action: "resize", args: ["bass", 80], ref: "Layout" }]);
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
