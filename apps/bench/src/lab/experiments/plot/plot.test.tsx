import { describe, expect, it } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { plot } from "@/lab/experiments/plot";
import { PlotBench } from "@/lab/experiments/plot/plot.bench";
import type { BenchChange, BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

function bench(settings: Settings = {}, sources: string[] = []) {
  const props: BenchProps = {
    confirm: undefined,
    onChange: (details: BenchChange) => {
      sources.push(details.source ?? "none");
      return true;
    },
    settings,
  };
  return render(<PlotBench {...props} />);
}

const eq = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.component === "plot");

const told = () => screen.getByLabelText<HTMLInputElement>("Last change").value;

const ACTING = plot.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

describe("Plot, as an agent sees it", () => {
  it("is one component with reset only", () => {
    bench();
    expect([eq()?.label, eq()?.actions]).toStrictEqual([
      "Equalizer",
      ["reset"],
    ]);
  });

  it.each(ACTING.map((example) => [example.label, example] as const))(
    "runs the example %s as its settings say",
    async (label, example) => {
      bench(example.settings);
      const result = await agent.act({ steps: example.steps });
      expect(result.ok).toBe(label === "Reset the plot");
      cleanup();
    }
  );
});

describe("Plot, for a person", () => {
  it("moves the band with the arrow keys", () => {
    const sources: string[] = [];
    bench({}, sources);
    const across = screen.getByRole("slider", { name: "Band 1 X" });
    across.focus();
    fireEvent.keyDown(across, { key: "ArrowRight" });
    expect(sources).toStrictEqual(["keyboard"]);
    expect(told()).toContain("Hz");
  });

  it("takes no move while disabled", () => {
    const sources: string[] = [];
    bench({ disabled: true }, sources);
    for (const slider of screen.queryAllByRole("slider")) {
      fireEvent.keyDown(slider, { key: "ArrowRight" });
    }
    expect(sources).toStrictEqual([]);
  });
});

describe("the Plot's code", () => {
  it("follows the settings", () => {
    const plain = plot.code({});
    expect(plain).not.toContain("disabled");
    const full = plot.code({
      confirm: true,
      disabled: true,
      rtl: true,
      secret: true,
    });
    for (const text of [
      "disabled",
      'data-agent-confirm="Moves the band"',
      "data-agent-secret",
      'dir="rtl"',
      'from "@/components/audio-ui/plot"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
