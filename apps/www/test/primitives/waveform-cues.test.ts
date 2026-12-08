import { describe, expect, it } from "bun:test";
import {
  fragmentAt,
  nearestCue,
  phraseAt,
} from "@/registry/primitives/waveform/cues.ts";

const cues = [1, 1.5, 2, 3.01];
const pauses = [
  [0, 1],
  [3, 4],
] as const;

describe("a sound's landmarks", () => {
  it("takes the nearest cue within reach, else none", () => {
    expect(nearestCue(1.46, cues, 0.1)).toBe(1.5);
    expect(nearestCue(1.25, cues, 0.1)).toBeNull();
    expect(nearestCue(1.76, cues, 0.3)).toBe(2);
  });

  it("takes the fragment between the cues either side", () => {
    expect(fragmentAt(1.7, 5, cues, pauses)).toStrictEqual([1.5, 2]);
    expect(fragmentAt(4.5, 5, cues, pauses)).toStrictEqual([3.01, 5]);
  });

  it("takes the pause under the click", () => {
    expect(fragmentAt(0.5, 5, cues, pauses)).toStrictEqual([0, 1]);
    expect(phraseAt(3.5, 5, cues, pauses)).toStrictEqual([3, 4]);
  });

  it("takes the whole sound between the pauses, its edges on the cues of the same place", () => {
    expect(phraseAt(1.7, 5, cues, pauses)).toStrictEqual([1, 3.01]);
  });

  it("falls back on the pauses' edges, then the whole sound", () => {
    expect(fragmentAt(2, 5, [], pauses)).toStrictEqual([1, 3]);
    expect(fragmentAt(2, 5, [], [])).toStrictEqual([0, 5]);
  });
});
