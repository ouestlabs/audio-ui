import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { xy } from "@/lab/experiments/xy";
import { XYBench } from "@/lab/experiments/xy/xy.bench";
import type { BenchChange, Settings } from "@/lab/types";

setAllow((step) => step.confirm === undefined);

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function bench(settings: Settings = {}, sources: string[] = []) {
  const onChange = (details: BenchChange) => {
    sources.push(details.source ?? "none");
    if (settings.cancel) {
      details.cancel();
      return false;
    }
    return true;
  };
  const props = {
    confirm: settings.confirm ? xy.confirm : undefined,
    onChange,
    settings,
  };
  return render(<XYBench {...props} />);
}

const run = async (
  steps: { action: string; args?: unknown[]; ref: string }[]
) => {
  let result:
    | Awaited<ReturnType<ReturnType<typeof getAgent>["act"]>>
    | undefined;
  await act(async () => {
    result = await getAgent().act({ steps });
  });
  return result;
};

const entry = (label: string) =>
  getAgent()
    .snapshot()
    .find((each) => each.offPage !== true && each.label === label);

/** The pad's thumb, in percent of its travel. */
const thumb = () => {
  const element = document.querySelector<HTMLElement>(
    '[data-slot="xypad-thumb"]'
  );
  return [element?.style.left, element?.style.top];
};

describe("XY, as an agent sees it", () => {
  it("is two parameters, Cutoff and Resonance, not a point", () => {
    bench();
    expect(entry("Cutoff")?.component).toBe("parameter");
    expect(entry("Resonance")?.component).toBe("parameter");
  });

  it("sets each in its unit, and the pad follows both", async () => {
    const sources: string[] = [];
    bench({}, sources);
    const before = thumb();
    const result = await run([
      { action: "set", args: ["4 kHz"], ref: "Cutoff" },
      { action: "set", args: [8], ref: "Resonance" },
    ]);
    expect(result?.ok).toBe(true);
    expect(entry("Cutoff")?.value).toBe(4000);
    expect(entry("Resonance")?.value).toBe(8);
    expect(thumb()).not.toStrictEqual(before);
    expect(sources).toStrictEqual(["agent", "agent"]);
  });

  it("sets each in its unit, and the response plot follows: its handle and its curve", async () => {
    bench();
    const handle = () =>
      document.querySelector<HTMLElement>('[data-handle="filter"]');
    const curve = () =>
      document
        .querySelector('[data-slot="plot-curve"] path')
        ?.getAttribute("d");
    const before = [handle()?.style.left, handle()?.style.top, curve()];
    await run([
      { action: "set", args: ["4 kHz"], ref: "Cutoff" },
      { action: "set", args: [8], ref: "Resonance" },
    ]);
    const after = [handle()?.style.left, handle()?.style.top, curve()];
    expect(after[0]).not.toBe(before[0]);
    expect(after[1]).not.toBe(before[1]);
    expect(after[2]).not.toBe(before[2]);
  });

  it("moves both parameters with a key on the plot's handle, as the keyboard", () => {
    const sources: string[] = [];
    bench({}, sources);
    const input = document.querySelector<HTMLInputElement>(
      '[data-handle="filter"] input'
    );
    input?.focus();
    const key = new KeyboardEvent("keydown", {
      bubbles: true,
      key: "ArrowRight",
    });
    Object.defineProperty(key, "isTrusted", { value: true });
    act(() => {
      input?.dispatchEvent(key);
    });
    expect(Number(entry("Cutoff")?.value)).toBeGreaterThan(1000);
    expect(sources).toContain("keyboard");
  });

  it("brings the app's refusal back, and the pad stays", async () => {
    bench({ cancel: true });
    const before = thumb();
    const result = await run([
      { action: "set", args: ["4 kHz"], ref: "Cutoff" },
    ]);
    expect(result?.error?.message).toBe(
      "The change was refused: Cutoff stays at 1 kHz."
    );
    expect(thumb()).toStrictEqual(before);
  });

  it("moves both with the pad gone", async () => {
    bench({ offscreen: true });
    const result = await run([
      { action: "set", args: ["200 Hz"], ref: "Cutoff" },
      { action: "nudge", args: [10], ref: "Resonance" },
    ]);
    expect(result?.ok).toBe(true);
    expect(entry("Cutoff")?.value).toBe(200);
    expect(Number(entry("Resonance")?.value)).toBeGreaterThan(1);
  });

  it("every act() example names a parameter of the pad", () => {
    for (const example of xy.examples) {
      if ("steps" in example) {
        for (const step of example.steps) {
          expect(["Cutoff", "Resonance"]).toContain(step.ref);
        }
      }
    }
  });
});

describe("XY, as audio-ui-xypad on the bench", () => {
  it("the agent moves the cutoff, and the custom pad holds it", async () => {
    bench({ web: true });
    await act(() => wait(20));
    const pad = document.querySelector("audio-ui-xypad") as
      | (HTMLElement & { value?: { x: number; y: number } })
      | null;
    const before = pad?.value?.x;
    await run([{ action: "set", args: ["10 kHz"], ref: "Cutoff" }]);
    expect(pad?.value?.x).toBeGreaterThan(before ?? 1);
  });
});

describe("the XY's code", () => {
  it("follows the settings", () => {
    expect(xy.code({})).toContain("useXY(cutoff, resonance)");
    expect(xy.code({ web: true })).toContain("bindXY(");
  });
});
