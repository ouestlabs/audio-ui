import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/vue/agent";
import { type App, createApp, h } from "vue";
import { Meter } from ".";

const agent = createAgent();

let app: App | undefined;
let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () =>
      h(Meter, { "aria-label": "Master", max: 0, min: -60, value: [-12, -6] }),
  });
  app.mount(host);
  await new Promise((resolve) => setTimeout(resolve, 50));
}

afterEach(() => {
  app?.unmount();
  host?.remove();
});

describe("the meter in Vue, as an agent sees it", () => {
  it("is one named control", async () => {
    await show();
    const entries = agent
      .snapshot()
      .filter((entry) => entry.offPage !== true && entry.label === "Master");
    expect(entries).toHaveLength(1);
    expect(entries[0]?.component).toBe("meter");
    expect(entries[0]?.actions).toStrictEqual([]);
  });

  it("names every entry it adds to the page", async () => {
    await show();
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });
});
