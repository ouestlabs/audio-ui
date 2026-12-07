import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { TimelinePrimitive as Timeline } from ".";

const agent = createAgent();

let refuse = false;
const moves: { source?: string; value: number }[] = [];
const record = (
  value: number,
  details: { cancel: () => void; source?: string }
) => {
  moves.push({ source: details.source, value });
  if (refuse) {
    details.cancel();
  }
};

afterEach(() => {
  cleanup();
  refuse = false;
  moves.length = 0;
});

const arrangement = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Arrangement");

function Arrangement({ disabled }: { disabled?: boolean }) {
  return (
    <Timeline.Root
      aria-label="Arrangement"
      disabled={disabled}
      duration={16}
      onPositionChange={record}
    >
      <Timeline.Ruler aria-label="Playhead" />
    </Timeline.Root>
  );
}

describe("the timeline, as an agent sees it", () => {
  it("is one named control that reads its position", () => {
    render(<Arrangement />);
    expect(arrangement()).toMatchObject({
      component: "timeline",
      position: 0,
    });
  });

  it("names every entry it adds to the page", () => {
    render(<Arrangement />);
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });

  it("moves the playhead, and the app sees it as the agent's", async () => {
    render(<Arrangement />);
    let result: Awaited<ReturnType<typeof agent.act>> | undefined;
    await act(async () => {
      result = await agent.act({
        steps: [{ action: "setPosition", args: [8], ref: "Arrangement" }],
      });
    });
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(moves).toStrictEqual([{ source: "agent", value: 8 }]);
  });

  it("holds a position past the end on the end", async () => {
    render(<Arrangement />);
    await act(async () => {
      await agent.act({
        steps: [{ action: "setPosition", args: [99], ref: "Arrangement" }],
      });
    });
    expect(arrangement()?.position).toBe(16);
  });

  it("brings the app's refusal back, and keeps the position", async () => {
    refuse = true;
    render(<Arrangement />);
    let result: Awaited<ReturnType<typeof agent.act>> | undefined;
    await act(async () => {
      result = await agent.act({
        steps: [{ action: "setPosition", args: [8], ref: "Arrangement" }],
      });
    });
    expect(result?.ok).toBe(false);
    expect(arrangement()?.position).toBe(0);
  });

  it("is not moved while disabled", async () => {
    render(<Arrangement disabled />);
    await act(async () => {
      await agent.act({
        steps: [{ action: "setPosition", args: [8], ref: "Arrangement" }],
      });
    });
    expect(arrangement()?.position).toBe(0);
    expect(moves).toStrictEqual([]);
  });
});
