import { describe, expect, test } from "bun:test";
import { createModelHistory } from "../history";
import { createSequence, type Item } from "../sequence";
import {
  type AudioSource,
  type ClipSource,
  channelCountOf,
  createSources,
  framesOf,
  holdKinds,
  keepIn,
  keptOf,
  LEAF,
  leavesOf,
  lengthOf,
  loopTurns,
  notesIn,
  peakIn,
  playedIn,
  sourcePlaceIn,
} from ".";

const clip = (fields: Partial<Item>): Item => ({
  id: "a",
  lane: "keys",
  length: 4,
  start: 0,
  ...fields,
});

describe("playedIn", () => {
  test("a clip plays its source from its offset", () => {
    expect(playedIn(clip({ offset: 2, source: "s" }))).toEqual([
      { at: 0, length: 4, offset: 2, reversed: false, source: "s" },
    ]);
  });

  test("a clip with no source plays its name", () => {
    expect(playedIn(clip({ name: "Beat" }))[0]?.source).toBe("Beat");
  });

  test("reversed, it plays the same stretch backwards", () => {
    expect(playedIn(clip({ offset: 2, reversed: true, source: "s" }))).toEqual([
      { at: 0, length: 4, offset: 2, reversed: true, source: "s" },
    ]);
  });

  test("joined, it plays its parts where each is, cut by its window", () => {
    const joined = clip({
      length: 3,
      offset: 1,
      parts: [
        clip({ length: 2, offset: 4, source: "x", start: 0 }),
        clip({ length: 2, source: "y", start: 2 }),
      ],
    });
    expect(playedIn(joined)).toEqual([
      { at: 0, length: 1, offset: 5, reversed: false, source: "x" },
      { at: 1, length: 2, offset: 0, reversed: false, source: "y" },
    ]);
  });

  test("joined and reversed, its parts are turned around", () => {
    const joined = clip({
      length: 4,
      parts: [
        clip({ length: 1, source: "x", start: 0 }),
        clip({ length: 3, source: "y", start: 1 }),
      ],
      reversed: true,
    });
    expect(playedIn(joined)).toEqual([
      { at: 0, length: 3, offset: 0, reversed: true, source: "y" },
      { at: 3, length: 1, offset: 0, reversed: true, source: "x" },
    ]);
  });

  test("a reversed piece cut keeps the end of its source first", () => {
    const joined = clip({
      length: 2,
      offset: 1,
      parts: [clip({ length: 4, offset: 0, reversed: true, source: "x" })],
    });
    // The part plays x from 4 down to 0; from its second beat, x from 3 down to 1.
    expect(playedIn(joined)).toEqual([
      { at: 0, length: 2, offset: 1, reversed: true, source: "x" },
    ]);
  });
});

describe("a looped clip", () => {
  test("past its loop's end plays the loop again and again", () => {
    const looped = clip({ length: 6, loop: [2, 4], offset: 2, source: "s" });
    expect(playedIn(looped)).toEqual([
      { at: 0, length: 2, offset: 2, reversed: false, source: "s" },
      { at: 2, length: 2, offset: 2, reversed: false, source: "s" },
      { at: 4, length: 2, offset: 2, reversed: false, source: "s" },
    ]);
    expect(loopTurns(looped, looped.loop)).toEqual([2, 4]);
  });

  test("cut, a piece goes on where it was in its loop, its offset counting the turns", () => {
    const piece = clip({ length: 3, loop: [2, 4], offset: 5, source: "s" });
    expect(playedIn(piece)).toEqual([
      { at: 0, length: 1, offset: 3, reversed: false, source: "s" },
      { at: 1, length: 2, offset: 2, reversed: false, source: "s" },
    ]);
    expect(loopTurns(piece, piece.loop)).toEqual([1]);
  });

  test("switched off, plays once, with no turns", () => {
    const once = clip({ length: 6, loop: null, source: "s" });
    expect(playedIn(once)).toHaveLength(1);
    expect(loopTurns(once, once.loop)).toEqual([]);
  });
});

