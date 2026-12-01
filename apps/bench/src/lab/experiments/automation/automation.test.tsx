import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { automation } from "@/lab/experiments/automation";
import { AutomationBench } from "@/lab/experiments/automation/automation.bench";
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
    confirm: settings.confirm ? automation.confirm : undefined,
    onChange,
    settings,
  };
  const view = render(<AutomationBench {...props} />);
  return {
    ...view,
    again: (next: Settings) =>
      view.rerender(<AutomationBench {...props} settings={next} />),
  };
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

const points = () =>
  document.querySelectorAll('[data-slot="envelope-point"]').length;

const ref = "Cutoff automation";

describe("Automation, as an agent sees it", () => {
  it("is one automation, its points in bars and Hz, not the envelope", () => {
    bench();
    const entry = getAgent()
      .snapshot()
      .find((each) => each.offPage !== true && each.label === ref);
    expect(entry?.items as unknown).toStrictEqual([
      { id: "p1", start: "1.1.1", value: 200 },
      { id: "p2", start: "3.1.1", value: 12_000 },
      { id: "p3", start: "5.1.1", value: 200 },
    ]);
    expect(points()).toBe(3);
  });

  it("adds a point, and the envelope draws it", async () => {
    const sources: string[] = [];
    bench({}, sources);
    const result = await run([
      { action: "add", args: [{ at: "2.1", value: 2000 }], ref },
    ]);
    expect(result?.ok).toBe(true);
    expect(points()).toBe(4);
    expect(sources).toStrictEqual(["agent"]);
  });

  it("refuses a value out of the cutoff's range", async () => {
    bench();
    const result = await run([
      { action: "add", args: [{ at: "2.1", value: 50_000 }], ref },
    ]);
    expect(result?.error?.message).toBe(
      "A point's value goes from 20 to 20000. 50000 is not."
    );
    expect(points()).toBe(3);
  });

  it("writes with the envelope gone, and the envelope draws it when it comes back", async () => {
    const view = bench({ offscreen: true });
    await run([{ action: "add", args: [{ at: "4.1", value: 800 }], ref }]);
    view.again({});
    expect(points()).toBe(4);
  });
});

describe("Automation, as audio-ui-envelope on the bench", () => {
  it("the agent moves a point, and the custom envelope holds it", async () => {
    bench({ web: true });
    await act(() => wait(20));
    const envelope = document.querySelector("audio-ui-envelope") as
      | (HTMLElement & { value?: { x: number }[] })
      | null;
    expect(envelope?.value?.[1]?.x).toBe(0.5);
    await run([{ action: "move", args: ["p2", { at: "2.1" }], ref }]);
    expect(envelope?.value?.[1]?.x).toBe(0.25);
  });
});

describe("the Automation's code", () => {
  it("follows the settings", () => {
    expect(automation.code({})).toContain("useSequence(automation)");
    expect(automation.code({ web: true })).toContain("bindSequence(");
  });
});
