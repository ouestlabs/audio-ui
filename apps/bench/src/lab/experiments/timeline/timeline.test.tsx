import { describe, expect, it } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { timeline } from "@/lab/experiments/timeline";
import { TimelineBench } from "@/lab/experiments/timeline/timeline.bench";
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
  return render(<TimelineBench {...props} />);
}

const told = () =>
  screen.getByLabelText<HTMLInputElement>("Last position").value;

const ACTING = timeline.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

describe("Timeline, as an agent sees it", () => {
  it("has no action", () => {
    bench();
    const entry = agent
      .snapshot()
      .find((item) => item.offPage !== true && item.component === "timeline");
    expect(entry?.actions).toStrictEqual([]);
  });

  it.each(ACTING.map((example) => [example.label, example] as const))(
    "refuses the example %s",
    async (_label, example) => {
      bench(example.settings);
      expect((await agent.act({ steps: example.steps })).ok).toBe(false);
      cleanup();
    }
  );
});

describe("Timeline, for a person", () => {
  it("moves with the arrow keys on its slider", () => {
    const sources: string[] = [];
    bench({}, sources);
    const position = screen.getByRole("slider", { name: "Position" });
    position.focus();
    fireEvent.keyDown(position, { key: "ArrowRight" });
    expect(sources).toStrictEqual(["keyboard"]);
    expect(told()).toBe("Step 5");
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

describe("the Timeline's code", () => {
  it("follows the settings", () => {
    const plain = timeline.code({});
    for (const text of ["disabled", "data-agent-confirm", 'dir="rtl"']) {
      expect(plain).not.toContain(text);
    }
    const full = timeline.code({
      confirm: true,
      disabled: true,
      rtl: true,
      secret: true,
    });
    for (const text of [
      "disabled",
      'data-agent-confirm="Moves the position"',
      "data-agent-secret",
      'dir="rtl"',
      'from "@/components/audio-ui/timeline"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
