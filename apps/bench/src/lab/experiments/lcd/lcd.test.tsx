import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { lcd } from "@/lab/experiments/lcd";
import { PresetScreenBench } from "@/lab/experiments/lcd/lcd.bench";
import type { BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

const bench = (settings: Settings = {}) => {
  const props: BenchProps = {
    confirm: undefined,
    onChange: () => true,
    settings,
  };
  return render(<PresetScreenBench {...props} />);
};

describe("LCD", () => {
  it("is out of an agent's sight", () => {
    bench();
    expect(
      agent.snapshot().filter((entry) => entry.offPage !== true)
    ).toStrictEqual([]);
  });

  it("is announced only when it is live", () => {
    const view = bench();
    expect(view.container.querySelector("[aria-live]")).toBeNull();
    view.unmount();
    bench({ live: true });
    expect(document.querySelector('[aria-live="polite"]')).not.toBeNull();
    expect(screen.getByText("012 Warm Pad")).toBeDefined();
  });

  it("writes the code for its settings", () => {
    expect(lcd.code({})).not.toContain("live");
    expect(lcd.code({ live: true, sm: true })).toContain('live size="sm"');
  });
});
