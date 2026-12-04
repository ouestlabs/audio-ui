import { describe, expect, it } from "bun:test";
import { arrangementPictureOf } from "@/models/arrangement/picture";
import { timeMapOf } from "@/models/arrangement/playback";
import type { Item } from "@/models/sequence";
import type { AudioSource, ClipSource } from "@/models/sources";

/** Thirty-two beats of sound at 120 BPM, a thousand samples a second: silent for eight seconds, then at half of full scale. */
const SOUND: AudioSource = {
  channels: [
    Float32Array.from({ length: 16_000 }, (_, i) => (i < 8000 ? 0 : 0.5)),
  ],
  id: "beat",
  kind: "audio",
  rate: 1000,
  tempo: 120,
};

const sources = {
  notesOf: (item: Item) =>
    item.lane === "keys"
      ? [{ at: 0, length: 2, pitch: 60, velocity: 0.5 }]
      : [],
  source: (id: string | undefined): ClipSource | undefined =>
    id === "beat" ? SOUND : undefined,
};

const TRACKS = [
  { id: "drums", kind: "audio" as const, name: "Drums" },
  { id: "keys", kind: "midi" as const, name: "Keys" },
];

const clip = (item: Partial<Item>): Item => ({
  id: "clip",
  lane: "drums",
  length: 32,
  name: "Beat",
  source: "beat",
  start: 0,
  ...item,
});

const picture = (items: Item[], bpm = 120, heard = () => true) =>
  arrangementPictureOf({
    heard,
    items,
    nameOf: (beats) => String(beats),
    sources,
    time: timeMapOf(bpm),
    tracks: TRACKS,
    window: [0, 32],
  });

const QUIET_THEN_LOUD = `${"0".repeat(32)}${"5".repeat(32)}`;

describe("the arrangement's picture", () => {
  it("reads each audio track's sound across the window, a digit a column, with its clips by name and span", () => {
    const read = picture([clip({})]);
    expect(read.columns).toBe(64);
    expect(read.range).toBe("0 to 32");
    expect(read.rows[0]).toEqual({
      clips: ["Beat 0 to 32"],
      heard: true,
      kind: "audio",
      name: "Drums",
      peaks: QUIET_THEN_LOUD,
    });
  });

  it("reads a reversed clip backwards, and a sound stretched to the song's tempo where it is heard", () => {
    expect(picture([clip({ reversed: true })]).rows[0]?.peaks).toBe(
      `${"5".repeat(32)}${"0".repeat(32)}`
    );
    // At 60 BPM the sound is stretched over thirty-two seconds: its loud half still starts at beat 16.
    expect(picture([clip({})], 60).rows[0]?.peaks).toBe(QUIET_THEN_LOUD);
  });

  it("says a deactivated clip, silent, and whether a track is heard", () => {
    const read = picture([clip({ muted: true })], 120, () => false);
    expect(read.rows[0]).toMatchObject({
      clips: ["Beat 0 to 32 (off)"],
      heard: false,
      peaks: "0".repeat(64),
    });
  });

  it("reads the take a track auditions in place of its lane, by name", () => {
    const read = arrangementPictureOf({
      heard: () => true,
      items: [
        clip({}),
        clip({ id: "take", lane: "take-1", length: 16, name: "Drums take" }),
      ],
      nameOf: (beats) => String(beats),
      sources,
      time: timeMapOf(120),
      tracks: [
        {
          audition: "take-1",
          id: "drums",
          kind: "audio",
          name: "Drums",
          takes: [{ id: "take-1", name: "Take 1" }],
        },
      ],
      window: [0, 32],
    });
    expect(read.rows[0]).toMatchObject({
      audition: "Take 1",
      clips: ["Drums take 0 to 16"],
    });
  });

  it("reads a MIDI track's notes and their velocities", () => {
    const read = picture([clip({ id: "chords", lane: "keys", start: 4 })]);
    expect(read.rows[1]).toEqual({
      clips: ["Beat 4 to 36"],
      heard: true,
      kind: "midi",
      name: "Keys",
      notes: ["C4 4 to 6"],
      peaks: `${"0".repeat(8)}${"5".repeat(4)}${"0".repeat(52)}`,
    });
  });
});
