import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Piano } from ".";

const agent = createAgent();

afterEach(cleanup);

describe("the piano, as an agent sees it", () => {
  it("is one named control", () => {
    render(<Piano aria-label="Keys" />);
    const entries = agent
      .snapshot()
      .filter((entry) => entry.offPage !== true && entry.label === "Keys");
    expect(entries).toHaveLength(1);
    expect(entries[0]?.component).toBe("piano");
  });

  it("names every entry it adds to the page", () => {
    render(<Piano aria-label="Keys" />);
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });
});
