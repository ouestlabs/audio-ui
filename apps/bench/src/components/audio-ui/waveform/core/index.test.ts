import { describe, it } from "bun:test";
import { checkServer } from "@ui-sdk/core/testing";
import { waveform } from ".";

const options = { duration: 16 } as never;
const markup = '<root aria-label="waveform"/>';

describe("the waveform primitive", () => {
  it("renders on the server", () => {
    checkServer(waveform, options, markup);
  });
});
