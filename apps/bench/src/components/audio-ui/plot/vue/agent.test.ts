import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/vue/agent";
import { type App, createApp, h } from "vue";
import { Plot } from ".";

const agent = createAgent();

let refuse = false;
const changes: {
  handle: string;
  reason: string;
  source?: string;
  x: number;
  y: number;
}[] = [];
const record = (
  value: { x: number; y: number },
  details: {
    cancel: () => void;
    handle: string;
    reason: string;
    source?: string;
  }
) => {
  changes.push({
    handle: details.handle,
    reason: details.reason,
    source: details.source,
    x: value.x,
    y: value.y,
  });
  if (refuse) {
    details.cancel();
  }
};

let app: App | undefined;
let host: HTMLElement | undefined;

async function show(axis?: "x" | "y") {
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () =>
      h(
        Plot.Root,
        {
          "aria-label": "Filter",
          maxX: 100,
          maxY: 100,
          minX: 0,
          minY: 0,
          onValueChange: record,
        },
        {
          default: () =>
            h(Plot.Handle, {
              "aria-label": "Cutoff",
              axis,
              defaultValue: { x: 50, y: 50 },
              handle: "cutoff",
            }),
        }
      ),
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

const filter = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Filter");

const run = (action: string, args: unknown[]) =>
  agent.act({ steps: [{ action, args, ref: "Filter" }] });

describe("the plot in Vue, as an agent sees it", () => {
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
