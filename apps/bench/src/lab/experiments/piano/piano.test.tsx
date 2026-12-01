import { describe, expect, it } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { piano } from "@/lab/experiments/piano";
import { PianoBench } from "@/lab/experiments/piano/piano.bench";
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
  return render(<PianoBench {...props} />);
}

const keys = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.component === "piano");

const told = () => screen.getByLabelText<HTMLInputElement>("Last note").value;

const key = (name: string) => screen.getByRole("button", { name });

const ACTING = piano.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

describe("Piano, as an agent sees it", () => {
  it("is one component with no action", () => {
    bench();
    expect([keys()?.label, keys()?.actions]).toStrictEqual(["Keys", []]);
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

describe("Piano, for a person", () => {
  it("plays a key with Enter, and tells the app how hard", () => {
    const sources: string[] = [];
    bench({}, sources);
    key("C4").focus();
    fireEvent.keyDown(key("C4"), { key: "Enter" });
    fireEvent.keyUp(key("C4"), { key: "Enter" });
    expect(sources).toStrictEqual(["keyboard"]);
    expect(told()).toBe("C4 at 80 %");
  });

  it("lights keys without playing them", () => {
    bench({ held: true });
    expect(key("C4").hasAttribute("data-selected")).toBe(true);
    expect(key("D4").hasAttribute("data-selected")).toBe(false);
    expect(told()).toBe("Nothing yet");
  });

  it("takes nothing while disabled", () => {
    const sources: string[] = [];
    bench({ disabled: true }, sources);
    fireEvent.keyDown(key("C4"), { key: "Enter" });
    expect(sources).toStrictEqual([]);
  });
});

describe("the Piano's code", () => {
  it("follows the settings", () => {
    const plain = piano.code({});
    for (const text of [
      "activeNotes",
      "disabled",
      "vertical",
      "data-agent-confirm",
      'dir="rtl"',
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = piano.code({
      confirm: true,
      disabled: true,
      held: true,
      rtl: true,
      secret: true,
      vertical: true,
    });
    for (const text of [
      "activeNotes={[60, 64]}",
      "disabled",
      'orientation="vertical"',
      'data-agent-confirm="Plays the keys"',
      "data-agent-secret",
      'dir="rtl"',
      'from "@/components/audio-ui/piano"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
