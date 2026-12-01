import { describe, expect, it } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { parameterField } from "@/lab/experiments/parameter-field";
import { ParameterFieldBench } from "@/lab/experiments/parameter-field/parameter-field.bench";
import type { BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

function bench(settings: Settings = {}) {
  const props: BenchProps = {
    confirm: undefined,
    onChange: () => true,
    settings,
  };
  return render(<ParameterFieldBench {...props} />);
}

const gain = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Gain");

const run = (action: string, ...args: unknown[]) =>
  agent.act({ steps: [{ action, args, ref: "Gain" }] });

const ACTING = parameterField.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

const OK = ["Set the gain", "Step up"];

describe("Parameter field, as an agent sees it", () => {
  it("is a number input with its bounds and step", () => {
    bench();
    const entry = gain();
    expect([
      entry?.component,
      entry?.actions,
      entry?.min,
      entry?.max,
      entry?.step,
    ]).toStrictEqual([
      "number-input",
      ["setValue", "increment", "decrement"],
      -36,
      24,
      0.1,
    ]);
  });

  it("sets the gain and tells the app", async () => {
    bench();
    expect((await run("setValue", 3)).ok).toBe(true);
    expect(gain()?.value).toBe(3);
    expect(screen.getByLabelText<HTMLInputElement>("Last change").value).toBe(
      "Gain 3 dB"
    );
  });

  it("moves to the nearest step and says so", async () => {
    bench();
    const result = await run("setValue", 3.17);
    expect(result.ok).toBe(false);
    expect(gain()?.value).toBe(3.2);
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

describe("the Parameter field's code", () => {
  it("follows the settings", () => {
    const plain = parameterField.code({});
    for (const text of [
      "disabled",
      "steppers",
      'size="sm"',
      "data-agent-confirm",
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = parameterField.code({
      confirm: true,
      disabled: true,
      rtl: true,
      secret: true,
      sm: true,
      steppers: true,
    });
    for (const text of [
      "disabled",
      "steppers",
      'size="sm"',
      'data-agent-confirm="Sets the gain"',
      "data-agent-secret",
      'dir="rtl"',
      'from "@/components/audio-ui/parameter-field"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
