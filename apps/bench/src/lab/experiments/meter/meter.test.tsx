import { describe, expect, it } from "bun:test";
import { act, cleanup, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { meter } from "@/lab/experiments/meter";
import { MeterBench } from "@/lab/experiments/meter/meter.bench";
import { wait } from "@/lab/lib/wait";
import type { BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

function bench(settings: Settings = {}) {
  const props: BenchProps = {
    confirm: undefined,
    onChange: () => true,
    settings,
  };
  return render(<MeterBench {...props} />);
}

const entry = () => agent.snapshot().find((item) => item.offPage !== true);

const ACTING = meter.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

const levels = () =>
  screen
    .getAllByRole("meter")
    .map((channel) => channel.getAttribute("aria-valuenow"));

describe("Meter, as an agent sees it", () => {
  it("is one named component with no action and no value", () => {
    bench();
    expect(entry()?.label).toBe("Master");
    expect(entry()?.actions).toStrictEqual([]);
    expect(entry()?.value).toBeUndefined();
  });

  it.each(ACTING.map((example) => [example.label, example] as const))(
    "refuses the example %s",
    async (_label, example) => {
      bench(example.settings);
      const result = await agent.act({ steps: example.steps });
      expect(result.ok).toBe(false);
      cleanup();
    }
  );

  it("is found by kind", async () => {
    bench();
    const found = await agent.query({ kind: "meter" });
    const here =
      "error" in found ? [] : found.filter((item) => item.offPage !== true);
    expect(here.map((item) => item.label)).toStrictEqual(["Master"]);
  });
});

describe("Meter, for a person", () => {
  it("shows a level per channel", () => {
    bench();
    expect(levels()).toStrictEqual(["-9", "-14"]);
  });

  it("follows a source that moves", async () => {
    bench({ live: true });
    const before = levels().join();
    await act(async () => {
      await wait(300);
    });
    expect(levels().join()).not.toBe(before);
  });

  it("warns above its threshold", () => {
    bench({ warn: true });
    expect(screen.getAllByRole("meter")[0].hasAttribute("data-warning")).toBe(
      true
    );
  });
});

describe("the Meter's code", () => {
  it("follows the settings", () => {
    const plain = meter.code({});
    for (const text of [
      'orientation="horizontal"',
      "marks",
      "warnThreshold",
      "source=",
      "peak=",
      "data-agent-secret",
      'dir="rtl"',
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = meter.code({
      horizontal: true,
      live: true,
      marks: true,
      peaks: true,
      rtl: true,
      secret: true,
      warn: true,
    });
    for (const text of [
      'orientation="horizontal"',
      "marks",
      "warnThreshold={-10}",
      "source={levels}",
      "peak={[-6, -10]}",
      "data-agent-secret",
      'dir="rtl"',
      'from "@/components/audio-ui/meter"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
