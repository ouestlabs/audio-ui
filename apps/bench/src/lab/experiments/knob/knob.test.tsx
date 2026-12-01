import { describe, expect, it } from "bun:test";
import { act, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { knob } from "@/lab/experiments/knob";
import { KnobBench } from "@/lab/experiments/knob/knob.bench";
import type { BenchChange, BenchProps, Settings } from "@/lab/types";

let approve = false;
const agent = createAgent({
  allow: (step) => step.confirm === undefined || step.confirm === "" || approve,
});

/** What a query found on the page: components earlier tests removed come back as `offPage`. */
const onPage = (
  found: Awaited<ReturnType<typeof agent.query>>
): { label?: string; value?: unknown }[] =>
  "error" in found ? [] : found.filter((entry) => entry.offPage !== true);

function bench(settings: Settings = {}, sources: string[] = []) {
  const onChange = (details: BenchChange) => {
    sources.push(details.source ?? "none");
    if (!settings.cancel) {
      return true;
    }
    details.cancel();
    return false;
  };
  const props: BenchProps = {
    confirm: settings.confirm ? "Sets the cutoff" : undefined,
    onChange,
    settings,
  };
  return render(<KnobBench {...props} />);
}

const ACTING = knob.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

/** The examples that show the agent being refused. */
const FAILING = [
  "Out of range",
  "Text instead of a number",
  "Between steps",
  "While disabled",
];

const turn = (value: unknown) => ({
  steps: [{ action: "setValue", args: [value], ref: "Cutoff" }],
});

const cutoff = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Cutoff");

describe("Knob, as an agent sees it", () => {
  it("every component has a name", () => {
    bench();
    const entries = agent.snapshot().filter((entry) => entry.offPage !== true);
    expect(entries.map((entry) => entry.label).toSorted()).toStrictEqual([
      "Cutoff",
      "Last change",
    ]);
  });

  it("gives its value and bounds, and takes setValue only", () => {
    bench();
    const entry = cutoff();
    expect([entry?.value, entry?.min, entry?.max, entry?.step]).toStrictEqual([
      1000, 20, 20_000, 1,
    ]);
    expect(entry?.actions).toStrictEqual(["setValue"]);
  });

  it("sets the cutoff, as the agent, and tells the app", async () => {
    const sources: string[] = [];
    bench({}, sources);
    const result = await agent.act(turn(440));
    expect(result).toStrictEqual(expect.objectContaining({ ok: true }));
    expect(cutoff()?.value).toBe(440);
    expect(sources).toStrictEqual(["agent"]);
    expect(screen.getByLabelText<HTMLInputElement>("Last change").value).toBe(
      "Cutoff 440 Hz"
    );
  });

  it.each([99_999, -5, "open", null])(
    "refuses %p and keeps the value",
    async (value) => {
      bench();
      const result = await agent.act(turn(value));
      expect(result.ok).toBe(false);
      expect(cutoff()?.value).toBe(1000);
    }
  );

  it("moves to the nearest step, and the step says so", async () => {
    bench({ coarse: true });
    const result = await agent.act(turn(440));
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("420");
    expect(cutoff()?.value).toBe(420);
  });

  it("has no action and refuses everything while disabled", async () => {
    bench({ disabled: true });
    expect(cutoff()?.actions).toStrictEqual([]);
    const result = await agent.act(turn(440));
    expect(result.ok).toBe(false);
    expect(cutoff()?.value).toBe(1000);
  });

  it("keeps its value when the app cancels, and the agent hears it", async () => {
    bench({ cancel: true });
    const result = await agent.act(turn(440));
    expect(result.ok).toBe(false);
    expect(cutoff()?.value).toBe(1000);
  });

  it("waits for a person on the marked knob", async () => {
    bench({ confirm: true });
    approve = false;
    const refused = await agent.act(turn(440));
    expect(refused.ok).toBe(false);
    approve = true;
    const allowed = await agent.act(turn(440));
    expect(allowed).toStrictEqual(expect.objectContaining({ ok: true }));
    approve = false;
  });

  it("every act() example names a component of the bench", () => {
    const refs = ACTING.flatMap((example) =>
      example.steps.map((step) => step.ref)
    );
    expect(new Set(refs)).toStrictEqual(new Set(["Cutoff"]));
  });

  it.each(ACTING.map((example) => [example.label, example] as const))(
    "runs the example %s as its settings say",
    async (label, example) => {
      bench(example.settings);
      const result = await agent.act({ steps: example.steps });
      expect(result.ok).toBe(!FAILING.includes(label));
    }
  );

  it("is found by kind and by what the app was told", async () => {
    bench();
    const knobs = onPage(await agent.query({ kind: "knob" }));
    expect(knobs.map((entry) => entry.label)).toStrictEqual(["Cutoff"]);
    const told = onPage(await agent.query({ text: "Last change" }));
    expect(told[0]?.value).toBe("Nothing yet");
    await act(async () => {
      await agent.act(turn(440));
    });
    const after = onPage(await agent.query({ text: "Last change" }));
    expect(after[0]?.value).toBe("Cutoff 440 Hz");
  });
});

describe("the Knob's code", () => {
  it("follows the settings", () => {
    const plain = knob.code({});
    for (const text of [
      "data-agent-confirm",
      "data-agent-secret",
      "details.cancel()",
      'dir="rtl"',
      "disabled",
      "editableValue",
      "marks={MARKS}",
      'scale="log"',
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = knob.code({
      cancel: true,
      coarse: true,
      confirm: true,
      disabled: true,
      editable: true,
      log: true,
      marks: true,
      rtl: true,
      secret: true,
    });
    for (const text of [
      'data-agent-confirm="Sets the cutoff"',
      "data-agent-secret",
      "details.cancel()",
      'dir="rtl"',
      "disabled",
      "editableValue",
      "marks={MARKS}",
      'scale="log"',
      "step={100}",
      'from "@/components/audio-ui/knob"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
