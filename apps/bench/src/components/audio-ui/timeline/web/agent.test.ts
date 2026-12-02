import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/web/agent";
import "./index";

const agent = createAgent();

let refuse = false;
const moves: { source?: string; value: number }[] = [];

let host: HTMLElement | undefined;

async function show(disabled = false) {
  host = document.createElement("div");
  document.body.append(host);
  const root = document.createElement("audio-ui-timeline");
  root.setAttribute("aria-label", "Arrangement");
  root.setAttribute("duration", "16");
  if (disabled) {
    root.setAttribute("disabled", "");
  }
  root.addEventListener("input", (event: Event) => {
    const { detail } = event as CustomEvent<{ source?: string; value: number }>;
    moves.push({ source: detail.source, value: detail.value });
    if (refuse) {
      event.preventDefault();
    }
  });
  const ruler = document.createElement("audio-ui-timeline-ruler");
  ruler.setAttribute("aria-label", "Playhead");
  root.append(ruler);
  host.append(root);
  await new Promise((resolve) => setTimeout(resolve, 100));
}

afterEach(() => {
  host?.remove();
  refuse = false;
  moves.length = 0;
});

const arrangement = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Arrangement");

const setTo = (value: number) =>
  agent.act({
    steps: [{ action: "setPosition", args: [value], ref: "Arrangement" }],
  });

describe("the timeline as a custom element, as an agent sees it", () => {
  it("is one named control that reads its position", async () => {
    await show();
    expect(arrangement()).toMatchObject({ component: "timeline", position: 0 });
  });

  it("names every entry it adds to the page", async () => {
    await show();
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });

  it("moves the playhead, and the app sees it as the agent's", async () => {
    await show();
    const result = await setTo(8);
    expect(result.ok, result.error?.message).toBe(true);
    expect(moves).toStrictEqual([{ source: "agent", value: 8 }]);
  });

  it("holds a position past the end on the end", async () => {
    await show();
    await setTo(99);
    expect(arrangement()?.position).toBe(16);
  });

  it("brings the app's refusal back, and keeps the position", async () => {
    refuse = true;
    await show();
    const result = await setTo(8);
    expect(result.ok).toBe(false);
    expect(arrangement()?.position).toBe(0);
  });

  it("is not moved while disabled", async () => {
    await show(true);
    await setTo(8);
    expect(arrangement()?.position).toBe(0);
    expect(moves).toStrictEqual([]);
  });
});
