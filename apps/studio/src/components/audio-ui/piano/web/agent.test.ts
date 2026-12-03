import { afterEach, describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/web/agent";
import "./index";

const agent = createAgent();

let host: HTMLElement | undefined;

async function show() {
  host = document.createElement("div");
  document.body.append(host);
  const piano = document.createElement("audio-ui-piano");
  piano.setAttribute("aria-label", "Keys");
  host.append(piano);
  await new Promise((resolve) => setTimeout(resolve, 100));
}

afterEach(() => {
  host?.remove();
});

describe("the piano as a custom element, as an agent sees it", () => {
  it("is one named control", async () => {
    await show();
    const entries = agent
      .snapshot()
      .filter((entry) => entry.offPage !== true && entry.label === "Keys");
    expect(entries).toHaveLength(1);
    expect(entries[0]?.component).toBe("piano");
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
