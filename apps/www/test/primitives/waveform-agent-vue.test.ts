import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/vue/agent";
import { type App, createApp, h } from "vue";
import { Waveform } from "@/registry/primitives/waveform/vue/index.ts";

const agent = createAgent();

let refuse = false;
const moves: { source?: string; value: number }[] = [];
const record = (
  value: number,
  details: { cancel: () => void; source?: string }
) => {
  moves.push({ source: details.source, value });
  if (refuse) {
    details.cancel();
  }
};

let app: App | undefined;
let host: HTMLElement | undefined;

async function show(disabled = false) {
  host = document.createElement("div");
  document.body.appendChild(host);
  app = createApp({
    render: () =>
      h(
        Waveform.Root,
        {
          "aria-label": "Take",
          defaultValue: 50,
          disabled,
          duration: 100,
          onValueChange: record,
        },
        {
          default: () =>
            h(
              Waveform.Control,
              { "aria-label": "Position" },
              { default: () => h(Waveform.Playhead) }
            ),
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
  moves.length = 0;
});

const take = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Take");

const setTo = (value: number) =>
  agent.act({ steps: [{ action: "setValue", args: [value], ref: "Take" }] });

describe("the waveform in Vue, as an agent sees it", () => {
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
