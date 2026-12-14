import { describe, expect, it } from "bun:test";
import { autoWarp } from "@/engine/analysis";
import { createSequence } from "../sequence";
import { type AudioSource, createSources, secondsOf, tempoOfWarp } from ".";

const RATE = 1000;
/** A sound of `seconds` at `tempo`, its samples silent. */
const sound = (seconds: number, tempo = 120): AudioSource => ({
  channels: [new Float32Array(seconds * RATE)],
  id: "loop",
  kind: "audio",
  rate: RATE,
  tempo,
});

describe("a sound's tempo (CLP-019)", () => {
  it("is the loop's a warp says, its beats then the song's", () => {
    // Two bars at 100 BPM, dropped in a song at 120: autoWarp reads it as that loop.
    const warp = autoWarp({
      duration: 4.8,
      estimate: { bpm: 100, confidence: 1, firstBeat: 0 },
      tempo: 120,
    });
    expect(warp).not.toBeNull();
    const read = tempoOfWarp(warp?.warp ?? [], 120);
    expect(read.tempo).toBeCloseTo(100);
    expect(read.offset).toBe(0);
    expect(read.tempi).toBeUndefined();
    // Its eight beats last the sound's 4.8 seconds.
    expect(secondsOf({ ...sound(4.8), ...read }, 8)).toBeCloseTo(4.8);
  });

  it("follows each stretch between markers, and starts on the first", () => {
    // The first beat half a second in, the first bar at 100 BPM, the second at 120.
    const read = tempoOfWarp(
      [
        { source: 0.5, target: 0 },
        { source: 2.9, target: 2 },
        { source: 4.9, target: 4 },
      ],
      120
    );
    expect(read.tempo).toBeCloseTo(100);
    expect(read.offset).toBeCloseTo(0.8333, 3);
    expect(read.tempi?.[0]?.bpm).toBeCloseTo(120);
    const played = { ...sound(5), ...read };
    // Its beats from the first marker: bar 2 starts 4 beats on, at 2.9 s.
    expect(secondsOf(played, read.offset + 4)).toBeCloseTo(2.9);
    expect(secondsOf(played, read.offset + 8)).toBeCloseTo(4.9);
  });

  it("is set by hand, its tempo changes with it, one step", () => {
    const sequence = createSequence(
      { id: "s", kind: "clips", label: "S", length: 16, step: 1 },
      {}
    );
    const sources = createSources({
      initial: [{ ...sound(4), tempi: [{ at: 4, bpm: 60 }] }],
      sequence,
    });
    expect(sources.tempo("loop", 60).ok).toBe(true);
    const now = sources.source("loop") as AudioSource;
    expect([now.tempo, now.tempi]).toEqual([60, [{ at: 2, bpm: 30 }]]);
    expect(sources.tempo("loop", 5).ok).toBe(false);
    expect(
      sources.agent.call("tempo", ["loop", 90], {
        reason: "agent",
        source: "agent",
      }).ok
    ).toBe(true);
  });
});
