import { describe, expect, it } from "bun:test";
import { act, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { fader } from "@/lab/experiments/fader";
import { FaderBench } from "@/lab/experiments/fader/fader.bench";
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
    confirm: settings.confirm ? "Sets the volume" : undefined,
    onChange,
    settings,
  };
  return render(<FaderBench {...props} />);
}

const ACTING = fader.examples.flatMap((example) =>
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
  steps: [{ action: "setValue", args: [value], ref: "Volume" }],
});

const volume = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Volume");

describe("Fader, as an agent sees it", () => {
  it("every component has a name", () => {
    bench();
    const entries = agent.snapshot().filter((entry) => entry.offPage !== true);
    expect(entries.map((entry) => entry.label).toSorted()).toStrictEqual([
      "Last change",
      "Volume",
    ]);
  });

  it("gives its value and bounds, and takes setValue only", () => {
    bench();
    const entry = volume();
    expect([entry?.value, entry?.min, entry?.max, entry?.step]).toStrictEqual([
      0, -60, 6, 1,
    ]);
    expect(entry?.actions).toStrictEqual(["setValue"]);
  });

  it("sets the volume, as the agent, and tells the app", async () => {
    const sources: string[] = [];
    bench({}, sources);
    const result = await agent.act(turn(-12));
    expect(result).toStrictEqual(expect.objectContaining({ ok: true }));
    expect(volume()?.value).toBe(-12);
    expect(sources).toStrictEqual(["agent"]);
    expect(screen.getByLabelText<HTMLInputElement>("Last change").value).toBe(
      "Volume -12 dB"
    );
  });

  it.each([20, -100, "loud", null])(
    "refuses %p and keeps the value",
    async (value) => {
      bench();
      const result = await agent.act(turn(value));
      expect(result.ok).toBe(false);
      expect(volume()?.value).toBe(0);
    }
  );

  it("moves to the nearest step, and the step says so", async () => {
    bench({ coarse: true });
    const result = await agent.act(turn(-13));
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("-12");
    expect(volume()?.value).toBe(-12);
  });

  it("has no action and refuses everything while disabled", async () => {
    bench({ disabled: true });
    expect(volume()?.actions).toStrictEqual([]);
    const result = await agent.act(turn(-12));
    expect(result.ok).toBe(false);
    expect(volume()?.value).toBe(0);
  });

  it("keeps its value when the app cancels, and the agent hears it", async () => {
    bench({ cancel: true });
    const result = await agent.act(turn(-12));
    expect(result.ok).toBe(false);
    expect(volume()?.value).toBe(0);
  });

  it("waits for a person on the marked fader", async () => {
    bench({ confirm: true });
    approve = false;
    const refused = await agent.act(turn(-12));
    expect(refused.ok).toBe(false);
    approve = true;
    const allowed = await agent.act(turn(-12));
    expect(allowed).toStrictEqual(expect.objectContaining({ ok: true }));
    approve = false;
  });

  it("every act() example names a component of the bench", () => {
    const refs = ACTING.flatMap((example) =>
      example.steps.map((step) => step.ref)
    );
    expect(new Set(refs)).toStrictEqual(new Set(["Volume"]));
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
    const faders = onPage(await agent.query({ kind: "fader" }));
    expect(faders.map((entry) => entry.label)).toStrictEqual(["Volume"]);
    const told = onPage(await agent.query({ text: "Last change" }));
    expect(told[0]?.value).toBe("Nothing yet");
    await act(async () => {
      await agent.act(turn(-12));
    });
    const after = onPage(await agent.query({ text: "Last change" }));
    expect(after[0]?.value).toBe("Volume -12 dB");
  });
});

describe("the Fader's code", () => {
  it("follows the settings", () => {
    const plain = fader.code({});
    for (const text of [
      "data-agent-confirm",
      "data-agent-secret",
      "details.cancel()",
      'dir="rtl"',
      "disabled",
      "editableValue",
      "marks={MARKS}",
      'orientation="horizontal"',
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = fader.code({
      cancel: true,
      coarse: true,
      confirm: true,
      disabled: true,
      editable: true,
      horizontal: true,
      marks: true,
      rtl: true,
      secret: true,
    });
    for (const text of [
      'data-agent-confirm="Sets the volume"',
      "data-agent-secret",
      "details.cancel()",
      'dir="rtl"',
      "disabled",
      "editableValue",
      "marks={MARKS}",
      'orientation="horizontal"',
      "step={6}",
      'from "@/components/audio-ui/fader"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
