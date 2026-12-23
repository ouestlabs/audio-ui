import { describe, expect, it } from "bun:test";
import type { ParameterDescriptor } from "@/engine/device";
import { sectionsOf } from "@/registry/primitives/timeline/meter";
import { clicksBefore } from "../meter";
import type { Item } from "../sequence";
import type { AudioSource, ClipSource } from "../sources";
import {
  audioClipsOf,
  clicksInRun,
  countInClicks,
  endOfNote,
  heardOnce,
  mixAt,
  notesHeldAt,
  notesInRun,
  notesOfTrack,
  startOf,
  timeMapOf,
} from "./playback";

/** Every track's volume and pan, then a cutoff and a switch only some tracks have. */
const PARAMETERS: readonly ParameterDescriptor[] = [
  {
    default: 0,
    id: "volume",
    label: "Volume",
    max: 6,
    min: -70,
    step: 0.1,
    unit: "dB",
  },
  {
    anchor: 0,
    default: 0,
    id: "pan",
    label: "Pan",
    max: 50,
    min: -50,
    step: 1,
  },
];
const CUTOFF: ParameterDescriptor = {
  default: 20_000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
};
const ROOM: ParameterDescriptor = {
  default: false,
  id: "room",
  kind: "toggle",
  label: "Room",
};

/** Thirty-two beats of sound at 120 BPM, a thousand samples a second: sixteen seconds. */
const SOUND: AudioSource = {
  channels: [new Float32Array(16_000)],
  id: "beat",
  kind: "audio",
  rate: 1000,
  tempo: 120,
};
const sourceOf = (id: string | undefined): ClipSource | undefined =>
  id === "beat" ? SOUND : undefined;

const clip = (item: Partial<Item>): Item => ({
  id: "clip",
  lane: "drums",
  length: 4,
  source: "beat",
  start: 0,
  ...item,
});

const at120 = timeMapOf(120);

describe("the clips a track plays", () => {
  it("places a clip in seconds, from where its source starts, with its fade, its sound as it was made at the song's tempo", () => {
    const [heard] = audioClipsOf(
      [clip({ fadeIn: 1, length: 24, offset: 2, start: 8 })],
      "drums",
      sourceOf,
      at120
    );
    expect(heard?.source).toBe(SOUND);
    expect(heard?.clip).toEqual({
      reversed: false,
      sourceLength: 16,
      value: {
        fadeIn: 0.5,
        fadeInShape: undefined,
        fadeOut: 0,
        fadeOutShape: undefined,
        length: 12,
        offset: 1,
        start: 4,
      },
    });
  });

  it("plays a clip at its own gain, in dB, and leaves none out at 0", () => {
    const [louder] = audioClipsOf(
      [clip({ gain: -6 })],
      "drums",
      sourceOf,
      at120
    );
    expect(louder?.clip.gain).toBe(-6);
    const [plain] = audioClipsOf([clip({})], "drums", sourceOf, at120);
    expect(plain?.clip.gain).toBeUndefined();
  });

  it("mirrors a reversed clip: the end of its stretch heard first", () => {
    const [heard] = audioClipsOf(
      [clip({ length: 4, offset: 2, reversed: true, start: 0 })],
      "drums",
      sourceOf,
      at120
    );
    // Own time runs back from the sound's end: the stretch [1 s, 3 s] starts at 3 s, 13 s from the end.
    expect(heard?.clip.reversed).toBe(true);
    expect(heard?.clip.value.offset).toBe(13);
  });

  it("stretches a sound made at another tempo to the song's, and through its tempo changes", () => {
    const [slow] = audioClipsOf(
      [clip({ length: 4, start: 4 })],
      "drums",
      sourceOf,
      timeMapOf(60)
    );
    expect(slow?.clip.value).toMatchObject({ length: 4, offset: 0, start: 4 });
    expect(slow?.clip.warp).toEqual([
      { source: 0, target: 0 },
      { source: 16, target: 32 },
    ]);
    const [changing] = audioClipsOf(
      [clip({ length: 16, start: 0 })],
      "drums",
      sourceOf,
      timeMapOf(120, [{ at: 8, bpm: 60 }])
    );
    // Eight beats at 120 BPM, four seconds, then a second a beat.
    expect(changing?.clip.value).toMatchObject({ length: 12, start: 0 });
    expect(changing?.clip.warp).toEqual([
      { source: 0, target: 0 },
      { source: 4, target: 4 },
      { source: 16, target: 28 },
    ]);
  });

  it("fades both clips of a crossfade over it, and plays nothing of a deactivated clip or one of another track", () => {
    const heard = audioClipsOf(
      [
        clip({ id: "a", length: 8, start: 0 }),
        clip({ crossfade: 2, id: "b", length: 8, offset: 6, start: 6 }),
        clip({ id: "off", muted: true, start: 20 }),
        clip({ id: "bass", lane: "bass", start: 20 }),
      ],
      "drums",
      sourceOf,
      at120
    );
    expect(heard.map(({ clip: each }) => each.value)).toMatchObject([
      { fadeIn: 0, fadeOut: 1, start: 0 },
      { fadeIn: 1, fadeOut: 0, start: 3 },
    ]);
  });
});

