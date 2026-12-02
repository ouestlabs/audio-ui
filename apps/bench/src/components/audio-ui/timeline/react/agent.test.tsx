import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Timeline } from ".";

const agent = createAgent();

const moves: { source?: string; value: number }[] = [];
const record = (value: number, details: { source?: string }) => {
  moves.push({ source: details.source, value });
};

afterEach(() => {
  cleanup();
  moves.length = 0;
});

const arrangement = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Arrangement");

function Arrangement() {
  return (
    <Timeline.Root
      aria-label="Arrangement"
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

  // The primitive lists `setPosition` for the agent, but its api has no such method (the controller has `seek`), so the bridge offers nothing.
  it.failing("moves the playhead, and the app sees it as the agent's", async () => {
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
});
