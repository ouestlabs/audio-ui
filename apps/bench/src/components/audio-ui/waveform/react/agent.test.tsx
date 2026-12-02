import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Waveform } from ".";

const agent = createAgent();

const moves: { source?: string; value: number }[] = [];
const record = (value: number, details: { source?: string }) => {
  moves.push({ source: details.source, value });
};

afterEach(() => {
  cleanup();
  moves.length = 0;
});

const take = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Take");

function Take() {
  return (
    <Waveform.Root
      aria-label="Take"
      defaultValue={50}
      duration={100}
      onValueChange={record}
    >
      <Waveform.Control aria-label="Position">
        <Waveform.Playhead />
      </Waveform.Control>
    </Waveform.Root>
  );
}

describe("the waveform, as an agent sees it", () => {
  it("is one named control that reads its position", () => {
    render(<Take />);
    expect(take()).toMatchObject({ component: "waveform", value: 50 });
  });

  it("names every entry it adds to the page", () => {
    render(<Take />);
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });

  // The primitive lists `setValue` for the agent, but its api has no such method, so the bridge offers nothing.
  it.failing("moves the position, and the app sees it as the agent's", async () => {
    render(<Take />);
    let result: Awaited<ReturnType<typeof agent.act>> | undefined;
    await act(async () => {
      result = await agent.act({
        steps: [{ action: "setValue", args: [75], ref: "Take" }],
      });
    });
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(moves).toStrictEqual([{ source: "agent", value: 75 }]);
  });
});
