import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/vue/agent";
import { type App, createApp, h } from "vue";
import { Pad, PadItem } from ".";

const agent = createAgent();

let app: App | undefined;
let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () =>
      h(Pad, { "aria-label": "Drums" }, () => [
        h(PadItem, { value: "kick" }, () => "Kick"),
        h(PadItem, { value: "snare" }, () => "Snare"),
      ]),
  });
  app.mount(host);
  await new Promise((resolve) => setTimeout(resolve, 50));
}

afterEach(() => {
  app?.unmount();
  host?.remove();
});

describe("the pad grid in Vue, as an agent sees it", () => {
  it("is one named control", async () => {
    await show();
    const entries = agent
      .snapshot()
      .filter((entry) => entry.offPage !== true && entry.label === "Drums");
    expect(entries).toHaveLength(1);
    expect(entries[0]?.component).toBe("pad");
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
