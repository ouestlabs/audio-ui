import { describe, expect, it } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { pad } from "@/lab/experiments/pad";
import { PadBench } from "@/lab/experiments/pad/pad.bench";
import type { BenchChange, BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

/** What a query found on the page: components earlier tests removed come back as `offPage`. */
const onPage = (
  found: Awaited<ReturnType<typeof agent.query>>
): { label?: string; value?: unknown }[] =>
  "error" in found ? [] : found.filter((entry) => entry.offPage !== true);

function bench(settings: Settings = {}, sources: string[] = []) {
  const onChange = (details: BenchChange) => {
    sources.push(details.source ?? "none");
    return true;
  };
  const props: BenchProps = { confirm: undefined, onChange, settings };
  return render(<PadBench {...props} />);
}

const pads = () => agent.snapshot().filter((entry) => entry.offPage !== true);

const strike = (name: string) =>
  screen.getByRole("button", { name }) as HTMLButtonElement;

const told = () => screen.getByLabelText<HTMLInputElement>("Last strike").value;

const ACTING = pad.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

describe("Pad, as an agent sees it", () => {
  it("is one named component with no action, and no pads listed", () => {
    bench();
    expect(
      pads()
        .map((entry) => entry.label)
        .toSorted()
    ).toStrictEqual(["Drums", "Last strike"]);
    const drums = pads().find((item) => item.label === "Drums");
    expect([drums?.component, drums?.actions, drums?.items]).toStrictEqual([
      "pad",
      [],
      undefined,
    ]);
  });

  it.each(ACTING.map((example) => [example.label, example] as const))(
    "refuses the example %s",
    async (_label, example) => {
      bench(example.settings);
      const result = await agent.act({ steps: example.steps });
      expect(result.ok).toBe(false);
      expect(told()).toBe("Nothing yet");
      cleanup();
    }
  );

  it("reads the pads by kind", async () => {
    bench();
    const found = onPage(await agent.query({ kind: "pad" }));
    expect(found.map((entry) => entry.label)).toStrictEqual(["Drums"]);
  });
});

describe("Pad, for a person", () => {
  it("strikes with the keyboard, and tells the app how hard", () => {
    const sources: string[] = [];
    bench({}, sources);
    strike("Snare").focus();
    fireEvent.keyDown(strike("Snare"), { key: "Enter" });
    expect(sources).toStrictEqual(["keyboard"]);
    expect(told()).toBe("Snare at 80 %");
  });

  it("lights a pad from elsewhere without telling the app", () => {
    bench({ lit: true });
    expect(strike("Kick").hasAttribute("data-selected")).toBe(true);
    expect(strike("Snare").hasAttribute("data-selected")).toBe(false);
    expect(told()).toBe("Nothing yet");
  });

  it("takes no strike while disabled", () => {
    const sources: string[] = [];
    bench({ disabled: true }, sources);
    fireEvent.keyDown(strike("Kick"), { key: "Enter" });
    expect(sources).toStrictEqual([]);
    expect(told()).toBe("Nothing yet");
  });
});

describe("the Pad's code", () => {
  it("follows the settings", () => {
    const plain = pad.code({});
    for (const text of [
      "data-agent-confirm",
      "details.cancel()",
      "activePads",
      "columns={4}",
      "disabled",
      'dir="rtl"',
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = pad.code({
      cancel: true,
      confirm: true,
      disabled: true,
      lit: true,
      row: true,
      rtl: true,
      secret: true,
    });
    for (const text of [
      'activePads={["kick"]}',
      "columns={4}",
      'data-agent-confirm="Strikes the pads"',
      "data-agent-secret",
      "details.cancel()",
      "disabled",
      'dir="rtl"',
      'from "@/components/audio-ui/pad"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
