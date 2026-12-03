import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/vue/agent";
import { type App, createApp, h } from "vue";
import { Sequencer } from ".";

const agent = createAgent();

let refuse = false;
const changes: { source?: string }[] = [];
const record = (
  _value: boolean[][],
  details: { cancel: () => void; source?: string }
) => {
  changes.push({ source: details.source });
  if (refuse) {
    details.cancel();
  }
};
const speeds: number[][][] = [];
const recordVelocity = (value: number[][]) => {
  speeds.push(value);
};

const pattern = [[true, false, true, false]];

let app: App | undefined;
let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () =>
      h(Sequencer, {
        "aria-label": "Steps",
        defaultValue: pattern,
        onValueChange: record,
        onVelocityChange: recordVelocity,
      }),
  });
  app.mount(host);
  await new Promise((resolve) => setTimeout(resolve, 50));
}

afterEach(() => {
  app?.unmount();
  host?.remove();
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

describe("the sequencer in Vue, as an agent sees it", () => {
  it("is one control with a name, its pattern and what it can do", async () => {
    await show();
    expect(steps()).toMatchObject({ component: "sequencer", value: pattern });
    expect(steps()?.actions).toStrictEqual([
      "clearRange",
      "setVelocity",
      "toggleCell",
    ]);
  });

  it("turns a step on, and the app sees it as the agent's", async () => {
    await show();
    const result = await run("toggleCell", [{ row: 0, step: 1 }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(steps()?.value).toStrictEqual([[true, true, true, false]]);
    expect(changes).toStrictEqual([{ source: "agent" }]);
  });

  it("turns a step off with the same call", async () => {
    await show();
    await run("toggleCell", [{ row: 0, step: 0 }]);
    expect(steps()?.value).toStrictEqual([[false, false, true, false]]);
  });

  it("sets a step's velocity", async () => {
    await show();
    const result = await run("setVelocity", [{ row: 0, step: 0 }, 0.5]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(speeds.at(-1)?.[0]?.[0]).toBe(0.5);
    expect(steps()?.velocities).toStrictEqual([[0.5, 1, 1, 1]]);
  });

  it("brings the app's refusal back, and keeps the pattern", async () => {
    refuse = true;
    await show();
    await run("toggleCell", [{ row: 0, step: 1 }]);
    expect(steps()?.value).toStrictEqual(pattern);
  });
});
