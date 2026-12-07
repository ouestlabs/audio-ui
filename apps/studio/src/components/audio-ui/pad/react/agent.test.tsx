import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Pad, PadItem } from ".";

const agent = createAgent();

afterEach(cleanup);

function Drums() {
  return (
    <Pad aria-label="Drums">
      <PadItem value="kick">Kick</PadItem>
      <PadItem value="snare">Snare</PadItem>
    </Pad>
  );
}

describe("the pad grid, as an agent sees it", () => {
  it("is one named control", () => {
    render(<Drums />);
    const entries = agent
      .snapshot()
      .filter((entry) => entry.offPage !== true && entry.label === "Drums");
    expect(entries).toHaveLength(1);
    expect(entries[0]?.component).toBe("pad");
  });

  it("names every entry it adds to the page", () => {
    render(<Drums />);
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });
});