describe("where in its source a clip plays", () => {
  test("once, from its offset, held to what it plays", () => {
    const once = clip({ offset: 2, source: "s" });
    expect(sourcePlaceIn(once, 1)).toBe(3);
    expect(sourcePlaceIn(once, -1)).toBe(2);
    expect(sourcePlaceIn(once, 9)).toBe(6);
  });

  test("looped, past the loop's end, in the loop again", () => {
    const looped = clip({ length: 6, loop: [2, 4], offset: 2, source: "s" });
    expect(sourcePlaceIn(looped, 1)).toBe(3);
    expect(sourcePlaceIn(looped, 3)).toBe(3);
    expect(sourcePlaceIn(looped, 5.5)).toBe(3.5);
    expect(sourcePlaceIn(looped, 1, null)).toBe(3);
    expect(sourcePlaceIn(looped, 5.5, null)).toBe(7.5);
  });

  test("reversed, from the end of its stretch", () => {
    const back = clip({ offset: 2, reversed: true, source: "s" });
    expect(sourcePlaceIn(back, 1)).toBe(5);
  });
});

describe("notesIn", () => {
  const notes: Item[] = [
    { id: "n1", lane: "60", length: 1, start: 0, velocity: 0.5 },
    { id: "n2", lane: "64", length: 2, start: 1 },
    { id: "n3", lane: "67", length: 1, start: 3 },
  ];

  test("the notes begun in the stretch, cut at its end", () => {
    expect(
      notesIn(notes, {
        at: 1,
        length: 2,
        offset: 1,
        reversed: false,
        source: "s",
      })
    ).toEqual([{ at: 1, length: 2, pitch: 64, velocity: 1 }]);
  });

  test("backwards, each note ends where it began", () => {
    expect(
      notesIn(notes, {
        at: 0,
        length: 4,
        offset: 0,
        reversed: true,
        source: "s",
      })
    ).toEqual([
      { at: 3, length: 1, pitch: 60, velocity: 0.5 },
      { at: 1, length: 2, pitch: 64, velocity: 1 },
      { at: 0, length: 1, pitch: 67, velocity: 1 },
    ]);
  });

  test("a note's chance, its deviation and its deactivation go with it, both ways", () => {
    const held: Item[] = [
      {
        chance: 0.5,
        deviation: -0.25,
        id: "n1",
        lane: "60",
        length: 1,
        muted: true,
        start: 0,
      },
    ];
    for (const reversed of [false, true]) {
      expect(
        notesIn(held, { at: 0, length: 4, offset: 0, reversed, source: "s" })
      ).toEqual([
        {
          at: reversed ? 3 : 0,
          chance: 0.5,
          deviation: -0.25,
          length: 1,
          muted: true,
          pitch: 60,
          velocity: 1,
        },
      ]);
    }
  });
});

const CHORDS: ClipSource = {
  id: "chords",
  kind: "midi",
  length: 8,
  notes: [
    { id: "n1", lane: "57", length: 4, start: 0, velocity: 0.8 },
    { id: "n2", lane: "60", length: 4, start: 4 },
  ],
};
const BEAT: ClipSource = {
  channels: [new Float32Array(44_100)],
  id: "beat",
  kind: "audio",
  rate: 44_100,
  tempo: 120,
};

const arrangement = () =>
  createSequence(
    {
      id: "arrangement",
      kind: "clips",
      label: "Arrangement",
      lanes: [
        { id: "drums", label: "Drums" },
        { id: "keys", label: "Keys" },
      ],
      length: 32,
      step: 0.25,
    },
    {
      items: [
        { id: "beat", lane: "drums", length: 2, source: "beat", start: 0 },
        { id: "one", lane: "keys", length: 8, source: "chords", start: 0 },
        { id: "two", lane: "keys", length: 4, source: "chords", start: 8 },
      ],
    }
  );

