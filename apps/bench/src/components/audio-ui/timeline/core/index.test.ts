import { describe, it } from "bun:test";
import { checkServer } from "@ui-sdk/core/testing";
import { timeline } from ".";

const options = { duration: 16 } as never;
const markup = '<root aria-label="timeline"/>';

describe("the timeline primitive", () => {
  it("renders on the server", () => {
    checkServer(timeline, options, markup);
  });
});
