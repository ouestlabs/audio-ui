import { describe, expect, it } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { envelope } from "@/lab/experiments/envelope";
import { EnvelopeBench } from "@/lab/experiments/envelope/envelope.bench";
import type { BenchChange, BenchProps, Settings } from "@/lab/types";

const agent = createAgent({ allow: () => true });

function bench(settings: Settings = {}) {
  const props: BenchProps = {
    confirm: undefined,
    onChange: (details: BenchChange) => {
      if (!settings.cancel) {
        return true;
      }
      details.cancel();
      return false;
    },
    settings,
  };
  return render(<EnvelopeBench {...props} />);
}

const amp = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.component === "envelope");

const points = () => screen.getByLabelText<HTMLInputElement>("Points").value;

const run = (action: string, ...args: unknown[]) =>
  agent.act({ steps: [{ action, args, ref: "Amp" }] });

const ACTING = envelope.examples.flatMap((example) =>
  "steps" in example ? [example] : []
);

const OK = ["Remove a point", "Add a point with numbers"];

describe("Envelope, as an agent sees it", () => {
  it("is one component with its points as its value", () => {
    bench();
    expect(amp()?.actions).toStrictEqual(["addPoint", "removePoint"]);
    expect(amp()?.value).toHaveLength(4);
  });

  it("removes a point by its index", async () => {
    bench();
    const result = await run("removePoint", 1);
    expect(result.ok).toBe(true);
    expect(amp()?.value).toHaveLength(3);
    expect(points()).toBe("3");
  });

  it("reports ok for an index that doesn't exist, and changes nothing", async () => {
    bench();
    const result = await run("removePoint", 99);
    expect(result.ok).toBe(true);
    expect(amp()?.value).toHaveLength(4);
  });

  it("adds an empty point from numbers, and reports ok", async () => {
    bench();
    const result = await run("addPoint", 0.7, 0.4);
    expect(result.ok).toBe(true);
    const value = amp()?.value as { x: number }[] | undefined;
    expect(value).toHaveLength(5);
    expect(value?.some((point) => Number.isNaN(point.x))).toBe(true);
  });

  it("fails with a raw error on an object", async () => {
    bench();
    const result = await run("addPoint", { x: 0.7, y: 0.4 });
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("metaKey");
  });

  it("is refused when the app cancels the change", async () => {
    bench({ cancel: true });
    await run("removePoint", 1);
    expect(points()).toBe("4");
  });

  it.each(ACTING.map((example) => [example.label, example] as const))(
    "runs the example %s as its settings say",
    async (label, example) => {
      bench(example.settings);
      const result = await agent.act({ steps: example.steps });
      expect(result.ok).toBe(OK.includes(label));
      cleanup();
    }
  );
});

describe("the Envelope's code", () => {
  it("follows the settings", () => {
    const plain = envelope.code({});
    for (const text of [
      "disabled",
      "maxPoints",
      "details.cancel()",
      "data-agent-confirm",
      'dir="rtl"',
    ]) {
      expect(plain).not.toContain(text);
    }
    const full = envelope.code({
      cancel: true,
      confirm: true,
      disabled: true,
      locked: true,
      rtl: true,
      secret: true,
    });
    for (const text of [
      "disabled",
      "maxPoints={4}",
      "details.cancel()",
      'data-agent-confirm="Edits the envelope"',
      "data-agent-secret",
      'dir="rtl"',
      'from "@/components/audio-ui/envelope"',
    ]) {
      expect(full).toContain(text);
    }
  });
});
