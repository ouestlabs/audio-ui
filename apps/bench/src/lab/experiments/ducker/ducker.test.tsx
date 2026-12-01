import { describe, expect, it } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { ducker } from "@/lab/experiments/ducker";
import { DuckerBench } from "@/lab/experiments/ducker/ducker.bench";
import type { BenchProps, Settings } from "@/lab/types";

let approve = false;
const agent = createAgent({
  allow: (step) => step.confirm === undefined || step.confirm === "" || approve,
});

function bench(settings: Settings = {}) {
  const props: BenchProps = {
    confirm: settings.confirm ? "Changes the ducker" : undefined,
    onChange: () => true,
    settings,
  };
  return render(<DuckerBench {...props} />);
}

const entries = () =>
  agent.snapshot().filter((entry) => entry.offPage !== true);

const knob = (label: string) =>
  entries().find(
    (entry) => entry.component === "knob" && entry.label === label
  );

const told = () => screen.getByLabelText<HTMLInputElement>("Last change").value;

const ACTING = ducker.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

const FAILING = ["Out of range", "Between steps", "Set while off", "Press On"];

describe("Ducker, as an agent sees it", () => {
  it("lists its knobs with their bounds", () => {
    bench();
    const knobs = entries()
      .filter((entry) => entry.component === "knob")
      .map((entry) => [entry.label, entry.min, entry.max, entry.step]);
    expect(knobs).toStrictEqual([
      ["Threshold", -60, 0, 0.5],
      ["Ratio", 1, 20, 0.1],
      ["Knee", 0, 24, 0.5],
      ["Range", 0, 90, 1],
      ["Attack", 0.1, 200, 0.1],
      ["Release", 1, 2000, 1],
    ]);
  });

  it("sets a knob as the agent, and tells the app", async () => {
    bench();
    const result = await agent.act({
      steps: [{ action: "setValue", args: [-12], ref: "Threshold" }],
    });
    expect(result.ok).toBe(true);
    expect(knob("Threshold")?.value).toBe(-12);
    expect(told()).toBe("Threshold -12 dB");
  });

  it("turns off by the toggle's own action, by name", async () => {
    bench();
    const result = await agent.act({
      steps: [{ action: "setPressed", args: [false], ref: "On" }],
    });
    expect(result.ok).toBe(true);
    expect(told()).toBe("On off");
    expect(knob("Threshold")?.actions).toStrictEqual([]);
  });

  it("refuses a press on On, which names two components", async () => {
    bench();
    const result = await agent.act({
      steps: [{ action: "press", args: [], ref: "On" }],
    });
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("names 2 components");
  });

  it("turns off by its ref", async () => {
    bench();
    const toggle = entries().find((entry) => entry.component === "toggle");
    const result = await agent.act({
      steps: [{ action: "setPressed", args: [false], ref: toggle?.ref ?? "" }],
    });
    expect(result.ok).toBe(true);
    expect(told()).toBe("On off");
    expect(knob("Threshold")?.actions).toStrictEqual([]);
  });

  it("has its knobs wait while it is off", async () => {
    bench({ off: true });
    expect(knob("Threshold")?.actions).toStrictEqual([]);
    const result = await agent.act({
      steps: [{ action: "setValue", args: [-12], ref: "Threshold" }],
    });
    expect(result.ok).toBe(false);
  });

  it.each(ACTING.map((example) => [example.label, example] as const))(
    "runs the example %s as its settings say",
    async (label, example) => {
      bench(example.settings);
      const result = await agent.act({ steps: example.steps });
      expect(result.ok).toBe(!FAILING.includes(label));
      cleanup();
    }
  );

  it("asks a person for every knob inside a marked panel", async () => {
    bench({ confirm: true });
    approve = false;
    const turn = {
      steps: [{ action: "setValue", args: [-12], ref: "Threshold" }],
    };
    expect((await agent.act(turn)).ok).toBe(false);
    approve = true;
    expect((await agent.act(turn)).ok).toBe(true);
    approve = false;
  });
});

describe("the Ducker's code", () => {
  it("follows the settings", () => {
    const plain = ducker.code({});
    for (const text of [
      "data-agent-confirm",
      "data-agent-secret",
      'dir="rtl"',
      "enabled: false",
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = ducker.code({
      confirm: true,
      off: true,
      rtl: true,
      secret: true,
    });
    for (const text of [
      'data-agent-confirm="Changes the ducker"',
      "data-agent-secret",
      'dir="rtl"',
      "enabled: false",
      'from "@/components/audio-ui/devices/ducker/panel"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
