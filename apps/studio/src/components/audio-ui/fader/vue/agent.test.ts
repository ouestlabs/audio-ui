import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/vue/agent";
import { type App, createApp, h } from "vue";
import { Fader } from ".";

const agent = createAgent();

let refuse = false;
const changes: { source?: string; value: number }[] = [];
const record = (
  value: number,
  details: { cancel: () => void; source?: string }
) => {
  changes.push({ source: details.source, value });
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
      h(Fader, {
        "aria-label": "Cutoff",
        defaultValue: 20,
        max: 100,
        min: 0,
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

const cutoff = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Cutoff");

const input = () =>
  document.querySelector<HTMLInputElement>('[data-slot="fader-input"]');

const setTo = (value: number) =>
  agent.act({ steps: [{ action: "setValue", args: [value], ref: "Cutoff" }] });

describe("the fader in Vue, as an agent sees it", () => {
  it("is one control with a name, its range and a setValue action", async () => {
    await show();
    expect(cutoff()).toMatchObject({
      actions: ["setValue"],
      component: "fader",
      max: 100,
      min: 0,
      value: 20,
    });
  });

  it("sets the value, and the app sees it as the agent's", async () => {
    await show();
    const result = await setTo(64);
    expect(result.ok, result.error?.message).toBe(true);
    expect(input()?.value).toBe("64");
    expect(changes).toStrictEqual([{ source: "agent", value: 64 }]);
  });

  it("refuses a value outside the range, and says what the range is", async () => {
    await show();
    const result = await setTo(500);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("from 0 to 100");
    expect(input()?.value).toBe("20");
  });

  it("brings the app's refusal back, and keeps the value", async () => {
    refuse = true;
    await show();
    const result = await setTo(64);
    expect(result.ok).toBe(false);
    expect(input()?.value).toBe("20");
  });

  it("is not set while disabled", async () => {
    await show({ disabled: true });
    await setTo(64);
    expect(input()?.value).toBe("20");
    expect(changes).toStrictEqual([]);
  });
});