describe("createSources", () => {
  test("a source's length in beats, a sound's at its tempo", () => {
    expect(lengthOf(BEAT)).toBe(2);
    expect(lengthOf(CHORDS)).toBe(8);
  });

  test("a clip's kind and its notes, in its own time", () => {
    const sequence = arrangement();
    const sources = createSources({ initial: [BEAT, CHORDS], sequence });
    const [beat, one] = sequence.get();
    expect(beat && sources.kindOf(beat)).toBe("audio");
    expect(one && sources.notesOf(one)).toEqual([
      { at: 0, length: 4, pitch: 57, velocity: 0.8 },
      { at: 4, length: 4, pitch: 60, velocity: 1 },
    ]);
    expect(sources.kindOf(clip({ source: "nothing" }))).toBeUndefined();
  });

  test("a MIDI clip loops its whole source unless it says otherwise; a sound only when it is looped", () => {
    const sequence = arrangement();
    const sources = createSources({ initial: [BEAT, CHORDS], sequence });
    const [beat] = sequence.get();
    expect(beat && sources.loopOf(beat)).toBeUndefined();
    const longer = clip({ length: 16, source: "chords" });
    expect(sources.loopOf(longer)).toEqual([0, 8]);
    expect(
      sources.notesOf(longer).map((note) => [note.at, note.pitch])
    ).toEqual([
      [0, 57],
      [4, 60],
      [8, 57],
      [12, 60],
    ]);
    expect(sources.notesOf({ ...longer, loop: null })).toHaveLength(2);
    expect(beat && sources.loopOf({ ...beat, loop: [0, 1] })).toEqual([0, 1]);
  });

  test("a clip's edges reach as far as its source while it plays once, and anywhere while it loops", () => {
    const sequence = arrangement();
    const sources = createSources({ initial: [BEAT, CHORDS], sequence });
    const [beat, one] = sequence.get();
    expect(beat && sources.reachOf(beat)).toBe(2);
    expect(beat && sources.reachOf({ ...beat, loop: [0, 1] })).toBeUndefined();
    expect(one && sources.reachOf(one)).toBeUndefined();
    expect(one && sources.reachOf({ ...one, loop: null })).toBe(8);
    expect(sources.reachOf(clip({ source: "nothing" }))).toBeUndefined();
  });

  test("own copies a shared source for one clip, in one step", () => {
    const sequence = arrangement();
    const history = createModelHistory();
    const sources = createSources({
      batch: history.batch,
      initial: [BEAT, CHORDS],
      sequence,
    });
    history.track(sequence);
    history.track(sources);
    expect(sources.own("two")).toMatchObject({ ok: true, source: "chords-2" });
    expect(sequence.get().find((item) => item.id === "two")?.source).toBe(
      "chords-2"
    );
    expect(sources.source("chords-2")).toMatchObject({ kind: "midi" });
    // Alone on its source now: owning it again copies nothing.
    expect(sources.own("two")).toMatchObject({ source: "chords-2" });
    expect(sources.get()).toHaveLength(3);
    history.undo();
    expect(sources.get()).toHaveLength(2);
    expect(sequence.get().find((item) => item.id === "two")?.source).toBe(
      "chords"
    );
  });

  test("own refuses a joined clip and a clip with no source", () => {
    const sequence = arrangement();
    const sources = createSources({ initial: [], sequence });
    expect(sources.own("one")).toMatchObject({ ok: false });
    expect(sources.own("nothing")).toMatchObject({ ok: false });
  });

  test("setNotes replaces a MIDI source's notes and refuses a sound", () => {
    const sequence = arrangement();
    const sources = createSources({ initial: [BEAT, CHORDS], sequence });
    const notes = [{ id: "x", lane: "72", length: 1, start: 0 }];
    expect(sources.setNotes("chords", notes)).toMatchObject({ ok: true });
    expect(sources.source("chords")).toMatchObject({ notes });
    expect(sources.setNotes("beat", notes)).toMatchObject({ ok: false });
  });

  test("an agent reads each source and what the clips selected play", () => {
    const sequence = arrangement();
    const sources = createSources({ initial: [BEAT, CHORDS], sequence });
    sequence.select(["one", "beat"]);
    const read = sources.agent.read();
    expect(read.sources).toEqual([
      { channels: 1, id: "beat", kind: "audio", length: "1/2", seconds: 1 },
      { id: "chords", kind: "midi", length: "8 beats", notes: 2 },
    ]);
    expect(read.selected).toEqual([
      {
        clip: "beat",
        kind: "audio",
        sound: [
          {
            from: "1.1.1",
            reversed: false,
            seconds: [0, 1],
            source: "beat",
          },
        ],
      },
      {
        clip: "one",
        kind: "midi",
        // A MIDI clip loops its whole source unless it says otherwise.
        loop: "8 beats",
        notes: [
          { length: "1/1", note: "A3", place: "1.1.1", velocity: 0.8 },
          { length: "1/1", note: "C4", place: "2.1.1", velocity: 1 },
        ],
      },
    ]);
  });
});

