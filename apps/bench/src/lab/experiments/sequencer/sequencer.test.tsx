import { describe, expect, it } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { sequencer } from "@/lab/experiments/sequencer";
import { SequencerBench } from "@/lab/experiments/sequencer/sequencer.bench";
import type { BenchChange, BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

function bench(settings: Settings = {}, sources: string[] = []) {
  const onChange = (details: BenchChange) => {
    sources.push(details.source ?? "none");
    if (!settings.cancel) {
      return true;
    }
    details.cancel();
    return false;
  };
  const props: BenchProps = { confirm: undefined, onChange, settings };
  return render(<SequencerBench {...props} />);
}

const pattern = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Pattern");

const rowOn = () => screen.getByLabelText<HTMLInputElement>("Steps on").value;

async function call(args: unknown[]) {
  return await agent.act({
    steps: [{ action: "toggleCell", args, ref: "Pattern" }],
  });
}

const ACTING = sequencer.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

describe("Sequencer, as an agent sees it", () => {
  it("is one named component with the pattern as its value", () => {
    bench();
    expect(
      agent
        .snapshot()
        .filter((entry) => entry.offPage !== true)
        .map((entry) => entry.label)
        .toSorted()
    ).toStrictEqual(["Pattern", "Steps on"]);
    const seen = pattern();
    expect(seen?.actions).toStrictEqual([
      "setTabStop",
      "setVelocity",
      "toggleCell",
    ]);
    expect(seen?.value).toHaveLength(3);
    expect(rowOn()).toBe("7");
  });

  it("flips a step named by its row and step", async () => {
    const sources: string[] = [];
    bench({}, sources);
    const result = await call([{ row: 0, step: 1 }]);
    expect(result.ok).toBe(true);
    expect(sources).toStrictEqual(["agent"]);
    await act(async () => {
      await Promise.resolve();
    });
    expect(rowOn()).toBe("8");
  });

  it("reports ok and changes nothing when the step comes as numbers", async () => {
    bench();
    const result = await call([0, 1]);
    expect(result.ok).toBe(true);
    expect(rowOn()).toBe("7");
  });

  it("fails without a step", async () => {
    bench();
    const result = await call([]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("row");
    expect(rowOn()).toBe("7");
  });

  it.each(ACTING.map((example) => [example.label, example] as const))(
    "runs the example %s",
    async (_label, example) => {
      bench(example.settings);
      await agent.act({ steps: example.steps });
      cleanup();
    }
  );

  it("refuses the agent when the app cancels its change", async () => {
    bench({ cancel: true });
    await call([{ row: 0, step: 1 }]);
    await act(async () => {
      await Promise.resolve();
    });
    expect(rowOn()).toBe("7");
  });
});

describe("Sequencer, for a person", () => {
  it("flips a step with Space and tells the app", () => {
    const sources: string[] = [];
    bench({}, sources);
    const cell = screen.getByRole("button", { name: "Kick, step 2" });
    cell.focus();
    fireEvent.keyDown(cell, { key: " " });
    fireEvent.keyUp(cell, { key: " " });
    expect(sources).toStrictEqual(["keyboard"]);
    expect(rowOn()).toBe("8");
  });

  it("takes no edit while disabled", () => {
    bench({ disabled: true });
    fireEvent.keyDown(screen.getByRole("button", { name: "Kick, step 2" }), {
      key: " ",
    });
    expect(rowOn()).toBe("7");
  });
});

describe("the Sequencer's code", () => {
  it("follows the settings", () => {
    const plain = sequencer.code({});
    for (const text of [
      "showVelocity",
      "shadeByVelocity",
      'size="sm"',
      "disabled",
      "details.cancel()",
      "data-agent-confirm",
      'dir="rtl"',
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = sequencer.code({
      cancel: true,
      confirm: true,
      disabled: true,
      rtl: true,
      secret: true,
      shaded: true,
      sm: true,
      velocity: true,
    });
    for (const text of [
      "showVelocity",
      "shadeByVelocity",
      'size="sm"',
      "disabled",
      "details.cancel()",
      'data-agent-confirm="Edits the pattern"',
      "data-agent-secret",
      'dir="rtl"',
      'from "@/components/audio-ui/sequencer"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
