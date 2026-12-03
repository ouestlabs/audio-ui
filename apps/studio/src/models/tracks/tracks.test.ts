import { describe, expect, it } from "bun:test";
import { createModelHistory } from "@/models/history";
import { createMeter } from "@/models/meter";
import { createSelection } from "@/models/selection";
import { createSequence } from "@/models/sequence";
import { createTracks, type Tracks } from "@/models/tracks";

const AGENT = { reason: "agent", source: "agent" };

/** Three tracks of eight bars: a beat on the drums, a groove on the bass, chords on the keys. */
function song(options: { exclusive?: boolean } = {}) {
  const meter = createMeter({ length: 32 });
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: [
        { id: "drums", label: "Drums" },
        { id: "bass", label: "Bass" },
        { id: "keys", label: "Keys" },
      ],
      length: 32,
      step: 1,
    },
    {
      items: [
        { id: "beat", lane: "drums", length: 16, name: "Beat", start: 0 },
        { id: "groove", lane: "bass", length: 8, name: "Groove", start: 8 },
        { id: "chords", lane: "keys", length: 8, name: "Chords", start: 16 },
      ],
      places: meter,
    }
  );
  const selection = createSelection({ places: meter, sequence });
  const history = createModelHistory();
  const tracks = createTracks({
    batch: history.batch,
    exclusive: options.exclusive,
    initial: [{ color: "blue", id: "bass" }],
    selection,
    sequence,
  });
  // The tracks before the clips, so an undo puts a track back before its clips.
  history.track(tracks);
  history.track(sequence);
  return { history, selection, sequence, tracks };
}

const names = (tracks: { get: () => readonly { name: string }[] }) =>
  tracks.get().map((track) => track.name);
const on = (tracks: Tracks, flag: "armed" | "folded" | "muted" | "soloed") =>
  tracks
    .get()
    .filter((track) => track[flag])
    .map((track) => track.name);

describe("the tracks, named and drawn", () => {
  it("start from the clips' lanes, with what they are given", () => {
    const { tracks } = song();
    expect(names(tracks)).toEqual(["Drums", "Bass", "Keys"]);
    expect(tracks.trackOf("bass")?.color).toBe("blue");
    expect(tracks.trackOf(" keys ")?.id).toBe("keys");
  });

  it("rename a track, its clips and what an agent names following it", () => {
    const { sequence, tracks } = song();
    expect(tracks.rename("Drums", "Kit")).toMatchObject({ ok: true });
    expect(sequence.laneName("drums")).toBe("Kit");
    expect(
      sequence.agent.call(
        "add",
        [{ at: "5.1", lane: "Kit", length: "1/1" }],
        AGENT
      ).ok
    ).toBe(true);
    expect(tracks.rename("Bass", "kit")).toMatchObject({ ok: false });
    expect(tracks.rename("Bass", " ")).toMatchObject({ ok: false });
  });

  it("colour the tracks selected, and take a colour off", () => {
    const { selection, tracks } = song();
    selection.select(0, 4, ["Drums", "Bass"]);
    expect(tracks.color("red").ok).toBe(true);
    expect(tracks.get().map((track) => track.color)).toEqual([
      "red",
      "red",
      undefined,
    ]);
    tracks.color("none", "Bass");
    expect(tracks.trackOf("bass")).not.toHaveProperty("color");
    expect(tracks.color("teal", "Bass")).toMatchObject({ ok: false });
  });

  it("fold the tracks, unfold them when every one is folded, and unfold them all", () => {
    const { tracks } = song();
    tracks.fold(["Drums", "Bass"]);
    expect(on(tracks, "folded")).toEqual(["Drums", "Bass"]);
    tracks.fold(["Bass", "Keys"]);
    expect(on(tracks, "folded")).toEqual(["Drums", "Bass", "Keys"]);
    tracks.fold("Bass");
    expect(on(tracks, "folded")).toEqual(["Drums", "Keys"]);
    tracks.agent.call("unfold", [], AGENT);
    expect(on(tracks, "folded")).toEqual([]);
  });
});

describe("the tracks heard", () => {
  it("solo and arm one track alone, adding one with mod, and mute each on its own", () => {
    const { tracks } = song();
    tracks.solo("Drums");
    tracks.solo("Bass");
    expect(on(tracks, "soloed")).toEqual(["Bass"]);
    tracks.solo("Keys", true, true);
    expect(on(tracks, "soloed")).toEqual(["Bass", "Keys"]);
    expect(tracks.heard("drums")).toBe(false);
    tracks.solo("Bass");
    expect(on(tracks, "soloed")).toEqual(["Keys"]);

    tracks.arm("Drums");
    tracks.arm("Keys");
    expect(on(tracks, "armed")).toEqual(["Keys"]);
    tracks.arm("Drums", undefined, true);
    expect(on(tracks, "armed")).toEqual(["Drums", "Keys"]);

    tracks.mute("Keys");
    tracks.mute("Drums");
    expect(on(tracks, "muted")).toEqual(["Drums", "Keys"]);
    expect(tracks.heard("keys")).toBe(false);
  });

  it("solo and arm each track on its own when they are not exclusive", () => {
    const { tracks } = song({ exclusive: false });
    tracks.solo("Drums");
    tracks.solo("Bass");
    tracks.arm("Drums");
    tracks.arm("Keys");
    expect(on(tracks, "soloed")).toEqual(["Drums", "Bass"]);
    expect(on(tracks, "armed")).toEqual(["Drums", "Keys"]);
  });
});

