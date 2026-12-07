import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/web/agent";
import "./index";

const agent = createAgent();

let refuse = false;
const changes: { source?: string }[] = [];

const pattern = [[true, false, true, false]];

let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  const sequencer = document.createElement("audio-ui-sequencer");
  sequencer.setAttribute("aria-label", "Steps");
  Object.assign(sequencer, { defaultValue: pattern });
  sequencer.addEventListener("input", (event: Event) => {
    const { detail } = event as CustomEvent<{ source?: string }>;
    changes.push({ source: detail.source });
    if (refuse) {
      event.preventDefault();
    }
  });
  host.append(sequencer);
  await new Promise((resolve) => setTimeout(resolve, 100));
}

afterEach(() => {
  host?.remove();
  refuse = false;
  changes.length = 0;
});

const steps = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Steps");

const run = (action: string, args: unknown[]) =>
  agent.act({ steps: [{ action, args, ref: "Steps" }] });

describe("the sequencer as a custom element, as an agent sees it", () => {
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
    expect(steps()?.velocities).toStrictEqual([[0.5, 1, 1, 1]]);
  });

  it("brings the app's refusal back, and keeps the pattern", async () => {
    refuse = true;
    await show();
    await run("toggleCell", [{ row: 0, step: 1 }]);
    expect(steps()?.value).toStrictEqual(pattern);
  });
});
