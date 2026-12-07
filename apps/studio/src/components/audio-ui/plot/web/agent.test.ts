import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/web/agent";
import "./index";

const agent = createAgent();

let refuse = false;
const changes: {
  handle: string;
  reason: string;
  source?: string;
  x: number;
  y: number;
}[] = [];
let host: HTMLElement | undefined;

async function show(axis?: "x" | "y") {
  host = document.createElement("div");
  document.body.append(host);
  const root = document.createElement("audio-ui-plot");
  root.setAttribute("aria-label", "Filter");
  Object.assign(root, { maxX: 100, maxY: 100, minX: 0, minY: 0 });
  root.addEventListener("input", (event: Event) => {
    const { detail } = event as CustomEvent<{
      handle: string;
      reason: string;
      source?: string;
      value: { x: number; y: number };
    }>;
    changes.push({
      handle: detail.handle,
      reason: detail.reason,
      source: detail.source,
      x: detail.value.x,
      y: detail.value.y,
    });
    if (refuse) {
      event.preventDefault();
    }
  });
  const handle = document.createElement("audio-ui-plot-handle");
  handle.setAttribute("handle", "cutoff");
  handle.setAttribute("aria-label", "Cutoff");
  if (axis) {
    handle.setAttribute("axis", axis);
  }
  Object.assign(handle, { defaultValue: { x: 50, y: 50 } });
  root.append(handle);
  host.append(root);
  await new Promise((resolve) => setTimeout(resolve, 100));
}

afterEach(() => {
  host?.remove();
  refuse = false;
  changes.length = 0;
});

const filter = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Filter");

const run = (action: string, args: unknown[]) =>
  agent.act({ steps: [{ action, args, ref: "Filter" }] });

describe("the plot as a custom element, as an agent sees it", () => {
  it("is one named control that can move and reset its handles", async () => {
    await show();
    expect(filter()).toMatchObject({
      actions: ["reset", "setValue"],
      component: "plot",
    });
  });

  it("lists the handles an agent can name", async () => {
    await show();
    expect(filter()?.items).toStrictEqual([
      { label: "cutoff", value: "cutoff" },
    ]);
  });

  it("names every entry it adds to the page", async () => {
    await show();
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });

  it("moves a handle to a point, as the agent's change", async () => {
    await show();
    const result = await run("setValue", ["cutoff", 20, 80]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(changes).toStrictEqual([
      {
        handle: "cutoff",
        reason: "input-change",
        source: "agent",
        x: 20,
        y: 80,
      },
    ]);
  });

  it("keeps the handle on the plot", async () => {
    await show();
    await run("setValue", ["cutoff", 500, -5]);
    expect(changes.at(-1)).toMatchObject({ x: 100, y: 0 });
  });

  it("leaves the axis a handle does not move along", async () => {
    await show("x");
    await run("setValue", ["cutoff", 20, 80]);
    expect(changes.at(-1)).toMatchObject({ x: 20, y: 50 });
  });

  it("brings a handle back to its default", async () => {
    await show();
    await run("setValue", ["cutoff", 20, 80]);
    await run("reset", ["cutoff"]);
    expect(changes.at(-1)).toMatchObject({
      reason: "reset",
      source: "agent",
      x: 50,
      y: 50,
    });
  });

  it("keeps the handle where it was when the app refuses", async () => {
    refuse = true;
    await show();
    await run("setValue", ["cutoff", 20, 80]);
    expect(changes).toHaveLength(1);
    const handle = host?.querySelector<HTMLElement>('[data-handle="cutoff"]');
    expect(handle?.style.left).toBe("50%");
  });
});