describe("the tracks added, duplicated, moved and deleted", () => {
  it("add a track after the ones selected, named for its place, and select it", () => {
    const { selection, sequence, tracks } = song();
    selection.place(4, "Drums");
    expect(tracks.add()).toMatchObject({
      ok: true,
      place: 2,
      track: "Track 4",
    });
    expect(names(tracks)).toEqual(["Drums", "Track 4", "Bass", "Keys"]);
    expect(sequence.lanes().map((lane) => lane.label)).toEqual(names(tracks));
    expect(selection.get().tracks).toEqual([tracks.get()[1]?.id]);
    expect(tracks.add("Vox", "Keys")).toMatchObject({ place: 5 });
    expect(tracks.add("vox")).toMatchObject({ ok: false });
  });

  it("duplicate a track with copies of its clips, in one step, the copy selected", () => {
    const { history, selection, sequence, tracks } = song();
    expect(tracks.duplicate(["Drums", "Bass"])).toMatchObject({
      ok: true,
      tracks: ["Drums 2", "Bass 2"],
    });
    expect(names(tracks)).toEqual([
      "Drums",
      "Drums 2",
      "Bass",
      "Bass 2",
      "Keys",
    ]);
    const copied = tracks.get()[1]?.id;
    expect(sequence.get().filter((item) => item.lane === copied)).toMatchObject(
      [{ length: 16, name: "Beat", start: 0 }]
    );
    expect(selection.get().tracks).toEqual([copied]);
    expect(tracks.get()[3]?.color).toBe("blue");
    expect(tracks.duplicate("Drums 2")).toMatchObject({ tracks: ["Drums 3"] });

    history.undo();
    history.undo();
    expect(names(tracks)).toEqual(["Drums", "Bass", "Keys"]);
    expect(sequence.get()).toHaveLength(3);
  });

  it("delete tracks with their clips in one step, the selection going to the track in their place", () => {
    const { history, selection, sequence, tracks } = song();
    selection.place(4, "Bass");
    expect(tracks.remove()).toMatchObject({ ok: true, removed: ["Bass"] });
    expect(names(tracks)).toEqual(["Drums", "Keys"]);
    expect(sequence.get().map((item) => item.name)).toEqual(["Beat", "Chords"]);
    expect(selection.get().tracks).toEqual(["keys"]);
    expect(tracks.remove(["Drums", "Keys"])).toMatchObject({ ok: false });

    expect(history.undo()).toBe(true);
    expect(history.canUndo()).toBe(false);
    expect(names(tracks)).toEqual(["Drums", "Bass", "Keys"]);
    expect(sequence.get().map((item) => item.lane)).toContain("bass");
  });

  it("move tracks to a place, or to another's, their clips going with them", () => {
    const { sequence, tracks } = song();
    expect(tracks.move("Keys", 1)).toMatchObject({
      order: ["Keys", "Drums", "Bass"],
    });
    expect(sequence.lanes().map((lane) => lane.id)).toEqual([
      "keys",
      "drums",
      "bass",
    ]);
    tracks.move(["Keys", "Drums"], "Bass");
    expect(names(tracks)).toEqual(["Bass", "Keys", "Drums"]);
    expect(tracks.move("Bass", 0)).toMatchObject({ ok: false });
    expect(sequence.get().find((item) => item.id === "chords")?.lane).toBe(
      "keys"
    );
  });

  it("change nothing, and leave no step, when a guard refuses the clips' change", () => {
    const { history, sequence, tracks } = song();
    sequence.guard((_, details) => details.cancel());
    expect(tracks.duplicate("Drums").ok).toBe(false);
    expect(tracks.remove("Drums").ok).toBe(false);
    expect(names(tracks)).toEqual(["Drums", "Bass", "Keys"]);
    expect(history.canUndo()).toBe(false);
  });
});

describe("the tracks, read and called by an agent", () => {
  it("says each track's name, colour and switches, and takes the same calls", () => {
    const { tracks } = song();
    expect(tracks.agent.call("solo", ["Bass"], AGENT).ok).toBe(true);
    expect(tracks.agent.call("color", ["green", "Keys"], AGENT).ok).toBe(true);
    expect(tracks.agent.call("rename", ["Keys", "Pad"], AGENT).ok).toBe(true);
    expect(tracks.agent.call("move", ["Pad", 1], AGENT).ok).toBe(true);
    expect(tracks.agent.read().tracks).toEqual([
      {
        armed: false,
        color: "green",
        folded: false,
        heard: false,
        muted: false,
        name: "Pad",
        soloed: false,
      },
      {
        armed: false,
        color: "none",
        folded: false,
        heard: false,
        muted: false,
        name: "Drums",
        soloed: false,
      },
      {
        armed: false,
        color: "blue",
        folded: false,
        heard: true,
        muted: false,
        name: "Bass",
        soloed: true,
      },
    ]);
    // Named none, it is the track the insert marker is on.
    expect(tracks.agent.call("remove", [], AGENT)).toMatchObject({
      ok: true,
      removed: ["Drums"],
    });
  });
});
