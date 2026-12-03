import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/web/agent";
import "./index";

const agent = createAgent();

let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  const meter = document.createElement("audio-ui-meter");
  meter.setAttribute("aria-label", "Master");
  Object.assign(meter, { max: 0, min: -60, value: [-12, -6] });
  host.append(meter);
  await new Promise((resolve) => setTimeout(resolve, 100));
}

afterEach(() => {
  host?.remove();
});

describe("the meter as a custom element, as an agent sees it", () => {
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
