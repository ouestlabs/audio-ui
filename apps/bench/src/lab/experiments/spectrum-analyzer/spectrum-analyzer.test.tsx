import { describe, expect, it } from "bun:test";
import { render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { spectrumAnalyzer } from "@/lab/experiments/spectrum-analyzer";
import { OutputSpectrumBench } from "@/lab/experiments/spectrum-analyzer/spectrum-analyzer.bench";
import type { BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

const bench = (settings: Settings = {}) => {
  const props: BenchProps = {
    confirm: undefined,
    onChange: () => true,
    settings,
  };
  return render(<OutputSpectrumBench {...props} />);
};

describe("Spectrum analyzer", () => {
  it("is an unnamed plot to an agent", () => {
    bench();
    const plots = agent
      .snapshot()
      .filter((entry) => entry.offPage !== true && entry.component === "plot");
    expect(plots.map((entry) => [entry.label, entry.actions])).toStrictEqual([
      [undefined, ["reset"]],
    ]);
  });

  it("writes the code for its settings", () => {
    expect(spectrumAnalyzer.code({})).not.toContain("peakHold");
    expect(spectrumAnalyzer.code({ peaks: true })).toContain("peakHold");
  });
});
