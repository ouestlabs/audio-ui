import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Waveform } from "@/registry/primitives/waveform/react/index.tsx";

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

const take = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Take");

function Take({ disabled }: { disabled?: boolean }) {
  return (
    <Waveform.Root
      aria-label="Take"
      defaultValue={50}
      disabled={disabled}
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

  it("moves the position, and the app sees it as the agent's", async () => {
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

  it("holds a position past the end on the end", async () => {
    render(<Take />);
    await act(async () => {
      await agent.act({
        steps: [{ action: "setValue", args: [500], ref: "Take" }],
      });
    });
    expect(take()?.value).toBe(100);
  });

  it("brings the app's refusal back, and keeps the position", async () => {
    refuse = true;
    render(<Take />);
    let result: Awaited<ReturnType<typeof agent.act>> | undefined;
    await act(async () => {
      result = await agent.act({
        steps: [{ action: "setValue", args: [75], ref: "Take" }],
      });
    });
    expect(result?.ok).toBe(false);
    expect(take()?.value).toBe(50);
  });

  it("is not moved while disabled", async () => {
    render(<Take disabled />);
    await act(async () => {
      await agent.act({
        steps: [{ action: "setValue", args: [75], ref: "Take" }],
      });
    });
    expect(take()?.value).toBe(50);
    expect(moves).toStrictEqual([]);
  });
});
