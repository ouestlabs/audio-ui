import { describe, expect, it } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { pianoRoll } from "@/lab/experiments/piano-roll";
import { PianoRollBench } from "@/lab/experiments/piano-roll/piano-roll.bench";
import type { BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

function bench(settings: Settings = {}) {
  const props: BenchProps = {
    confirm: undefined,
    onChange: () => true,
    settings,
  };
  return render(<PianoRollBench {...props} />);
}

const roll = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.component === "pianoRoll");

const ACTING = pianoRoll.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

describe("PianoRoll, as an agent sees it", () => {
  it("is named after its keys, with its notes as value and no action", () => {
    bench();
    expect([roll()?.label, roll()?.actions]).toStrictEqual(["Keys", []]);
    expect(roll()?.value).toHaveLength(2);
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

describe("PianoRoll, for a person", () => {
  it("shows its notes", () => {
    bench();
    expect(screen.getByLabelText<HTMLInputElement>("Note count").value).toBe(
      "2"
    );
  });
});

describe("the PianoRoll's code", () => {
  it("follows the settings", () => {
    const plain = pianoRoll.code({});
    for (const text of ["disabled", "data-agent-confirm", 'dir="rtl"']) {
      expect(plain).not.toContain(text);
    }
    const full = pianoRoll.code({
      confirm: true,
      disabled: true,
      rtl: true,
      secret: true,
    });
    for (const text of [
      "disabled",
      'data-agent-confirm="Edits the notes"',
      "data-agent-secret",
      'dir="rtl"',
      'from "@/components/audio-ui/piano-roll"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
