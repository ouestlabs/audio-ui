import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { XYPad } from ".";

const agent = createAgent();

let refuse = false;
const changes: { source?: string; x: number; y: number }[] = [];
const record = (
  value: { x: number; y: number },
  details: { cancel: () => void; source?: string }
) => {
  changes.push({ source: details.source, x: value.x, y: value.y });
  if (refuse) {
    details.cancel();
  }
};

afterEach(() => {
  cleanup();
  refuse = false;
  changes.length = 0;
});

const pad = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Filter");

const setTo = (x: number, y: number) =>
  agent.act({ steps: [{ action: "setValue", args: [x, y], ref: "Filter" }] });

describe("the XY pad, as an agent sees it", () => {
  it("is one control with a name, its point and a setValue action", () => {
    render(<XYPad aria-label="Filter" defaultValue={{ x: 50, y: 50 }} />);
    expect(pad()).toMatchObject({
      actions: ["setValue"],
      component: "xypad",
      value: { x: 50, y: 50 },
    });
  });

  it("sets both axes, and the app sees one change as the agent's", async () => {
    render(
      <XYPad
        aria-label="Filter"
        defaultValue={{ x: 50, y: 50 }}
        onValueChange={record}
      />
    );
    let result: Awaited<ReturnType<typeof setTo>> | undefined;
    await act(async () => {
      result = await setTo(10, 90);
    });
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(pad()?.value).toStrictEqual({ x: 10, y: 90 });
    expect(changes).toStrictEqual([{ source: "agent", x: 10, y: 90 }]);
  });

  it("holds a point outside the pad on its edge", async () => {
    render(<XYPad aria-label="Filter" defaultValue={{ x: 50, y: 50 }} />);
    await act(async () => {
      await setTo(500, 10);
    });
    expect(pad()?.value).toStrictEqual({ x: 100, y: 10 });
  });

  it("brings the app's refusal back, and keeps the point", async () => {
    refuse = true;
    render(
      <XYPad
        aria-label="Filter"
        defaultValue={{ x: 50, y: 50 }}
        onValueChange={record}
      />
    );
    let result: Awaited<ReturnType<typeof setTo>> | undefined;
    await act(async () => {
      result = await setTo(10, 90);
    });
    expect(result?.ok).toBe(false);
    expect(pad()?.value).toStrictEqual({ x: 50, y: 50 });
  });
});
