import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { PlotPrimitive as Plot } from ".";

const agent = createAgent();

let refuse = false;
const changes: {
  handle: string;
  reason: string;
  source?: string;
  x: number;
  y: number;
}[] = [];
const record = (
  value: { x: number; y: number },
  details: {
    cancel: () => void;
    handle: string;
    reason: string;
    source?: string;
  }
) => {
  changes.push({
    handle: details.handle,
    reason: details.reason,
    source: details.source,
    x: value.x,
    y: value.y,
  });
  if (refuse) {
    details.cancel();
  }
};

afterEach(() => {
  cleanup();
  refuse = false;
  changes.length = 0;
});

const filter = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Filter");

const run = (action: string, args: unknown[]) =>
  agent.act({ steps: [{ action, args, ref: "Filter" }] });

function Filter({ axis }: { axis?: "x" | "y" }) {
  return (
    <Plot.Root
      aria-label="Filter"
      maxX={100}
      maxY={100}
      minX={0}
      minY={0}
      onValueChange={record as never}
    >
      <Plot.Handle
        aria-label="Cutoff"
        axis={axis}
        defaultValue={{ x: 50, y: 50 }}
        handle="cutoff"
      />
    </Plot.Root>
  );
}

describe("the plot, as an agent sees it", () => {
  it("is one named control that can move and reset its handles", () => {
    render(<Filter />);
    expect(filter()).toMatchObject({
      actions: ["reset", "setValue"],
      component: "plot",
    });
  });

  it("lists the handles an agent can name", () => {
    render(<Filter />);
    expect(filter()?.items).toStrictEqual([
      { label: "cutoff", value: "cutoff" },
    ]);
  });

  it("names every entry it adds to the page", () => {
    render(<Filter />);
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });

  it("moves a handle to a point, as the agent's change", async () => {
    render(<Filter />);
    let result: Awaited<ReturnType<typeof run>> | undefined;
    await act(async () => {
      result = await run("setValue", ["cutoff", 20, 80]);
    });
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(changes).toStrictEqual([
      {
        handle: "cutoff",
        reason: "input-change",
        source: "agent",
        x: 20,
        y: 80,
      },
    ]);
  });

  it("keeps the handle on the plot", async () => {
    render(<Filter />);
    await act(async () => {
      await run("setValue", ["cutoff", 500, -5]);
    });
    expect(changes.at(-1)).toMatchObject({ x: 100, y: 0 });
  });

  it("leaves the axis a handle does not move along", async () => {
    render(<Filter axis="x" />);
    await act(async () => {
      await run("setValue", ["cutoff", 20, 80]);
    });
    expect(changes.at(-1)).toMatchObject({ x: 20, y: 50 });
  });

  it("brings a handle back to its default", async () => {
    render(<Filter />);
    await act(async () => {
      await run("setValue", ["cutoff", 20, 80]);
      await run("reset", ["cutoff"]);
    });
    expect(changes.at(-1)).toMatchObject({
      reason: "reset",
      source: "agent",
      x: 50,
      y: 50,
    });
  });

  it("keeps the handle where it was when the app refuses", async () => {
    refuse = true;
    render(<Filter />);
    await act(async () => {
      await run("setValue", ["cutoff", 20, 80]);
    });
    expect(changes).toHaveLength(1);
    const handle = document.querySelector<HTMLElement>(
      '[data-handle="cutoff"]'
    );
    expect(handle?.style.left).toBe("50%");
  });
});
