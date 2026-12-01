import { describe, expect, it } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { xypad } from "@/lab/experiments/xypad";
import { XYPadBench } from "@/lab/experiments/xypad/xypad.bench";
import type { BenchChange, BenchProps, Settings } from "@/lab/types";

let approve = false;
const agent = createAgent({
  allow: (step) => step.confirm === undefined || step.confirm === "" || approve,
});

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
    confirm: settings.confirm ? "Moves the filter" : undefined,
    onChange,
    settings,
  };
  return render(<XYPadBench {...props} />);
}

const pad = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.component === "xypad");

const told = () => screen.getByLabelText<HTMLInputElement>("Last change").value;

const move = (...args: unknown[]) =>
  agent.act({ steps: [{ action: "setValue", args, ref: "Filter" }] });

const ACTING = xypad.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

/** The examples that report ok. */
const OK = ["Move the point", "Out of range", "An object"];

describe("XYPad, as an agent sees it", () => {
  it("is one component with setValue", () => {
    bench();
    expect([pad()?.actions, pad()?.value]).toStrictEqual([
      ["setValue"],
      { x: 1000, y: 0 },
    ]);
  });

  it("takes two numbers, as the agent, and tells the app", async () => {
    const sources: string[] = [];
    bench({}, sources);
    const result = await move(2000, 6);
    expect(result.ok).toBe(true);
    expect(sources).toStrictEqual(["agent"]);
    expect(pad()?.value).toStrictEqual({ x: 2000, y: 6 });
    expect(told()).toBe("2000 Hz, 6 dB");
  });

  it("brings a number out of range inside", async () => {
    bench();
    const result = await move(50_000, 6);
    expect(result.ok).toBe(true);
    expect(pad()?.value).toStrictEqual({ x: 10_000, y: 6 });
  });

  it("loses the point on an object, and reports ok", async () => {
    bench();
    const result = await move({ x: 2000, y: 6 });
    expect(result.ok).toBe(true);
    const value = pad()?.value as { x: number; y: number } | undefined;
    expect([Number.isNaN(value?.x), Number.isNaN(value?.y)]).toStrictEqual([
      true,
      true,
    ]);
  });

  it("has no action while disabled", async () => {
    bench({ disabled: true });
    expect(pad()?.actions).toStrictEqual([]);
    expect((await move(2000, 6)).ok).toBe(false);
  });

  it("keeps the point when the app cancels", async () => {
    bench({ cancel: true });
    expect((await move(2000, 6)).ok).toBe(false);
    expect(pad()?.value).toStrictEqual({ x: 1000, y: 0 });
  });

  it("waits for a person on the marked pad", async () => {
    bench({ confirm: true });
    approve = false;
    expect((await move(2000, 6)).ok).toBe(false);
    approve = true;
    expect((await move(2000, 6)).ok).toBe(true);
    approve = false;
  });

  it.each(ACTING.map((example) => [example.label, example] as const))(
    "runs the example %s as its settings say",
    async (label, example) => {
      bench(example.settings);
      const result = await agent.act({ steps: example.steps });
      expect(result.ok).toBe(OK.includes(label));
      cleanup();
    }
  );
});

describe("the XYPad's code", () => {
  it("follows the settings", () => {
    const plain = xypad.code({});
    for (const text of [
      "disabled",
      "stepX",
      "details.cancel()",
      "data-agent-confirm",
      'dir="rtl"',
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = xypad.code({
      cancel: true,
      coarse: true,
      confirm: true,
      disabled: true,
      rtl: true,
      secret: true,
    });
    for (const text of [
      "disabled",
      "stepX={500}",
      "stepY={6}",
      "details.cancel()",
      'data-agent-confirm="Moves the filter"',
      "data-agent-secret",
      'dir="rtl"',
      'from "@/components/audio-ui/xypad"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
