import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { needleMeter } from "@/lab/experiments/needle-meter";
import { OutputMeterBench } from "@/lab/experiments/needle-meter/needle-meter.bench";
import type { BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

const bench = (settings: Settings = {}) => {
  const props: BenchProps = {
    confirm: undefined,
    onChange: () => true,
    settings,
  };
  return render(<OutputMeterBench {...props} />);
};

describe("Needle meter", () => {
  it("is out of an agent's sight", () => {
    bench();
    expect(
      agent.snapshot().filter((entry) => entry.offPage !== true)
    ).toStrictEqual([]);
  });

  it("is an image and a status for a screen reader", () => {
    bench();
    expect(screen.getAllByRole("img").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
  });

  it("writes the code", () => {
    expect(needleMeter.code({ rtl: true })).toContain("reference={-18}");
  });
});
