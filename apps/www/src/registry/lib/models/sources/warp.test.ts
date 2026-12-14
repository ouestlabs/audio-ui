import { describe, expect, it } from "bun:test";
import { autoWarp } from "@/engine/analysis";
import { createSequence } from "../sequence";
import {
  type AudioSource,
  createSources,
  secondsOf,
  tempoOfWarp,
  warpMarkersOf,
} from ".";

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

describe("a sound's warp markers (CLP-032)", () => {
  const setup = () => {
    const sequence = createSequence(
      { id: "s", kind: "clips", label: "S", length: 32, step: 1 },
      {}
    );
    // Eight seconds at 120 BPM: sixteen beats.
    const sources = createSources({ initial: [sound(8)], sequence });
    const now = () => sources.source("loop") as AudioSource;
    return { now, sources };
  };

  it("pins a second of the sound on a beat, the sound either side stretching and its end on its beat", () => {
    const { now, sources } = setup();
    expect(sources.pin("loop", 2.2, 4).ok).toBe(true);
    expect(warpMarkersOf(now())).toEqual([
      { beat: 4, second: expect.closeTo(2.2, 6) },
    ]);
    expect(now().tempo).toBeCloseTo((4 * 60) / 2.2);
    expect(secondsOf(now(), 16)).toBeCloseTo(8);
    // Moved back to where the beat was, the sound plays at 120 again, the marker kept.
    expect(sources.pin("loop", 2, 4).ok).toBe(true);
    expect([now().tempo, now().tempi?.[0]?.bpm]).toEqual([
      expect.closeTo(120, 6),
      expect.closeTo(120, 6),
    ]);
  });

  it("keeps the other markers on their beats, and takes one away", () => {
    const { now, sources } = setup();
    sources.pin("loop", 2, 4);
    sources.pin("loop", 4.5, 8);
    sources.pin("loop", 2.5, 4);
    expect(secondsOf(now(), 8)).toBeCloseTo(4.5);
    expect(secondsOf(now(), 4)).toBeCloseTo(2.5);
    expect(sources.unpin("loop", 4).ok).toBe(true);
    expect(warpMarkersOf(now()).map(({ beat }) => beat)).toEqual([8]);
    expect(secondsOf(now(), 8)).toBeCloseTo(4.5);
    expect(
      sources.agent.call("unpin", ["loop", 8], {
        reason: "call",
        source: "agent",
      }).ok
    ).toBe(true);
    expect([now().tempo, now().tempi]).toEqual([
      expect.closeTo(120, 6),
      undefined,
    ]);
  });

  it("refuses a marker past the one beside it, the sound's end, or none to take away", () => {
    const { sources } = setup();
    sources.pin("loop", 4, 8);
    expect(sources.pin("loop", 5, 4).ok).toBe(false);
    expect(sources.pin("loop", 9, 12).ok).toBe(false);
    expect(sources.pin("loop", 0, 4).ok).toBe(false);
    expect(sources.unpin("loop", 3).ok).toBe(false);
  });
});
