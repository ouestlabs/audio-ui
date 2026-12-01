import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render, screen } from "@testing-library/react";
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

const notes = () =>
  document.querySelectorAll('[data-slot="piano-roll-note"]').length;

const entry = () =>
  getAgent()
    .snapshot()
    .find((each) => each.offPage !== true && each.label === "Melody");

describe("Melody, as an agent sees it", () => {
  it("is one Melody, its notes by name and in bars, not the roll", () => {
    bench();
    expect(
      getAgent()
        .snapshot()
        .filter((each) => each.offPage !== true)
        .map((each) => each.label)
    ).toStrictEqual(["Melody", "Notes"]);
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

  it("writes with the roll gone, and the roll draws it when it comes back", async () => {
    const view = bench({ offscreen: true });
    await run([
      { action: "add", args: [{ at: "3.1", lane: "C5" }], ref: "Melody" },
    ]);
    view.again({});
    expect(notes()).toBe(3);
    expect(screen.getByDisplayValue("3, by agent")).toBeTruthy();
  });
});

describe("Melody, as audio-ui-piano-roll on the bench", () => {
  it("the agent writes a note, and the custom roll holds it", async () => {
    bench({ web: true });
    await act(() => wait(20));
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
    expect(melody.code({})).toContain("useSequence(melody)");
    expect(melody.code({ web: true })).toContain("bindSequence(");
  });
});
