import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { meter } from ".";

const markup =
  '<root aria-label="Master"><channel index="0"><indicator/><peak/></channel><channel index="1"><indicator/><peak/></channel></root>';

describe("the meter primitive", () => {
  it("has a channel for each level it holds", () => {
    const view = mount(
      meter,
      { max: 0, min: -60, value: [-12, -6] } as never,
      markup
    );
    try {
      expect(view.state.channelCount).toBe(2);
    } finally {
      view.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(meter, { max: 0, min: -60, value: [-12, -6] } as never, markup);
  });
});
