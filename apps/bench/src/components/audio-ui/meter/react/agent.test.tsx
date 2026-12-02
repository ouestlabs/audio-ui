import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Meter } from ".";

const agent = createAgent();

afterEach(cleanup);

const master = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Master");

describe("the meter, as an agent sees it", () => {
  it("is one named control that shows a level and takes no action", () => {
    render(<Meter aria-label="Master" max={0} min={-60} value={[-12, -6]} />);
    expect(master()).toMatchObject({ actions: [], component: "meter" });
  });

  it("is named, whatever it is given", () => {
    render(<Meter aria-label="Master" max={0} min={-60} value={[-12]} />);
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });
});
