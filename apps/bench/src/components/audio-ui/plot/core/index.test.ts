import { describe, it } from "bun:test";
import { checkServer } from "@ui-sdk/core/testing";
import { plot } from ".";

const options = { duration: 16 } as never;
const markup = '<root aria-label="plot"/>';

describe("the plot primitive", () => {
  it("renders on the server", () => {
    checkServer(plot, options, markup);
  });
});
