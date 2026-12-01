import { describe, expect, it } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { waveform } from "@/lab/experiments/waveform";
import { WaveformBench } from "@/lab/experiments/waveform/waveform.bench";
import type { BenchChange, BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

function bench(settings: Settings = {}, sources: string[] = []) {
  const props: BenchProps = {
    confirm: undefined,
    onChange: (details: BenchChange) => {
      sources.push(details.source ?? "none");
      if (!settings.cancel) {
        return true;
      }
      details.cancel();
      return false;
    },
    settings,
  };
  return render(<WaveformBench {...props} />);
}

const track = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.component === "waveform");

const told = () => screen.getByLabelText<HTMLInputElement>("Position").value;

const ACTING = waveform.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

describe("Waveform, as an agent sees it", () => {
  it("has its position as value and no action", () => {
    bench();
    expect([track()?.value, track()?.actions]).toStrictEqual([4, []]);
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

describe("Waveform, for a person", () => {
  it("seeks with the arrow keys", () => {
    const sources: string[] = [];
    bench({}, sources);
    const position = screen.getByRole("slider", { name: "Track" });
    position.focus();
    fireEvent.keyDown(position, { key: "ArrowRight" });
    expect(sources).toStrictEqual(["keyboard"]);
    expect(told()).toBe("4.3 s");
  });

  it("takes no seek while disabled", () => {
    const sources: string[] = [];
    bench({ disabled: true }, sources);
    for (const slider of screen.queryAllByRole("slider")) {
      fireEvent.keyDown(slider, { key: "ArrowRight" });
    }
    expect(sources).toStrictEqual([]);
  });
});

describe("the Waveform's code", () => {
  it("follows the settings", () => {
    const plain = waveform.code({});
    for (const text of [
      "disabled",
      "playhead",
      "details.cancel()",
      "data-agent-confirm",
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = waveform.code({
      cancel: true,
      confirm: true,
      disabled: true,
      playhead: true,
      rtl: true,
      secret: true,
    });
    for (const text of [
      "disabled",
      'variant="playhead"',
      "details.cancel()",
      'data-agent-confirm="Seeks the track"',
      "data-agent-secret",
      'dir="rtl"',
      'from "@/components/audio-ui/waveform"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
