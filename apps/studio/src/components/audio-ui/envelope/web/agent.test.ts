import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/web/agent";
import "./index";

const agent = createAgent();

let refuse = false;
const changes: { count: number; reason?: string; source?: string }[] = [];

let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  const envelope = document.createElement("audio-ui-envelope");
  envelope.setAttribute("aria-label", "Amp");
  envelope.addEventListener("input", (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason?: string;
      source?: string;
      value: unknown[];
    }>;
    changes.push({
      count: detail.value.length,
      reason: detail.reason,
      source: detail.source,
    });
    if (refuse) {
      event.preventDefault();
    }
  });
  host.append(envelope);
  await new Promise((resolve) => setTimeout(resolve, 100));
}

afterEach(() => {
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

describe("the envelope as a custom element, as an agent sees it", () => {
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
