import { describe, expect, it } from "bun:test";
import { createModelHistory } from "@/models/history";
import { createMeter } from "@/models/meter";
import { createSelection } from "@/models/selection";
import { createSequence } from "@/models/sequence";
import { createTakes } from "@/models/takes";
import { createTracks, playedLane, type Track } from "@/models/tracks";

const AGENT = { reason: "agent", source: "agent" };

/**
 * Two tracks of eight bars: drums, and keys with three takes of its chords
 * from bar 5, the third begun a bar late. The keys play the second take.
 */
function song() {
  const meter = createMeter({ length: 32 });
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: [
        { id: "drums", label: "Drums" },
        { id: "keys", label: "Keys" },
      ],
      length: 32,
      step: 1,
    },
    {
      items: [
        { id: "beat", lane: "drums", length: 32, name: "Beat", start: 0 },
        {
          id: "chords",
          lane: "keys",
          length: 16,
          name: "Chords",
          source: "keys-2",
          start: 16,
        },
        {
          id: "one",
          lane: "take-a",
          length: 16,
          name: "Chords 1",
          source: "keys-1",
          start: 16,
        },
        {
          id: "two",
          lane: "take-b",
          length: 16,
          name: "Chords 2",
          source: "keys-2",
          start: 16,
        },
        {
          id: "three",
          lane: "take-c",
          length: 12,
          name: "Chords 3",
          offset: 0,
          source: "keys-3",
          start: 20,
        },
      ],
      places: meter,
    }
  );
  const selection = createSelection({ places: meter, sequence });
  const history = createModelHistory();
  const tracks = createTracks({
    batch: history.batch,
    initial: [
      {
        id: "keys",
        takes: [
          { id: "take-a", name: "Take 1" },
          { id: "take-b", name: "Take 2" },
          { id: "take-c", name: "Take 3" },
        ],
      },
    ],
    selection,
    sequence,
  });
  history.track(tracks);
  history.track(sequence);
  const takes = createTakes({ places: meter, selection, sequence, tracks });
  /** What the keys' lane holds, in order: each clip's place, length and source. */
  const keys = () =>
    sequence
      .get()
      .filter((item) => item.lane === "keys")
      .map((item) => [item.start, item.length, item.source]);
  return { history, keys, selection, sequence, takes, tracks };
}

const ids = (lanes: readonly { id: string }[]) => lanes.map((lane) => lane.id);

