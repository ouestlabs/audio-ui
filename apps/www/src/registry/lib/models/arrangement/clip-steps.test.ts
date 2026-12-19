import { describe, expect, test } from "bun:test";
import { DRUM_RACK_DEVICE, newDrumRack } from "../chain/rack";
import { createModelHistory } from "../history";
import type { Selection } from "../selection";
import { createSequence } from "../sequence";
import { createSources, type MidiSource } from "../sources";
import { createTracks } from "../tracks";
import {
  freePadNote,
  insertNoteClips,
  newPatternFor,
  trackPadsOf,
  trackPatternsOf,
} from "./clip-steps";

const pattern = (id: string, name: string): MidiSource => ({
  id,
  kind: "midi",
  length: 4,
  name,
  notes: [],
});

function arrangement() {
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: [
        { id: "beats", label: "Beats" },
        { id: "keys", label: "Keys" },
      ],
      length: 32,
      step: 0.25,
    },
    {
      items: [
        { id: "b", lane: "beats", length: 4, source: "verse", start: 4 },
        { id: "a", lane: "beats", length: 4, source: "intro", start: 0 },
        { id: "c", lane: "beats", length: 4, source: "verse", start: 8 },
        { id: "k", lane: "keys", length: 4, source: "chords", start: 0 },
      ],
    }
  );
  const tracks = createTracks({
    initial: [
      {
        devices: [
          {
            device: DRUM_RACK_DEVICE,
            id: "beats-drum-rack",
            instrument: true,
            rack: newDrumRack(["kick", "snare", "hat"]),
            state: {},
          },
        ],
        id: "beats",
        kind: "sequencer",
      },
      { id: "keys", kind: "midi" },
    ],
    sequence,
  });
  const sources = createSources({
    initial: [
      pattern("intro", "Pattern 1"),
      pattern("verse", "Pattern 2"),
      pattern("chords", "Chords"),
    ],
    sequence,
  });
  return { sequence, sources, tracks };
}

describe("trackPadsOf", () => {
  test("a sequencer track's channels are its drum rack's pads, in order", () => {
    const { tracks } = arrangement();
    const pads = trackPadsOf(tracks.trackOf("beats"));
    expect(pads?.rack).toBe("beats-drum-rack");
    expect(pads?.pads.map((pad) => [pad.name, pad.pad.note])).toEqual([
      ["Kick", 36],
      ["Snare", 38],
      ["Hat", 42],
    ]);
    expect(trackPadsOf(tracks.trackOf("keys"))).toBeUndefined();
    expect(freePadNote(pads?.pads ?? [])).toBe(37);
  });
});

describe("trackPatternsOf", () => {
  test("the patterns a track's clips play, once each, as the clips first play them", () => {
    const { sequence, sources, tracks } = arrangement();
    expect(
      trackPatternsOf("beats", sequence.get(), tracks, sources).map(
        (each) => each.id
      )
    ).toEqual(["intro", "verse"]);
  });
});

describe("newPatternFor", () => {
  test("a clip given a new pattern of its own, empty, named after the next free number, one step", () => {
    const { sequence, sources, tracks } = arrangement();
    const history = createModelHistory();
    history.track(sequence);
    history.track(sources);
    const clip = sequence.get().find((item) => item.id === "c");
    if (!clip) {
      throw new Error("no clip");
    }
    const done = newPatternFor(
      clip,
      "beats",
      32,
      { batch: history.batch, sequence, sources },
      { reason: "menu", source: "pointer" }
    );
    expect(done).toEqual({ ok: true, source: "beats-pattern-3" });
    expect(sources.source("beats-pattern-3")).toMatchObject({
      length: 8,
      name: "Pattern 3",
      notes: [],
    });
    expect(sequence.get().find((item) => item.id === "c")?.source).toBe(
      "beats-pattern-3"
    );
    expect(
      trackPatternsOf("beats", sequence.get(), tracks, sources)
    ).toHaveLength(3);
    // Played by no clip now, a pattern made for the track is still among its patterns.
    sequence.edit([{ fields: { source: "verse" }, id: "c", type: "set" }]);
    expect(
      trackPatternsOf("beats", sequence.get(), tracks, sources).map(
        (each) => each.id
      )
    ).toEqual(["intro", "verse", "beats-pattern-3"]);
    history.undo();
    history.undo();
    expect(sources.source("beats-pattern-3")).toBeUndefined();
    expect(sequence.get().find((item) => item.id === "c")?.source).toBe(
      "verse"
    );
  });
});

describe("insertNoteClips", () => {
  const over = (
    range: readonly [number, number] | null,
    tracks: readonly string[]
  ) =>
    ({
      get: () => ({ marker: range?.[0] ?? 0, range, tracks }),
    }) as unknown as Pick<Selection, "get">;

  test("a clip of notes of its own over the time selected on each track of notes, a pattern on a sequencer track, one step", () => {
    const { sequence, sources, tracks } = arrangement();
    const history = createModelHistory();
    history.track(sequence);
    history.track(sources);
    const done = insertNoteClips(
      {
        batch: history.batch,
        selection: over([16, 24], ["beats", "keys"]),
        sources,
        tracks,
      },
      { source: "keyboard" }
    );
    expect(done.ok).toBe(true);
    const made = sequence.get().filter((item) => item.start === 16);
    expect(made.map((item) => [item.lane, item.length, item.name])).toEqual([
      ["beats", 8, "Pattern 3"],
      ["keys", 8, "Clip"],
    ]);
    // The pattern lasts a bar, looped across the clip; the notes the whole clip.
    expect(sources.source("beats-pattern-3")).toMatchObject({ length: 4 });
    const keys = made.find((item) => item.lane === "keys");
    expect(sources.source(keys?.source)).toMatchObject({ length: 8 });
    history.undo();
    expect(sequence.get().filter((item) => item.start === 16)).toEqual([]);
    expect(sources.source("beats-pattern-3")).toBeUndefined();
  });

  test("refused with no time selected on a track of notes", () => {
    const { sources, tracks } = arrangement();
    const run = (selection: Pick<Selection, "get">) =>
      insertNoteClips(
        { batch: (change) => change(), selection, sources, tracks },
        {}
      ).ok;
    expect(run(over(null, ["beats"]))).toBe(false);
    expect(run(over([0, 4], []))).toBe(false);
  });
});
