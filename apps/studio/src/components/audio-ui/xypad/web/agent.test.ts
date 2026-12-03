import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/web/agent";
import "./index";

const agent = createAgent();

let refuse = false;
const changes: { source?: string; x: number; y: number }[] = [];

let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  const pad = document.createElement("audio-ui-xypad");
  pad.setAttribute("aria-label", "Filter");
  Object.assign(pad, { defaultValue: { x: 50, y: 50 } });
  pad.addEventListener("input", (event: Event) => {
    const { detail } = event as CustomEvent<{
      source?: string;
      value: { x: number; y: number };
    }>;
    changes.push({
      source: detail.source,
      x: detail.value.x,
      y: detail.value.y,
    });
    if (refuse) {
      event.preventDefault();
    }
  });
  host.append(pad);
  await new Promise((resolve) => setTimeout(resolve, 100));
}

afterEach(() => {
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

describe("the XY pad as a custom element, as an agent sees it", () => {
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
