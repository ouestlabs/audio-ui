import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render, screen } from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { trigger } from "@/lab/experiments/trigger";
import { TriggerBench } from "@/lab/experiments/trigger/trigger.bench";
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
    confirm: settings.confirm ? trigger.confirm : undefined,
    onChange,
    settings,
  };
  return render(<TriggerBench {...props} />);
}

/** The pitches the piano shows held. */
const lit = () =>
  [...document.querySelectorAll('[data-slot="piano-key"][data-selected]')]
    .map((key) => key.getAttribute("aria-label") ?? key.textContent)
    .filter(Boolean);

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

describe("Trigger, as an agent sees it", () => {
  it("is one Keys and one Drums, the triggers, not their views", () => {
    bench();
    const entries = getAgent()
      .snapshot()
      .filter((entry) => entry.offPage !== true);
    expect(
      entries.map((entry) => [entry.label, entry.component])
    ).toStrictEqual([
      ["Keys", "keys"],
      ["Drums", "pads"],
      ["Last note", "input"],
    ]);
  });

  it("holds a chord the views light up, and the app hears each note from the agent", async () => {
    const sources: string[] = [];
    bench({}, sources);
    const result = await run([
      { action: "press", args: ["C4"], ref: "Keys" },
      { action: "press", args: ["E4"], ref: "Keys" },
    ]);
    expect(result?.ok).toBe(true);
    expect(lit()).toStrictEqual(["C4", "E4"]);
    expect(sources).toStrictEqual(["agent", "agent"]);
    expect(screen.getByDisplayValue("E4 at 80 %, by agent")).toBeTruthy();
  });

  it("hits a pad by its name", async () => {
    bench();
    await run([{ action: "press", args: ["Snare", 1], ref: "Drums" }]);
    const snare = screen.getByRole("button", { name: "Snare" });
    expect(snare.hasAttribute("data-selected")).toBe(true);
  });

  it("brings the app's refusal back, and nothing lights up", async () => {
    bench({ cancel: true });
    const result = await run([
      { action: "playNote", args: ["C4"], ref: "Keys" },
    ]);
    expect(result?.error?.message).toBe(
      "The strike was refused: C4 stays silent."
    );
    expect(lit()).toStrictEqual([]);
  });

  it("plays with every view gone", async () => {
    bench({ offscreen: true });
    const result = await run([
      { action: "playNote", args: ["G4", 0.5, 0.01], ref: "Keys" },
    ]);
    expect(result?.ok).toBe(true);
    expect(screen.getByDisplayValue("G4 at 50 %, by agent")).toBeTruthy();
    await act(() => wait(30));
  });

  it("every act() example names a trigger", () => {
    for (const example of trigger.examples) {
      if ("steps" in example) {
        for (const step of example.steps) {
          expect(["Keys", "Drums"]).toContain(step.ref);
        }
      }
    }
  });
});

describe("Trigger, as custom elements on the bench", () => {
  it("the agent holds a note, and the custom piano lights it", async () => {
    bench({ web: true });
    await act(() => wait(20));
    expect(document.querySelector("audio-ui-piano")).not.toBeNull();
    await run([{ action: "press", args: ["D4"], ref: "Keys" }]);
    await act(() => wait(0));
    expect(
      document
        .querySelector('audio-ui-piano-key[pitch="62"] button')
        ?.hasAttribute("data-selected")
    ).toBe(true);
  });
});

describe("the Trigger's code", () => {
  it("follows the settings", () => {
    expect(trigger.code({})).toContain("<Piano {...piano} />");
    expect(trigger.code({ web: true })).toContain(
      'bindTrigger(document.querySelector("audio-ui-piano"), keys);'
    );
    expect(trigger.code({ cancel: true })).toContain("details.cancel();");
  });
});
