import { describe, expect, it } from "bun:test";
import { createToneInput } from "@/lab/experiments/arrangement/record-input";

describe("the sound made in code", () => {
  it("plays a note on each beat of the transport, each coming as late as the latency it tells", async () => {
    // A transport playing from the start at 120 BPM: two beats a second.
    const began = performance.now();
    const transport = {
      beat: () => ((performance.now() - began) / 1000) * 2,
      state: () => ({ bpm: 120 }),
    };
    const stream = await createToneInput(transport).start();
    const blocks: Float32Array[] = [];
    const listened = performance.now();
    stream.listen(([block]) => {
      if (block) {
        blocks.push(block);
      }
    });
    await new Promise((resolve) => setTimeout(resolve, 900));
    stream.stop();
    expect(stream.latency).toBe(0.04);
    const samples = Float32Array.from(blocks.flatMap((block) => [...block]));
    // The first sample came at `first` seconds; a beat's note comes the latency after it: the first a little after that sample.
    const first = (listened - began) / 1000;
    const beat = Math.ceil((first - 0.04 + 0.01) * 2);
    const at = Math.round((beat / 2 + 0.04 - first) * stream.rate);
    const loudest = (from: number, to: number) =>
      Math.max(...[...samples.slice(at + from, at + to)].map(Math.abs));
    expect(at).toBeGreaterThan(60);
    expect(at + 80).toBeLessThan(samples.length);
    expect(loudest(-60, -12)).toBeLessThan(0.05);
    expect(loudest(12, 60)).toBeGreaterThan(0.5);
  });
});
