import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/vue/agent";
import { type App, createApp, h } from "vue";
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

let app: App | undefined;
let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () => h(Envelope, { "aria-label": "Amp", onValueChange: record }),
  });
  app.mount(host);
  await new Promise((resolve) => setTimeout(resolve, 50));
}

afterEach(() => {
  app?.unmount();
  host?.remove();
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

describe("the envelope in Vue, as an agent sees it", () => {
  it("is one control with a name, its points and what it can do", async () => {
    await show();
    expect(amp()).toMatchObject({
      actions: ["addPoint", "removePoint"],
      component: "envelope",
    });
    expect(count()).toBe(5);
  });

  it("removes a point, and the app sees it as the agent's", async () => {
    await show();
    const result = await run("removePoint", [1]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(count()).toBe(4);
    expect(changes).toStrictEqual([
      { count: 4, reason: "remove", source: "agent" },
    ]);
  });

  it("adds a point at a place on the graph, as the agent's change", async () => {
    await show();
    const result = await run("addPoint", [{ x: 0.5, y: 0.5 }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(count()).toBe(6);
    expect(changes).toStrictEqual([
      { count: 6, reason: "add", source: "agent" },
    ]);
  });

  it("brings the app's refusal back, and keeps the points", async () => {
    refuse = true;
    await show();
    await run("removePoint", [1]);
    expect(count()).toBe(5);
  });
});
