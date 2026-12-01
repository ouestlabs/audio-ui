import { describe, expect, it } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { rockerSwitch } from "@/lab/experiments/rocker-switch";
import { RockerSwitchBench } from "@/lab/experiments/rocker-switch/rocker-switch.bench";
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
  return render(<RockerSwitchBench {...props} />);
}

const power = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Power");

const told = () => screen.getByLabelText<HTMLInputElement>("Last change").value;

const ACTING = rockerSwitch.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

describe("Rocker switch, as an agent sees it", () => {
  it("is a switch with setChecked", () => {
    bench();
    expect([
      power()?.component,
      power()?.actions,
      power()?.checked,
    ]).toStrictEqual(["switch", ["setChecked"], true]);
  });

  it("turns off as the agent, and tells the app", async () => {
    const sources: string[] = [];
    bench({}, sources);
    expect(
      (
        await agent.act({
          steps: [{ action: "setChecked", args: [false], ref: "Power" }],
        })
      ).ok
    ).toBe(true);
    expect([sources, told()]).toStrictEqual([["agent"], "Off"]);
  });

  it("stays on when the app cancels", async () => {
    bench({ cancel: true });
    await agent.act({
      steps: [{ action: "setChecked", args: [false], ref: "Power" }],
    });
    expect(power()?.checked).toBe(true);
  });

  it.each(ACTING.map((example) => [example.label, example] as const))(
    "runs the example %s as its settings say",
    async (label, example) => {
      bench(example.settings);
      const result = await agent.act({ steps: example.steps });
      expect(result.ok).toBe(label === "Turn it off");
      cleanup();
    }
  );
});

describe("Rocker switch, for a person", () => {
  it("switches with Space", () => {
    const sources: string[] = [];
    bench({}, sources);
    const rocker = screen.getByRole("switch", { name: "Power" });
    rocker.focus();
    fireEvent.keyDown(rocker, { key: " " });
    fireEvent.keyUp(rocker, { key: " " });
    fireEvent.click(rocker);
    expect(sources.length).toBeGreaterThan(0);
  });
});

describe("the Rocker switch's code", () => {
  it("follows the settings", () => {
    const plain = rockerSwitch.code({});
    for (const text of [
      "disabled",
      "horizontal",
      'size="sm"',
      "details.cancel()",
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = rockerSwitch.code({
      cancel: true,
      confirm: true,
      disabled: true,
      horizontal: true,
      rtl: true,
      secret: true,
      sm: true,
    });
    for (const text of [
      "disabled",
      'orientation="horizontal"',
      'size="sm"',
      "details.cancel()",
      'data-agent-confirm="Turns the power"',
      'from "@/components/audio-ui/rocker-switch"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
