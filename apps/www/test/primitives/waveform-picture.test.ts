import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import { notesSaid, peaksOf } from "@/registry/primitives/waveform/picture.ts";

/** 100 s at 10 samples a second: silence, then full scale from 50 s. */
const half = Float32Array.from({ length: 1000 }, (_, index) =>
  index < 500 ? 0 : 1
);
const pause = () => new Promise((resolve) => setTimeout(resolve, 200));

describe("the picture an agent reads", () => {
  it("says each column's loudest as a digit, and the notes in the window", () => {
    expect(peaksOf(half, 10, [0, 100], 4)).toBe("0099");
    expect(peaksOf(half, 10, [40, 60], 4)).toBe("0099");
    expect(
      notesSaid(
        [
          { duration: 1, freq: 440, time: 2 },
          { duration: 1, freq: 220, time: 20 },
        ],
        [0, 10]
      )
    ).toEqual(["A4 2.00-3.00"]);
  });

  it("is read in the snapshot, a row a channel, and drawn again once the window stops", async () => {
    const view = mount(
      waveform,
      {
        channels: [half, new Float32Array(1000)],
        duration: 100,
        zoomable: true,
      },
      '<root aria-label="Song"><control><wave/></control></root>'
    );
    try {
      const agent = createAgent();
      const read = () =>
        agent.snapshot().find(({ label }) => label === "Song")?.picture as {
          range: number[];
          rows: { name: string; peaks: string }[];
        };
      expect(read().rows.map(({ name }) => name)).toEqual([
        "Channel 1",
        "Channel 2",
      ]);
      expect(read().rows[0]?.peaks).toBe(`${"0".repeat(32)}${"9".repeat(32)}`);
      expect(read().rows[1]?.peaks).toBe("0".repeat(64));
      await agent.act({
        steps: [{ action: "setRange", args: [[0, 40]], ref: "Song" }],
      });
      await pause();
      expect(read().range).toEqual([0, 40]);
      expect(read().rows[0]?.peaks).toBe("0".repeat(64));
    } finally {
      view.unmount();
    }
  });
});
