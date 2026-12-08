import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/web/agent";
import "@/registry/primitives/waveform/web/index.ts";

const agent = createAgent();

let refuse = false;
const moves: { source?: string; value: number }[] = [];

let host: HTMLElement | undefined;

async function show(disabled = false) {
  host = document.createElement("div");
  document.body.appendChild(host);
  const root = document.createElement("audio-ui-waveform");
  root.setAttribute("aria-label", "Take");
  root.setAttribute("duration", "100");
  root.setAttribute("value", "50");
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
  const control = document.createElement("audio-ui-waveform-control");
  control.setAttribute("aria-label", "Position");
  control.appendChild(document.createElement("audio-ui-waveform-playhead"));
  root.appendChild(control);
  host.appendChild(root);
  await new Promise((resolve) => setTimeout(resolve, 100));
}

afterEach(() => {
  host?.remove();
  refuse = false;
  moves.length = 0;
});

const take = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Take");

const setTo = (value: number) =>
  agent.act({ steps: [{ action: "setValue", args: [value], ref: "Take" }] });

describe("the waveform as a custom element, as an agent sees it", () => {
  it("is one named control that reads its position", async () => {
    await show();
    expect(take()).toMatchObject({ component: "waveform", value: 50 });
  });

  it("names every entry it adds to the page", async () => {
    await show();
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });

  it("moves the position, and the app sees it as the agent's", async () => {
    await show();
    const result = await setTo(75);
    expect(result.ok, result.error?.message).toBe(true);
    expect(moves).toStrictEqual([{ source: "agent", value: 75 }]);
  });

  it("holds a position past the end on the end", async () => {
    await show();
    await setTo(500);
    expect(take()?.value).toBe(100);
  });

  it("brings the app's refusal back, and keeps the position", async () => {
    refuse = true;
    await show();
    const result = await setTo(75);
    expect(result.ok).toBe(false);
    expect(take()?.value).toBe(50);
  });

  it("is not moved while disabled", async () => {
    await show(true);
    await setTo(75);
    expect(take()?.value).toBe(50);
    expect(moves).toStrictEqual([]);
  });
});
