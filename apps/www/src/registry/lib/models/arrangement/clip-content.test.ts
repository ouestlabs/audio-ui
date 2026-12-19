import { describe, expect, it } from "bun:test";
import type { Item } from "../sequence";
import { type ClipSource, keptOf } from "../sources";
import { markTurns, noteBars, soundStretches } from "./clip-content";

/** Four beats of sound at 120 bpm: two seconds, a sample a millisecond. */
const CHANNELS = [new Float32Array(2000)];
const SOUND: ClipSource = {
  channels: CHANNELS,
  id: "beat",
  kind: "audio",
  rate: 1000,
  tempo: 120,
};
const sources = {
  source: (id: string | undefined) => (id === "beat" ? SOUND : undefined),
};
const clip = (fields: Partial<Item>): Item => ({
  id: "a",
  lane: "drums",
  length: 4,
  source: "beat",
  start: 0,
  ...fields,
});

describe("soundStretches", () => {
  it("draws a sound kept in a file from its leaves", () => {
    const kept = keptOf(CHANNELS);
    const [stretch] = soundStretches(
      clip({}),
      {
        source: () => ({
          id: "beat",
          kept,
          kind: "audio",
          rate: 1000,
          tempo: 120,
        }),
      },
      [0, 4],
      10
    );
    expect(stretch).toMatchObject({
      channels: [],
      from: 0,
      leaves: kept.leaves,
      to: 2,
    });
  });

  it("draws the seconds a clip plays, from the canvas's start", () => {
    expect(soundStretches(clip({ offset: 1 }), sources, [1, 3], 10)).toEqual([
      {
        channels: CHANNELS,
        from: 1,
        left: 0,
        rate: 1000,
        reversed: false,
        to: 2,
        width: 20,
      },
    ]);
  });

  it("stops where the source ends", () => {
    const [stretch] = soundStretches(clip({ offset: 2 }), sources, [0, 4], 10);
    expect(stretch).toMatchObject({ from: 1, left: 0, to: 2, width: 20 });
  });

  it("draws a reversed clip's sound backwards, its end first", () => {
    const [stretch] = soundStretches(
      clip({ length: 2, offset: 1, reversed: true }),
      sources,
      [0, 1],
      10
    );
    // Its first beat plays the source's third backwards: seconds 1 to 1.5.
    expect(stretch).toMatchObject({
      from: 1,
      left: 0,
      reversed: true,
      to: 1.5,
      width: 10,
    });
  });

  it("draws a looped clip's sound again at each turn", () => {
    const stretches = soundStretches(
      clip({ length: 8, loop: [0, 4] }),
      sources,
      [0, 8],
      10
    );
    expect(
      stretches.map(({ from, left, to, width }) => [from, to, left, width])
    ).toEqual([
      [0, 2, 0, 40],
      [0, 2, 40, 40],
    ]);
  });

  it("marks each turn at its share of the clip, keeping its marks", () => {
    const host = document.createElement("div");
    markTurns(host, [0.25, 0.5, 0.75]);
    const first = host.firstElementChild;
    expect(
      [...host.children].map((mark) => (mark as HTMLElement).style.left)
    ).toEqual(["25%", "50%", "75%"]);
    markTurns(host, [0.5]);
    expect(host.children).toHaveLength(1);
    expect(host.firstElementChild).toBe(first);
    expect((first as HTMLElement).style.left).toBe("50%");
  });

  it("draws nothing for a clip with no sound", () => {
    expect(
      soundStretches(clip({ source: "keys" }), sources, [0, 4], 10)
    ).toEqual([]);
  });
});

describe("noteBars", () => {
  const notes = [
    { at: 0, length: 2, pitch: 60, velocity: 1 },
    { at: 2, length: 2, pitch: 64, velocity: 0.5 },
  ];

  it("spreads the notes over an octave at least, centred, from the canvas's start", () => {
    // 12 pitches, 57 to 68, rows of 10 px: 60 is the fourth from the bottom, 64 the eighth.
    expect(noteBars(notes, [1, 4], 10, 120)).toEqual([
      { height: 9, left: 0, top: 80, velocity: 1, width: 9 },
      { height: 9, left: 10, top: 40, velocity: 0.5, width: 19 },
    ]);
  });

  it("leaves out the notes outside what is drawn", () => {
    expect(noteBars(notes, [2.5, 4], 10, 120)).toHaveLength(1);
    expect(noteBars([], [0, 4], 10, 120)).toEqual([]);
  });
});