describe("the notes a track plays", () => {
  it("puts each clip's notes where it is, none of a deactivated clip, in the order they start", () => {
    const notes = notesOfTrack(
      [
        clip({ id: "late", lane: "keys", start: 8 }),
        clip({ id: "early", lane: "keys", start: 0 }),
        clip({ id: "off", lane: "keys", muted: true, start: 4 }),
      ],
      "keys",
      {
        notesOf: (item) => [
          {
            at: 1,
            length: 2,
            pitch: item.id === "late" ? 64 : 60,
            velocity: 0.5,
          },
        ],
      }
    );
    expect(notes).toEqual([
      { end: 3, pitch: 60, start: 1, velocity: 0.5 },
      { end: 11, pitch: 64, start: 9, velocity: 0.5 },
    ]);
  });

  it("plays a transposed clip's notes that far up or down, held in the MIDI range", () => {
    const notesOf = () => [
      { at: 0, length: 1, pitch: 60, velocity: 0.5 },
      { at: 1, length: 1, pitch: 125, velocity: 0.5 },
    ];
    const notes = notesOfTrack([clip({ lane: "keys", transpose: 5 })], "keys", {
      notesOf,
    });
    expect(notes.map((note) => note.pitch)).toEqual([65, 127]);
  });

  it("plays a swung clip's notes on its off-beats late, on the song's grid, by up to a third of a step", () => {
    const notesOf = () => [
      { at: 0, length: 0.25, pitch: 60, velocity: 0.5 },
      { at: 0.25, length: 0.25, pitch: 62, velocity: 0.5 },
      { at: 0.5, length: 0.5, pitch: 64, velocity: 0.5 },
    ];
    const swung = notesOfTrack(
      [clip({ lane: "keys", start: 4, swing: 100 })],
      "keys",
      { notesOf }
    );
    expect(swung.map((note) => note.start)).toEqual([4, 4.25 + 0.25 / 3, 4.5]);
    expect(swung[0]?.end).toBeCloseTo(4.25 + 0.25 / 3, 9);
    // By eighths, the second eighth moves and the sixteenth between stays put.
    const eighths = notesOfTrack(
      [clip({ lane: "keys", swing: 100, swingStep: 0.5 })],
      "keys",
      { notesOf }
    );
    expect(eighths[2]?.start).toBeCloseTo(0.5 + 0.5 / 3, 9);
  });

  it("plays no deactivated note, and says how likely each one plays and how far its velocity strays", () => {
    const notes = notesOfTrack([clip({ lane: "keys" })], "keys", {
      notesOf: () => [
        { at: 0, length: 1, muted: true, pitch: 60, velocity: 0.5 },
        {
          at: 1,
          chance: 0.5,
          deviation: -0.25,
          length: 1,
          pitch: 62,
          velocity: 0.5,
        },
      ],
    });
    expect(notes).toEqual([
      {
        chance: 0.5,
        deviation: -0.25,
        end: 2,
        pitch: 62,
        start: 1,
        velocity: 0.5,
      },
    ]);
  });

  it("plays a note this time round as its chance and its deviation say", () => {
    /** The rolls of the dice, in turn. */
    const rolls =
      (...values: number[]) =>
      () =>
        values.shift() ?? 0;
    const note = {
      chance: 0.5,
      deviation: -0.4,
      end: 1,
      pitch: 60,
      start: 0,
      velocity: 0.3,
    };
    // Its chance not met: not heard this time.
    expect(heardOnce(note, rolls(0.5))).toBeNull();
    // Met: its velocity strays down by up to its deviation, held at 0.
    expect(heardOnce(note, rolls(0.25, 0.5))?.velocity).toBeCloseTo(0.1);
    expect(heardOnce(note, rolls(0.1, 0.99))?.velocity).toBe(0);
    // A note that always plays as it is rolls nothing.
    const plain = { end: 1, pitch: 60, start: 0, velocity: 0.3 };
    let rolled = 0;
    expect(
      heardOnce(plain, () => {
        rolled += 1;
        return 0;
      })
    ).toBe(plain);
    expect(rolled).toBe(0);
  });
});

