import { describe, expect, it } from "bun:test";
import { createSource } from "@/components/audio-ui/primitive";
import { createModelAgent } from "@/models/agent";
import {
  createSignal,
  readLevels,
  readPitch,
  readSpectrum,
} from "@/models/signal";

describe("Signal, as an agent reads it", () => {
  it("reads levels in dB, as they are when it asks", () => {
    const source = createSource({ levels: [-9, -14], peaks: [-6, -10] });
    const master = createSignal({
      id: "master",
      kind: "levels",
      label: "Master",
      read: readLevels(),
      source,
    });
    const agent = createModelAgent();
    agent.register(master);
    source.set({ levels: [-3.04, -20], peaks: [-1, -12] });
    expect(agent.snapshot()).toStrictEqual([
      {
        actions: [],
        component: "signal",
        kind: "levels",
        label: "Master",
        levels: { left: "-3 dB", right: "-20 dB" },
        peaks: { left: "-1 dB", right: "-12 dB" },
        ref: "master",
        unit: "dBFS",
      },
    ]);
  });

  it("takes no action, and says so", async () => {
    const agent = createModelAgent();
    agent.register(
      createSignal({
        id: "tuner",
        kind: "pitch",
        label: "Tuner",
        read: readPitch,
        source: createSource<number | null>(440),
      })
    );
    const result = await agent.act({
      steps: [{ action: "set", args: [1], ref: "Tuner" }],
    });
    expect(result.error?.message).toBe(
      "Tuner (tuner) is a reading: it takes no action. Read it in the snapshot."
    );
  });

  it("reads a pitch as a note, cents and Hz", () => {
    expect(readPitch(446)).toStrictEqual({ cents: 23, hz: 446, note: "A4" });
    expect(readPitch(null)).toStrictEqual({ note: null });
  });

  it("sums a spectrum up as its loudest frequency and octave bands", () => {
    const bins = new Array(1024).fill(-90);
    bins[47] = -6;
    const reading = readSpectrum(48_000)(bins);
    expect(reading.loudest).toBe("1102 Hz");
    expect(Object.keys(reading.bands as object)).toHaveLength(9);
  });
});
