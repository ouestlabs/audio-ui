import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render, screen } from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { sequence } from "@/lab/experiments/sequence";
import { SequenceBench } from "@/lab/experiments/sequence/sequence.bench";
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
    confirm: settings.confirm ? sequence.confirm : undefined,
    onChange,
    settings,
  };
  const view = render(<SequenceBench {...props} />);
  return {
    ...view,
    again: (next: Settings) =>
      view.rerender(<SequenceBench {...props} settings={next} />),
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

/** The cells shown on, as `row:step`. */
const on = () =>
  [...document.querySelectorAll('[aria-pressed="true"], [aria-checked="true"]')]
    .map((cell) => cell.getAttribute("aria-label"))
    .filter(Boolean);

describe("Sequence, as an agent sees it", () => {
  it("is one Pattern with its steps in bars and row names, not its grid", () => {
    bench();
    const entry = getAgent()
      .snapshot()
      .filter((each) => each.offPage !== true);
    expect(entry.map((each) => each.label)).toStrictEqual(["Pattern", "Steps"]);
    expect(entry[0]).toStrictEqual(
      expect.objectContaining({
        count: 4,
        grid: "1/16",
        lanes: ["Kick", "Snare", "Hat"],
      })
    );
  });

  it("adds hats in one edit, and the grid shows them", async () => {
    const sources: string[] = [];
    bench({}, sources);
    const before = on().length;
    const result = await run([
      {
        action: "add",
        args: [
          [
            { at: "1.1.1", lane: "Hat" },
            { at: "1.2.1", lane: "Hat" },
          ],
        ],
        ref: "Pattern",
      },
    ]);
    expect(result?.ok).toBe(true);
    expect(on().length).toBe(before + 2);
    expect(sources).toStrictEqual(["agent"]);
    expect(screen.getByDisplayValue("6, by agent")).toBeTruthy();
  });

  it("brings the app's refusal back, and the grid stays", async () => {
    bench({ cancel: true });
    const before = on();
    const result = await run([
      { action: "remove", args: [{ at: "1.1", lane: "Kick" }], ref: "Pattern" },
    ]);
    expect(result?.error?.message).toBe(
      "The change was refused: Pattern stays as it was."
    );
    expect(on()).toStrictEqual(before);
  });

  it("edits with the grid gone, and the grid shows it when it comes back", async () => {
    const view = bench({ offscreen: true });
    await run([
      { action: "add", args: [{ at: "1.2.3", lane: "Kick" }], ref: "Pattern" },
    ]);
    view.again({});
    expect(on()).toHaveLength(5);
  });

  it("every act() example names the pattern", () => {
    for (const example of sequence.examples) {
      if ("steps" in example) {
        for (const step of example.steps) {
          expect(step.ref).toBe("Pattern");
        }
      }
    }
  });
});

describe("Sequence, as audio-ui-sequencer on the bench", () => {
  it("the agent adds a step, and the custom grid shows it", async () => {
    bench({ web: true });
    await act(() => wait(20));
    const before = on().length;
    expect(before).toBe(4);
    await run([
      { action: "add", args: [{ at: "1.4.3", lane: "Hat" }], ref: "Pattern" },
    ]);
    await act(() => wait(0));
    expect(on().length).toBe(5);
  });
});

describe("the Sequence's code", () => {
  it("follows the settings", () => {
    expect(sequence.code({})).toContain("useSequence(pattern)");
    expect(sequence.code({ web: true })).toContain("bindSequence(");
    expect(sequence.code({ cancel: true })).toContain("details.cancel();");
  });
});
