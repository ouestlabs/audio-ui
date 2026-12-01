import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { valueDisplay } from "@/lab/experiments/value-display";
import { ValueDisplayBench } from "@/lab/experiments/value-display/value-display.bench";
import type { BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

const bench = (settings: Settings = {}) => {
  const props: BenchProps = {
    confirm: undefined,
    onChange: () => true,
    settings,
  };
  return render(<ValueDisplayBench {...props} />);
};

describe("Value display", () => {
  it("is out of an agent's sight", async () => {
    bench();
    expect(
      agent.snapshot().filter((entry) => entry.offPage !== true)
    ).toStrictEqual([]);
    const found = await agent.query({ text: "Gain" });
    expect(
      "error" in found ? [] : found.filter((entry) => entry.offPage !== true)
    ).toStrictEqual([]);
  });

  it("shows the value in its unit, as a status", () => {
    bench({ hz: true });
    expect(screen.getByRole("status").textContent).toContain("440");
  });

  it("writes the code for its kind", () => {
    expect(valueDisplay.code({})).toContain('kind="db"');
    expect(valueDisplay.code({ hz: true, rtl: true })).toContain('kind="hz"');
  });
});
