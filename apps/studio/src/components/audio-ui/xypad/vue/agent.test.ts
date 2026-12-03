import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/vue/agent";
import { type App, createApp, h } from "vue";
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

let app: App | undefined;
let host: HTMLElement | undefined;

async function show(props: Record<string, unknown> = {}) {
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () =>
      h(XYPad, {
        "aria-label": "Filter",
        defaultValue: { x: 50, y: 50 },
        onValueChange: record,
        ...props,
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
});

const pad = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Filter");

const setTo = (x: number, y: number) =>
  agent.act({ steps: [{ action: "setValue", args: [x, y], ref: "Filter" }] });

describe("the XY pad in Vue, as an agent sees it", () => {
  it("is one control with a name, its point and a setValue action", async () => {
    await show();
    expect(pad()).toMatchObject({
      actions: ["setValue"],
      component: "xypad",
      value: { x: 50, y: 50 },
    });
  });

  it("sets both axes, and the app sees one change as the agent's", async () => {
    await show();
    const result = await setTo(10, 90);
    expect(result.ok, result.error?.message).toBe(true);
    expect(pad()?.value).toStrictEqual({ x: 10, y: 90 });
    expect(changes).toStrictEqual([{ source: "agent", x: 10, y: 90 }]);
  });

  it("holds a point outside the pad on its edge", async () => {
    await show();
    await setTo(500, 10);
    expect(pad()?.value).toStrictEqual({ x: 100, y: 10 });
  });

  it("brings the app's refusal back, and keeps the point", async () => {
    refuse = true;
    await show();
    const result = await setTo(10, 90);
    expect(result.ok).toBe(false);
    expect(pad()?.value).toStrictEqual({ x: 50, y: 50 });
  });
});
