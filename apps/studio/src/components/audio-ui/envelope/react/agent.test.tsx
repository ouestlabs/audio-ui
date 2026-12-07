import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Envelope } from ".";

const agent = createAgent();

let refuse = false;
const changes: { count: number; reason?: string; source?: string }[] = [];
const record = (
  value: readonly unknown[],
  details: { cancel: () => void; reason?: string; source?: string }
) => {
  changes.push({
    count: value.length,
    reason: details.reason,
    source: details.source,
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

const amp = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Amp");

const count = () => (amp()?.value as unknown[] | undefined)?.length;

const run = (action: string, args: unknown[]) =>
  agent.act({ steps: [{ action, args, ref: "Amp" }] });

describe("the envelope, as an agent sees it", () => {
  it("is one control with a name and its points", () => {
    render(<Envelope aria-label="Amp" />);
    expect(amp()).toMatchObject({ component: "envelope" });
    expect(count()).toBe(5);
    expect(amp()?.actions).toContain("removePoint");
  });

  it("removes a point, and the app sees it as the agent's", async () => {
    render(<Envelope aria-label="Amp" onValueChange={record as never} />);
    let result: Awaited<ReturnType<typeof run>> | undefined;
    await act(async () => {
      result = await run("removePoint", [1]);
    });
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(count()).toBe(4);
    expect(changes).toStrictEqual([
      { count: 4, reason: "remove", source: "agent" },
    ]);
  });

  it("brings the app's refusal back, and keeps the points", async () => {
    refuse = true;
    render(<Envelope aria-label="Amp" onValueChange={record as never} />);
    await act(async () => {
      await run("removePoint", [1]);
    });
    expect(count()).toBe(5);
  });

  it("adds a point at a place on the graph, as the agent's change", async () => {
    render(<Envelope aria-label="Amp" onValueChange={record as never} />);
    let result: Awaited<ReturnType<typeof run>> | undefined;
    await act(async () => {
      result = await run("addPoint", [{ x: 0.5, y: 0.5 }]);
    });
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(count()).toBe(6);
    expect(changes).toStrictEqual([
      { count: 6, reason: "add", source: "agent" },
    ]);
  });
});
