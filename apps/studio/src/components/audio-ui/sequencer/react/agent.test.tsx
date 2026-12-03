import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Sequencer } from ".";

const agent = createAgent();

let refuse = false;
const changes: { source?: string; value: boolean[][] }[] = [];
const record = (
  value: boolean[][],
  details: { cancel: () => void; source?: string }
) => {
  changes.push({ source: details.source, value });
  if (refuse) {
    details.cancel();
  }
};
const speeds: number[][][] = [];
const recordVelocity = (value: number[][]) => {
  speeds.push(value);
};

afterEach(() => {
  cleanup();
  refuse = false;
  changes.length = 0;
  speeds.length = 0;
});

const steps = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Steps");

const run = (action: string, args: unknown[]) =>
  agent.act({ steps: [{ action, args, ref: "Steps" }] });

const pattern = [[true, false, true, false]];

function Drums() {
  return (
    <Sequencer
      aria-label="Steps"
      defaultValue={pattern}
      onValueChange={record as never}
      onVelocityChange={recordVelocity}
    />
  );
}

describe("the sequencer, as an agent sees it", () => {
  it("is one control with a name, its pattern and what it can do", () => {
    render(<Drums />);
    expect(steps()).toMatchObject({
      component: "sequencer",
      value: pattern,
    });
    expect(steps()?.actions).toStrictEqual([
      "clearRange",
      "setVelocity",
      "toggleCell",
    ]);
  });

  it("turns a step on, and the app sees it as the agent's", async () => {
    render(<Drums />);
    let result: Awaited<ReturnType<typeof run>> | undefined;
    await act(async () => {
      result = await run("toggleCell", [{ row: 0, step: 1 }]);
    });
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(steps()?.value).toStrictEqual([[true, true, true, false]]);
    expect(changes.map((change) => change.source)).toStrictEqual(["agent"]);
  });

  it("turns it off again with the same call", async () => {
    render(<Drums />);
    await act(async () => {
      await run("toggleCell", [{ row: 0, step: 0 }]);
    });
    expect(steps()?.value).toStrictEqual([[false, false, true, false]]);
  });

  it("sets a step's velocity", async () => {
    render(<Drums />);
    let result: Awaited<ReturnType<typeof run>> | undefined;
    await act(async () => {
      result = await run("setVelocity", [{ row: 0, step: 0 }, 0.5]);
    });
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(speeds.at(-1)?.[0]?.[0]).toBe(0.5);
  });

  it("brings the app's refusal back, and keeps the pattern", async () => {
    refuse = true;
    render(<Drums />);
    await act(async () => {
      await run("toggleCell", [{ row: 0, step: 1 }]);
    });
    expect(steps()?.value).toStrictEqual(pattern);
  });
});
