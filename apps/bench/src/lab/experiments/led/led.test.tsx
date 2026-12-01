import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { led } from "@/lab/experiments/led";
import { RecordLightBench } from "@/lab/experiments/led/led.bench";
import type { BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

const bench = (settings: Settings = {}) => {
  const props: BenchProps = {
    confirm: undefined,
    onChange: () => true,
    settings,
  };
  return render(<RecordLightBench {...props} />);
};

describe("LED", () => {
  it("is out of an agent's sight", () => {
    bench();
    expect(
      agent.snapshot().filter((entry) => entry.offPage !== true)
    ).toStrictEqual([]);
  });

  it("is an image named by its label", () => {
    bench();
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain(
      "Recording"
    );
  });

  it("writes the code for its settings", () => {
    expect(led.code({})).toContain("on={true}");
    expect(led.code({ blink: true, off: true })).toContain("blink");
    expect(led.code({ off: true })).toContain("on={false}");
  });
});