describe("holdKinds", () => {
  test("a clip put on a lane of the other kind is refused", () => {
    const sequence = arrangement();
    const sources = createSources({ initial: [BEAT, CHORDS], sequence });
    holdKinds(sequence, {
      clip: sources.kindOf,
      lane: (lane) => (lane === "keys" ? "midi" : "audio"),
    });
    expect(
      sequence.edit([{ fields: { lane: "drums" }, id: "one", type: "set" }])
    ).toMatchObject({
      error:
        "The change was refused: Drums is an audio track, and the clip plays notes.",
      ok: false,
    });
    expect(
      sequence.edit([
        {
          item: { lane: "keys", length: 1, source: "beat", start: 20 },
          type: "add",
        },
      ])
    ).toMatchObject({ ok: false });
    expect(
      sequence.edit([{ fields: { start: 12 }, id: "two", type: "set" }])
    ).toMatchObject({ ok: true });
    // A clip with no source goes anywhere.
    expect(
      sequence.edit([
        { item: { lane: "keys", length: 1, start: 20 }, type: "add" },
      ])
    ).toMatchObject({ ok: true });
  });
});

describe("a sound kept in a file", () => {
  const samples = Float32Array.from({ length: 600 }, (_, index) =>
    index === 300 ? -0.75 : 0.5
  );
  const kept: AudioSource = {
    id: "stem",
    kept: keptOf([samples, samples]),
    kind: "audio",
    rate: 300,
    tempo: 120,
  };

  test("its leaves sum up every 256 frames: lowest, highest, sum of squares, count", () => {
    const leaves = leavesOf(samples);
    expect(leaves.length).toBe(3 * 4);
    expect([...leaves.slice(0, 4)]).toEqual([0.5, 0.5, 0.25 * LEAF, LEAF]);
    expect(leaves[4]).toBe(-0.75);
    // The last leaf holds what is left.
    expect(leaves[11]).toBe(600 - 2 * LEAF);
  });

  test("it is as long as its samples, read from what is known of them", () => {
    expect(framesOf(kept)).toBe(600);
    expect(channelCountOf(kept)).toBe(2);
    expect(lengthOf(kept)).toBe(4);
    expect(peakIn(kept, 0, 256)).toBe(0.5);
    expect(peakIn(kept, 256, 600)).toBe(0.75);
  });

  test("its samples are read through `load`; samples given in memory take its place", async () => {
    const sequence = createSequence(
      { id: "a", kind: "clips", label: "A", lanes: [], length: 8, step: 1 },
      { items: [] }
    );
    const sources = createSources({
      initial: [kept],
      load: (source) =>
        Promise.resolve(source.id === "stem" ? [samples, samples] : null),
      sequence,
    });
    expect(await sources.samples("stem")).toEqual([samples, samples]);
    expect(await sources.samples("none")).toBeNull();
    sources.setSound("stem", { channels: [samples] });
    const now = sources.source("stem") as AudioSource;
    expect(now.channels).toEqual([samples]);
    expect(now).not.toHaveProperty("kept");
    expect(await sources.samples("stem")).toEqual([samples]);
  });

  test("keepIn puts it in place of each sound that holds its samples, the list kept when none does", () => {
    const channels = [samples, samples];
    const held: AudioSource = { ...kept, channels, kept: undefined };
    const copy: AudioSource = { ...held, id: "stem-2" };
    const other: AudioSource = { ...held, channels: [samples], id: "other" };
    const list = [held, copy, other];
    const next = keepIn(
      list,
      channels,
      kept.kept as NonNullable<AudioSource["kept"]>
    );
    expect(next.map((each) => (each as AudioSource).kept)).toEqual([
      kept.kept,
      kept.kept,
      undefined,
    ]);
    expect(next[0]).not.toHaveProperty("channels");
    expect(next[0]).toMatchObject({ id: "stem", rate: 300, tempo: 120 });
    expect(next[2]).toBe(other);
    expect(
      keepIn([other], channels, kept.kept as NonNullable<AudioSource["kept"]>)
    ).toEqual([other]);
    const none = [other];
    expect(
      keepIn(none, channels, kept.kept as NonNullable<AudioSource["kept"]>)
    ).toBe(none);
  });
});