describe("how a track is heard", () => {
  const points: Record<string, Item[]> = {
    "bass/volume": [
      { id: "v1", lane: "bass/volume", length: 0, start: 0, value: -6 },
    ],
    "keys/cutoff": [
      { id: "c1", lane: "keys/cutoff", length: 0, start: 0, value: 400 },
      { id: "c2", lane: "keys/cutoff", length: 0, start: 4, value: 400 },
    ],
    "keys/pan": [
      { id: "p1", lane: "keys/pan", length: 0, start: 0, value: 25 },
    ],
  };
  const pointsOf = (lane: string) => points[lane] ?? [];

  it("is its volume as a gain, nothing when it is not heard, its pan from -1 to 1 and its own parameters as automated", () => {
    expect(
      mixAt({ id: "bass" }, PARAMETERS, pointsOf, true, 2).gain
    ).toBeCloseTo(0.501, 3);
    expect(mixAt({ id: "bass" }, PARAMETERS, pointsOf, false, 2).gain).toBe(0);
    expect(
      mixAt({ id: "keys" }, [...PARAMETERS, CUTOFF], pointsOf, true, 2)
    ).toEqual({ cutoff: 400, gain: 1, pan: 0.5 });
    expect(
      mixAt({ id: "drums" }, [...PARAMETERS, ROOM], pointsOf, true, 2)
    ).toEqual({ gain: 1, pan: 0, room: 0 });
  });

  it("is where the track holds a parameter with no line, its line where there is one", () => {
    const held = { id: "drums", values: { pan: -25, volume: -6 } };
    const mix = mixAt(held, PARAMETERS, pointsOf, true, 2);
    expect(mix.gain).toBeCloseTo(0.501, 3);
    expect(mix.pan).toBe(-0.5);
    // The keys' pan has a line: what the track holds waits under it.
    expect(
      mixAt({ id: "keys", values: { pan: -50 } }, PARAMETERS, pointsOf, true, 2)
        .pan
    ).toBe(0.5);
  });

  it("plays a value played by hand in place of its line", () => {
    const hand = (lane: string) => (lane === "keys/cutoff" ? 1000 : undefined);
    expect(
      mixAt({ id: "keys" }, [...PARAMETERS, CUTOFF], pointsOf, true, 2, hand)
    ).toEqual({ cutoff: 1000, gain: 1, pan: 0.5 });
  });
});

