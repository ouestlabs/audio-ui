import { afterEach, describe, expect, it } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { melody } from "@/lab/experiments/melody";
import { MelodyBench } from "@/lab/experiments/melody/melody.bench";
import type { BenchChange, Settings } from "@/lab/types";

setAllow((step) => step.confirm === undefined);

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
    confirm: settings.confirm ? melody.confirm : undefined,
    onChange,
    settings,
  };
  const view = render(<MelodyBench {...props} />);
  return {
    ...view,
    again: (next: Settings) =>
      view.rerender(<MelodyBench {...props} settings={next} />),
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

/** A key pressed as a person presses it. */
const trusted = (key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, key, ...init });
  Object.defineProperty(event, "isTrusted", { value: true });
  return event;
};

const notes = () =>
  document.querySelectorAll('[data-slot="piano-roll-note"]').length;

const entry = (label = "Melody") =>
  getAgent()
    .snapshot()
    .find((each) => each.offPage !== true && each.label === label);

describe("Melody, as an agent sees it", () => {
  it("is the Melody, its notes by name and in bars, and what edits them in the roll, then undo and redo, not the roll", () => {
    bench();
    expect(
      getAgent()
        .snapshot()
        .filter((each) => each.offPage !== true)
        .map((each) => each.label)
    ).toStrictEqual([
      "Melody",
      "Melody view",
      "Melody tools",
      "Melody grid",
      "Melody commands",
      "Undo",
      "Redo",
      "Revert the agent",
    ]);
    expect(entry()?.items as unknown).toStrictEqual([
      { id: "a", lane: "E4", length: "1/2", start: "1.1.1", velocity: 0.8 },
      { id: "b", lane: "G4", length: "1/4", start: "2.1.1", velocity: 0.6 },
    ]);
  });

  it("writes an arpeggio in one edit, and the roll draws it", async () => {
    const sources: string[] = [];
    bench({}, sources);
    expect(notes()).toBe(2);
    const result = await run([
      {
        action: "add",
        args: [
          [
            { at: "2.1", lane: "C4", length: "1/8" },
            { at: "2.2", lane: "G4", length: "1/8" },
          ],
        ],
        ref: "Melody",
      },
    ]);
    expect(result?.ok).toBe(true);
    expect(notes()).toBe(4);
    expect(sources).toStrictEqual(["agent"]);
  });

  it("selects notes the roll shows selected", async () => {
    bench();
    await run([{ action: "select", args: [["b"]], ref: "Melody" }]);
    expect(entry()?.selection).toStrictEqual(["b"]);
    expect(
      document.querySelectorAll('[data-slot="piano-roll-note"][data-selected]')
        .length
    ).toBe(1);
  });

  it("brings the app's refusal back, and the roll keeps its notes", async () => {
    bench({ cancel: true });
    const result = await run([
      { action: "remove", args: ["a"], ref: "Melody" },
    ]);
    expect(result?.error?.message).toBe(
      "The change was refused: Melody stays as it was."
    );
    expect(notes()).toBe(2);
  });

  it("runs each of its examples as written, the note it has no row for refused", async () => {
    // One after another, each on a bench of its own.
    const ran = await melody.examples.reduce(
      async (done, example) => {
        const before = await done;
        if (!("steps" in example)) {
          return before;
        }
        bench(example.settings);
        const result = await run(example.steps);
        cleanup();
        return { ...before, [example.label]: result?.ok };
      },
      Promise.resolve({} as Record<string, boolean | undefined>)
    );
    expect(ran).toStrictEqual({
      "A note it has no row for": false,
      "Light a scale": true,
      "Move a note": true,
      "Reverse the phrase": true,
      "Select the phrase": true,
      "Show bar 2": true,
      "Write an arpeggio": true,
    });
  });

  it("writes and runs its commands with the roll gone, and the roll draws it when it comes back", async () => {
    const view = bench({ offscreen: true });
    await run([
      { action: "add", args: [{ at: "3.1", lane: "C5" }], ref: "Melody" },
      { action: "deactivate", ref: "Melody commands" },
    ]);
    view.again({});
    expect(notes()).toBe(3);
    expect(
      document.querySelectorAll('[data-slot="piano-roll-note"][data-muted]')
        .length
    ).toBe(3);
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Melody in %s, the whole piano roll", (_, settings) => {
  const open = async () => {
    bench(settings);
    await act(() => wait(400));
  };
  const roll = () =>
    document.querySelector<HTMLElement>(
      '[data-slot="piano-roll"]'
    ) as HTMLElement;
  const grid = () =>
    document.querySelector<HTMLElement>(
      '[data-slot="piano-roll-grid"]'
    ) as HTMLElement;
  const muted = () =>
    document.querySelectorAll('[data-slot="piano-roll-note"][data-muted]')
      .length;
  const press = async (name: string) => {
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name }));
      await wait(80);
    });
  };
  const hit = async (target: Element, key: string, init = {}) => {
    await act(async () => {
      target.dispatchEvent(trusted(key, { cancelable: true, ...init }));
      await wait(80);
    });
  };

  it("draws or selects from the bar in its head, B and an agent, each read, and shows the lanes its tools ask for", async () => {
    await open();
    expect(entry("Melody tools")).toMatchObject({
      lanes: ["velocity"],
      mode: "select",
      preview: true,
    });
    // Draw from its button, then B on the notes selects again.
    await press("Draw mode");
    expect(roll().getAttribute("data-mode")).toBe("draw");
    expect(entry("Melody tools")).toMatchObject({ mode: "draw" });
    act(() => grid().focus());
    await hit(grid(), "b");
    expect(roll().getAttribute("data-mode")).toBe("select");
    // An agent's, the button saying so.
    await run([{ action: "mode", args: ["draw"], ref: "Melody tools" }]);
    await act(() => wait(80));
    expect(
      screen
        .getByRole("button", { name: "Draw mode" })
        .getAttribute("aria-pressed")
    ).toBe("true");
    // The velocities under the notes, then none.
    expect(
      document.querySelector('[data-slot="piano-roll-lanes"]')
    ).not.toBeNull();
    await run([
      { action: "lane", args: ["velocity", false], ref: "Melody tools" },
    ]);
    await act(() => wait(80));
    expect(document.querySelector('[data-slot="piano-roll-lanes"]')).toBeNull();
  });

  it("plays a key of the roll through its instrument while its tools preview, read as sounding, and nothing once Preview is off", async () => {
    await open();
    const c4 = document.querySelector<HTMLElement>(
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
    const sounding = () => entry("Melody tools")?.sounding;
    await play("keydown");
    expect(sounding()).toEqual(["C4"]);
    await play("keyup");
    expect(sounding()).toBeUndefined();
    await press("Preview notes");
    expect(entry("Melody tools")).toMatchObject({ preview: false });
    await play("keydown");
    expect(sounding()).toBeUndefined();
    await play("keyup");
  });

  it("runs the notes' commands from their keys and from an agent, one step of undo each", async () => {
    await open();
    act(() => grid().focus());
    // 0 on the notes selected: every note off.
    await hit(grid(), "a", { metaKey: true });
    await hit(grid(), "0");
    expect(muted()).toBe(2);
    await press("Undo");
    expect(muted()).toBe(0);
    // An agent's, on the notes selected.
    await run([{ action: "deactivate", ref: "Melody commands" }]);
    await act(() => wait(80));
    expect(muted()).toBe(2);
    await press("Undo");
    expect(muted()).toBe(0);
  });
});

describe("Melody, as audio-ui-piano-roll on the bench", () => {
  it("the agent writes a note, and the custom roll holds it", async () => {
    bench({ web: true });
    await act(() => wait(400));
    const roll = document.querySelector("audio-ui-piano-roll") as
      | (HTMLElement & { value?: unknown[] })
      | null;
    expect(roll?.value).toHaveLength(2);
    await run([
      { action: "add", args: [{ at: "3.1", lane: "D4" }], ref: "Melody" },
    ]);
    expect(roll?.value).toHaveLength(3);
  });
});

describe("the Melody's code", () => {
  it("follows the settings", () => {
    expect(melody.code({})).toContain("createNoteEditor(");
    expect(melody.code({})).toContain("<NoteRoll editor={editor} />");
    expect(melody.code({ web: true })).toContain("noteRoll(editor)");
    expect(melody.code({ offscreen: true })).toContain("return null;");
  });
});