describe("the take lanes", () => {
  it("are lanes of the sequence under their track's, hidden until shown and while it is folded, named for an agent", () => {
    const { sequence, takes, tracks } = song();
    expect(ids(sequence.lanes())).toEqual(["drums", "keys"]);
    expect(ids(sequence.lanes({ hidden: true }))).toEqual([
      "drums",
      "keys",
      "take-a",
      "take-b",
      "take-c",
    ]);
    expect(sequence.laneName("take-b")).toBe("Keys, Take 2");
    expect(takes.show("Keys", undefined, AGENT)).toMatchObject({
      ok: true,
      shown: true,
    });
    expect(ids(sequence.lanes())).toEqual([
      "drums",
      "keys",
      "take-a",
      "take-b",
      "take-c",
    ]);
    tracks.fold("Keys", true);
    expect(ids(sequence.lanes())).toEqual(["drums", "keys"]);
    // Shown again, a folded track opens.
    takes.show("Keys", true);
    expect(tracks.trackOf("keys")).toMatchObject({
      folded: false,
      takesShown: true,
    });
    expect(takes.show("Drums").ok).toBe(false);
  });

  it("says what the track plays from each, from a clip of one source at the same places", () => {
    const { sequence, takes } = song();
    expect(takes.played("Keys")).toEqual(
      new Map([
        ["take-a", []],
        ["take-b", [[16, 32]]],
        ["take-c", []],
      ])
    );
    // Moved, the keys' clip plays the take at other places: it is from none of them.
    sequence.edit([{ fields: { start: 12 }, id: "chords", type: "set" }]);
    expect(takes.played("Keys").get("take-b")).toEqual([]);
  });

  it("comps the time selected on a take into the track, over what is there, one step to undo", () => {
    const { history, keys, selection, takes } = song();
    takes.show("Keys");
    selection.select("6.1", "7.1", ["Keys, Take 1"]);
    expect(takes.comp(undefined, undefined, undefined, AGENT)).toMatchObject({
      copied: 1,
      ok: true,
    });
    expect(keys()).toEqual([
      [16, 4, "keys-2"],
      [20, 4, "keys-1"],
      [24, 8, "keys-2"],
    ]);
    expect(takes.played("Keys")).toEqual(
      new Map([
        ["take-a", [[20, 24]]],
        [
          "take-b",
          [
            [16, 20],
            [24, 32],
          ],
        ],
        ["take-c", []],
      ])
    );
    history.undo();
    expect(keys()).toEqual([[16, 16, "keys-2"]]);
  });

  it("comps the clips selected on a take, the lower take over the higher, and a stretch an agent names", () => {
    const { keys, selection, takes } = song();
    takes.show("Keys");
    selection.selectClips(["one", "three"]);
    takes.comp();
    expect(keys()).toEqual([
      [16, 4, "keys-1"],
      [20, 12, "keys-3"],
    ]);
    expect(
      takes.agent.call("comp", ["Keys, Take 2", "8.1", "9.1"], AGENT)
    ).toMatchObject({
      ok: true,
    });
    expect(keys()).toEqual([
      [16, 4, "keys-1"],
      [20, 8, "keys-3"],
      [28, 4, "keys-2"],
    ]);
    expect(takes.comp("Take 9").ok).toBe(false);
  });

  it("puts the take before or after in place over the time selected, passing over a take with nothing there", () => {
    const { keys, selection, takes } = song();
    takes.show("Keys");
    selection.select("5.1", "6.1", ["Keys"]);
    // The keys play the second take there; the third begins later.
    expect(takes.swap(1).ok).toBe(false);
    expect(takes.swap(-1, AGENT)).toMatchObject({
      ok: true,
      takes: ["Keys, Take 1"],
    });
    expect(keys()).toEqual([
      [16, 4, "keys-1"],
      [20, 12, "keys-2"],
    ]);
    // On a take lane, the time selection goes to the take put in.
    selection.select("7.1", "8.1", ["Keys, Take 1"]);
    takes.swap(1);
    expect(selection.get().tracks).toEqual(["take-b"]);
    takes.swap(1);
    expect(selection.get().tracks).toEqual(["take-c"]);
    expect(keys()).toEqual([
      [16, 4, "keys-1"],
      [20, 4, "keys-2"],
      [24, 4, "keys-3"],
      [28, 4, "keys-2"],
    ]);
  });

  it("puts the take after in place of the clip selected, which the new one takes the place of", () => {
    const { keys, selection, sequence, takes } = song();
    selection.selectClips(["chords"]);
    expect(takes.agent.call("next", [], AGENT).ok).toBe(true);
    // The third take has nothing in bar 5: what it has goes in from bar 6.
    expect(keys()).toEqual([
      [16, 4, "keys-2"],
      [20, 12, "keys-3"],
    ]);
    const [selected] = sequence.selection();
    expect(sequence.get().find((item) => item.id === selected)?.source).toBe(
      "keys-3"
    );
  });

  it("inserts, duplicates, renames, moves and deletes take lanes, a deleted one's clips coming back on Undo", () => {
    const { history, selection, sequence, takes, tracks } = song();
    const names = () =>
      tracks.trackOf("keys")?.takes?.map((take) => take.name) ?? [];
    expect(takes.insert("Keys", AGENT)).toMatchObject({
      ok: true,
      takes: ["Keys, Take 4"],
    });
    // Shown, and selected.
    expect(sequence.laneName(selection.get().head.track)).toBe("Keys, Take 4");
    takes.duplicate("Keys, Take 2");
    expect(names()).toEqual(["Take 1", "Take 2", "Take 5", "Take 3", "Take 4"]);
    const copy = tracks.trackOf("keys")?.takes?.[2]?.id;
    expect(
      sequence
        .get()
        .filter((item) => item.lane === copy)
        .map((item) => item.source)
    ).toEqual(["keys-2"]);
    expect(takes.rename("Keys, Take 5", "Best").ok).toBe(true);
    expect(takes.rename("Best", "Take 1").ok).toBe(false);
    takes.move("Best", "up");
    takes.move({ take: "Take 4", track: "Keys" }, 1);
    expect(names()).toEqual(["Take 4", "Take 1", "Best", "Take 2", "Take 3"]);
    takes.remove("Keys, Take 2", AGENT);
    expect(names()).toEqual(["Take 4", "Take 1", "Best", "Take 3"]);
    expect(sequence.get().some((item) => item.id === "two")).toBe(false);
    history.undo();
    expect(names()).toContain("Take 2");
    expect(sequence.get().some((item) => item.id === "two")).toBe(true);
  });

  it("deletes the take lanes the track plays nothing from, or all of them", () => {
    const { takes, tracks } = song();
    takes.removeAll("Keys", true, AGENT);
    expect(tracks.trackOf("keys")?.takes?.map((take) => take.name)).toEqual([
      "Take 2",
    ]);
    expect(takes.removeAll("Keys", true).ok).toBe(false);
    takes.removeAll("Keys");
    expect(tracks.trackOf("keys")?.takes).toEqual([]);
  });

  it("goes with its track: a track deleted takes its take lanes' clips, one copied copies them", () => {
    const { history, sequence, tracks } = song();
    tracks.remove("Keys", AGENT);
    expect(sequence.get().map((item) => item.id)).toEqual(["beat"]);
    history.undo();
    expect(sequence.get()).toHaveLength(5);
    tracks.duplicate("Keys");
    const copy = tracks.trackOf("Keys 2");
    expect(copy?.takes?.map((take) => take.name)).toEqual([
      "Take 1",
      "Take 2",
      "Take 3",
    ]);
    const lanes = new Set(copy?.takes?.map((take) => take.id));
    expect(lanes.has("take-a")).toBe(false);
    expect(sequence.get().filter((item) => lanes.has(item.lane))).toHaveLength(
      3
    );
  });

  it("counts a take lane selected as its track's: the tracks' keys go to it", () => {
    const { selection, takes, tracks } = song();
    takes.show("Keys");
    selection.select("5.1", "6.1", ["Keys, Take 3"]);
    expect(tracks.selected()).toEqual(["keys"]);
  });

  it("auditions a take: the track plays it in place of its lane, one a track, stopped when asked again, a step each", () => {
    const { history, takes, tracks } = song();
    const keys = () => tracks.trackOf("Keys") as Track;
    expect(takes.audition("Keys, Take 3", undefined, AGENT)).toEqual({
      auditioned: true,
      ok: true,
      takes: ["Keys, Take 3"],
    });
    expect(playedLane(keys())).toBe("take-c");
    // Another of its takes takes its place.
    takes.audition("Keys, Take 1");
    expect(keys().audition).toBe("take-a");
    expect(takes.agent.read()).toMatchObject({
      tracks: [{ audition: "Take 1", track: "Keys" }],
    });
    expect(takes.audition("Keys, Take 1")).toMatchObject({ auditioned: false });
    expect(playedLane(keys())).toBe("keys");
    expect("audition" in keys()).toBe(false);
    history.undo();
    expect(keys().audition).toBe("take-a");
    history.undo();
    expect(keys().audition).toBe("take-c");
  });

  it("hears a take alone no more once it is deleted, and a copy of the track auditions its copy of it", () => {
    const { history, takes, tracks } = song();
    takes.audition("Keys, Take 2");
    tracks.duplicate("Keys");
    const copy = tracks.trackOf("Keys 2");
    expect(copy?.audition).toBe(copy?.takes?.[1]?.id);
    expect(copy?.audition).not.toBe("take-b");
    takes.remove("Keys, Take 2");
    expect(tracks.trackOf("Keys")?.audition).toBeUndefined();
    expect(playedLane(tracks.trackOf("Keys") as Track)).toBe("keys");
    history.undo();
    expect(tracks.trackOf("Keys")?.audition).toBe("take-b");
  });

  it("auditions the take lane selected, and an agent's, saying why it refuses", () => {
    const { selection, takes, tracks } = song();
    takes.show("Keys");
    selection.select("5.1", "6.1", ["Keys, Take 3"]);
    expect(takes.audition()).toMatchObject({
      ok: true,
      takes: ["Keys, Take 3"],
    });
    expect(
      takes.agent.call("audition", ["Keys, Take 3", false], AGENT)
    ).toMatchObject({ auditioned: false, ok: true });
    expect(tracks.trackOf("Keys")?.audition).toBeUndefined();
    expect(takes.agent.call("audition", ["Strings"], AGENT).ok).toBe(false);
  });

  it("moves the edge between two pieces of a comp, their sound in time, as far as each take holds, one step to undo", () => {
    const { history, keys, sequence, takes } = song();
    takes.comp("Keys, Take 1", "6.1", "7.1");
    expect(
      takes.edges("Keys").map(({ after, at, before, earliest, latest }) => ({
        after,
        at,
        before,
        earliest,
        latest,
      }))
    ).toEqual([
      { after: "take-a", at: 20, before: "take-b", earliest: 17, latest: 23 },
      { after: "take-b", at: 24, before: "take-a", earliest: 21, latest: 31 },
    ]);
    expect(
      (takes.agent.read() as { tracks: { edges?: unknown }[] }).tracks[0]?.edges
    ).toEqual([
      { after: "Take 1", at: "6.1.1", before: "Take 2" },
      { after: "Take 2", at: "7.1.1", before: "Take 1" },
    ]);
    expect(takes.agent.call("moveEdge", ["Keys", "6.1", "5.3"], AGENT)).toEqual(
      { edge: "5.3.1", ok: true }
    );
    expect(keys()).toEqual([
      [16, 2, "keys-2"],
      [18, 6, "keys-1"],
      [24, 8, "keys-2"],
    ]);
    // Take 1 from its start: the piece plays it where it was in time.
    expect(sequence.get().find((item) => item.start === 18)?.offset).toBe(2);
    expect(takes.played("Keys").get("take-a")).toEqual([[18, 24]]);
    history.undo();
    expect(keys()).toEqual([
      [16, 4, "keys-2"],
      [20, 4, "keys-1"],
      [24, 8, "keys-2"],
    ]);
    // Held: each piece a step long at least.
    expect(takes.moveEdge("Keys", 20, 0)).toEqual({ edge: "5.2.1", ok: true });
    expect(takes.moveEdge("Keys", "5.2", "5.1")).toEqual({
      error:
        "The edge at 5.2.1 goes from 5.2.1 to 6.4.1: as far as each take holds, each piece a step long at least.",
      ok: false,
    });
    expect(takes.moveEdge("Keys", "8.1", "8.2")).toEqual({
      error:
        "No two pieces of the comp on Keys meet at 8.1.1. They meet at 5.2.1, 7.1.1.",
      ok: false,
    });
  });

  it("moves an edge as a drag does, one step, and two pieces that crossfade together", () => {
    const { history, keys, sequence, takes } = song();
    takes.comp("Keys, Take 1", "6.1", "7.1");
    sequence.begin({ reason: "drag", source: "mouse" });
    takes.moveEdge("Keys", 20, 21);
    takes.moveEdge("Keys", 21, 22);
    sequence.end();
    expect(keys()).toEqual([
      [16, 6, "keys-2"],
      [22, 2, "keys-1"],
      [24, 8, "keys-2"],
    ]);
    history.undo();
    expect(keys()[1]).toEqual([20, 4, "keys-1"]);
    // Take 2 crossfades into Take 1 over a beat.
    const [left, right] = sequence.get().filter((item) => item.lane === "keys");
    sequence.edit([
      { fields: { fadeOut: 1, length: 5 }, id: left?.id ?? "", type: "set" },
      {
        fields: { crossfade: 1, fadeIn: 1 },
        id: right?.id ?? "",
        type: "set",
      },
    ]);
    expect(takes.edges("Keys")[0]).toMatchObject({ at: 20, end: 21 });
    expect(takes.moveEdge("Keys", "6.1.3", "6.3")).toEqual({
      edge: "6.3.1",
      ok: true,
    });
    const [grown, cut] = sequence.get().filter((item) => item.lane === "keys");
    expect(grown).toMatchObject({ fadeOut: 1, length: 7, start: 16 });
    expect(cut).toMatchObject({
      crossfade: 1,
      fadeIn: 1,
      length: 2,
      offset: 6,
      start: 22,
    });
  });

  it("resizes take lanes, held to the tracks' limits, back to the shortest track's height with auto, a step each, a copy keeping it", () => {
    const { history, takes, tracks } = song();
    const heights = () =>
      tracks.trackOf("Keys")?.takes?.map((take) => take.height);
    expect(
      takes.agent.call("resize", [["Keys, Take 1", "Take 3"], 99], AGENT)
    ).toEqual({
      height: 96,
      ok: true,
      takes: ["Keys, Take 1", "Keys, Take 3"],
    });
    expect(heights()).toEqual([96, undefined, 96]);
    expect(takes.resize("Take 2", 1000).height).toBe(240);
    expect(takes.resize("Take 1", "auto")).toMatchObject({
      height: "auto",
      ok: true,
    });
    expect(heights()).toEqual([undefined, 240, 96]);
    history.undo();
    expect(heights()).toEqual([96, 240, 96]);
    takes.duplicate("Take 3");
    expect(heights()?.at(3)).toBe(96);
    expect(
      (
        takes.agent.read() as { tracks: { takes: { height?: number }[] }[] }
      ).tracks[0]?.takes.map((take) => take.height)
    ).toEqual([96, 240, 96, 96]);
    expect(takes.resize("Take 1", "tall")).toEqual({
      error:
        'A height is a number of px from 48 to 240, or "auto", not "tall".',
      ok: false,
    });
  });

  it("reads for an agent, and says why it refuses", () => {
    const { takes } = song();
    expect(takes.agent.read()).toEqual({
      tracks: [
        {
          shown: false,
          takes: [
            { lane: "Keys, Take 1", name: "Take 1", played: [] },
            {
              lane: "Keys, Take 2",
              name: "Take 2",
              played: ["5.1.1 to 9.1.1"],
            },
            { lane: "Keys, Take 3", name: "Take 3", played: [] },
          ],
          track: "Keys",
        },
      ],
    });
    expect(takes.agent.call("remove", ["Strings"], AGENT)).toEqual({
      error:
        'No take lane is "Strings". There are Keys, Take 1; Keys, Take 2; Keys, Take 3.',
      ok: false,
    });
    expect(takes.agent.call("hide", ["Keys"], AGENT)).toMatchObject({
      ok: true,
      shown: false,
    });
  });
});
