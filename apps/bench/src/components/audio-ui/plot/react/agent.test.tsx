import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Plot } from ".";

const agent = createAgent();

afterEach(cleanup);

const filter = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Filter");

function Filter() {
  return (
    <Plot.Root aria-label="Filter">
      <Plot.Handle aria-label="Cutoff" handle="cutoff" />
    </Plot.Root>
  );
}

describe("the plot, as an agent sees it", () => {
  it("is one named control", () => {
    render(<Filter />);
    expect(filter()?.component).toBe("plot");
  });

  it("names every entry it adds to the page", () => {
    render(<Filter />);
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });

  // The plot has no `agent` key and its handles have no action to move them: only `reset`, which takes an event an agent has none of.
  it.failing("lets an agent move a handle", () => {
    render(<Filter />);
    const moves = (filter()?.actions ?? []).filter(
      (action) => action !== "reset"
    );
    expect(moves.length).toBeGreaterThan(0);
  });
});