describe("the clock's schedule", () => {
  it("a play started inside a note finds it, and not one that begins or ends there", () => {
    const note = (start: number, end: number) => ({
      end,
      pitch: 60,
      start,
      velocity: 1,
    });
    const held = note(0, 4);
    expect(notesHeldAt([held, note(1, 2), note(2, 3), note(3, 4)], 2)).toEqual([
      held,
    ]);
    // Held past the loop's end it stops there, unless it began after it.
    expect(endOfNote(held, 3)).toBe(3);
    expect(endOfNote(held, 6)).toBe(4);
    expect(endOfNote(note(5, 8), 3)).toBe(8);
  });

  const notes = [
    { end: 2, pitch: 60, start: 1, velocity: 1 },
    { end: 6, pitch: 62, start: 3, velocity: 1 },
    { end: 9, pitch: 64, start: 8, velocity: 1 },
  ];

  it("plays the notes that start in a stretch of the clock, each when its beat comes, one held past the loop's end stopped there", () => {
    // From beat 2 (1 s) for 2 s, beginning at 10 s of the clock, the loop ending at beat 4.
    expect(notesInRun(notes, { at: 1, length: 2, when: 10 }, at120, 4)).toEqual(
      [{ note: notes[1], start: 10.5, stop: 11 }]
    );
    expect(notesInRun(notes, { at: 0, length: 1, when: 0 }, at120)).toEqual([
      { note: notes[0], start: 0.5, stop: 1 },
    ]);
  });

  it("starts at the first frame a note due before it, as a play's lead steps over one, and stops it where it would have", () => {
    // A play from beat 1 (0.5 s) whose lead is 0.1 s: that stretch is due 0.1 s before the first frame, at 10 s of the clock.
    expect(
      notesInRun(
        notes,
        { at: 0.5, length: 0.1, when: 9.9 },
        at120,
        undefined,
        10
      )
    ).toEqual([{ note: notes[0], start: 10, stop: 10.4 }]);
    // A note over before the first frame comes ends as it begins.
    expect(
      notesInRun(
        [{ end: 1.1, pitch: 60, start: 1, velocity: 1 }],
        { at: 0.5, length: 0.1, when: 9.9 },
        at120,
        undefined,
        10
      )
    ).toEqual([
      {
        note: { end: 1.1, pitch: 60, start: 1, velocity: 1 },
        start: 10,
        stop: 10,
      },
    ]);
  });

  it("starts ahead of the playhead, round the loop when that passes its end", () => {
    const loop = { end: 4, on: true, start: 2 };
    expect(startOf(at120, 1, loop, 0.25)).toBe(0.75);
    // Beat 3.8 is 1.9 s, 0.25 s on is past the loop's end (2 s): 1 s + 0.15 s.
    expect(startOf(at120, 3.8, loop, 0.25)).toBeCloseTo(1.15, 9);
    expect(startOf(at120, 3.8, { ...loop, on: false }, 0.25)).toBeCloseTo(
      2.15,
      9
    );
    // Past the loop's end it plays on.
    expect(startOf(at120, 6, loop, 0)).toBe(3);
  });

  it("clicks each beat of the signature it is in, the first of each bar accented", () => {
    // Two bars of 4/4, then 6/8 from beat 8: a beat is an eighth there, six to a bar.
    const sections = sectionsOf({ beatUnit: 4, beatsPerBar: 4 }, [
      { at: 8, beatUnit: 8, beatsPerBar: 6 },
    ]);
    // From beat 3 (1.5 s) for 3 s, beginning at 10 s of the clock: beats 3 to 9.
    expect(
      clicksInRun(sections, { at: 1.5, length: 3, when: 10 }, at120)
    ).toEqual([
      { accent: false, at: 10 },
      { accent: true, at: 10.5 },
      { accent: false, at: 11 },
      { accent: false, at: 11.5 },
      { accent: false, at: 12 },
      { accent: true, at: 12.5 },
      { accent: false, at: 12.75 },
    ]);
    // A click at the end of a stretch is the next stretch's.
    expect(
      clicksInRun(sections, { at: 0, length: 0.5, when: 0 }, at120)
    ).toEqual([{ accent: true, at: 0 }]);
    // One due before the first frame (10 s), as a play's lead steps over it, clicks then.
    expect(
      clicksInRun(sections, { at: 0, length: 0.1, when: 9.9 }, at120, 10)
    ).toEqual([{ accent: true, at: 10 }]);
  });

  it("clicks a count-in before it plays, each bar's first beat accented", () => {
    // A bar of 3/4 at 120 BPM, a half second a beat; two bars of 6/8, an eighth a beat.
    expect(countInClicks({ bar: 3, beat: 1, beats: 3 }, 4, at120)).toEqual([
      { accent: true, before: 1.5 },
      { accent: false, before: 1 },
      { accent: false, before: 0.5 },
    ]);
    expect(
      countInClicks({ bar: 6, beat: 0.5, beats: 12 }, 4, at120).map(
        ({ accent, before }) => [accent, before]
      )
    ).toEqual([
      [true, 3],
      [false, 2.75],
      [false, 2.5],
      [false, 2.25],
      [false, 2],
      [false, 1.75],
      [true, 1.5],
      [false, 1.25],
      [false, 1],
      [false, 0.75],
      [false, 0.5],
      [false, 0.25],
    ]);
  });

  it("counts the metronome's beats through each signature, where its needle stands", () => {
    const sections = sectionsOf({ beatUnit: 4, beatsPerBar: 4 }, [
      { at: 8, beatUnit: 8, beatsPerBar: 6 },
    ]);
    expect(clicksBefore(sections, 3)).toBe(3);
    // Eight quarters, then eighths: beat 9.25 is eight and two and a half eighths.
    expect(clicksBefore(sections, 9.25)).toBe(10.5);
  });
});
