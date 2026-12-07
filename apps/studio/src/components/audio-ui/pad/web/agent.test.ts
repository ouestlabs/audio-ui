import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/web/agent";
import "./index";

const agent = createAgent();

let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  const pads = document.createElement("audio-ui-pad");
  pads.setAttribute("aria-label", "Drums");
  for (const [value, text] of [
    ["kick", "Kick"],
    ["snare", "Snare"],
  ]) {
    const item = document.createElement("audio-ui-pad-item");
    item.setAttribute("value", value);
    item.textContent = text;
    pads.append(item);
  }
  host.append(pads);
  await new Promise((resolve) => setTimeout(resolve, 100));
}

afterEach(() => {
  host?.remove();
});

describe("the pad grid as a custom element, as an agent sees it", () => {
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
