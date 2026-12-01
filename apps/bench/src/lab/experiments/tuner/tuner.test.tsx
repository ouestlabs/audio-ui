import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { tuner } from "@/lab/experiments/tuner";
import { GuitarTunerBench } from "@/lab/experiments/tuner/tuner.bench";
import type { BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

const bench = (settings: Settings = {}) => {
  const props: BenchProps = {
    confirm: undefined,
    onChange: () => true,
    settings,
  };
  return render(<GuitarTunerBench {...props} />);
};

describe("Tuner", () => {
  it("is out of an agent's sight", () => {
    bench();
    expect(
      agent.snapshot().filter((entry) => entry.offPage !== true)
    ).toStrictEqual([]);
  });

  it("is a meter for a screen reader", () => {
    bench({ flat: true });
    expect(screen.getAllByRole("meter").length).toBeGreaterThan(0);
  });

  it("writes the code", () => {
    expect(tuner.code({})).toContain("TunerDisplay");
  });
});
