import { describe, expect, it } from "bun:test";
import { createModelHistory } from "../history";
import { createMeter } from "../meter";
import { createSelection } from "../selection";
import { createSequence } from "../sequence";
import { createTracks, type Track, tracksIn } from ".";
import { nested } from "./groups";

const BY = { source: "keyboard" } as const;

/** Five tracks, a beat on the kick, and what each change of them is undone by. */
function song(initial: (Partial<Track> & { id: string })[] = []) {
  const meter = createMeter({ length: 32 });
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: ["Kick", "Snare", "Hats", "Bass", "Vocal"].map((label) => ({
        id: label.toLowerCase(),
        label,
      })),
      length: 32,
      step: 1,
    },
    {
      items: [{ id: "beat", lane: "kick", length: 4, name: "Beat", start: 0 }],
      places: meter,
    }
  );
  const selection = createSelection({ places: meter, sequence });
  const history = createModelHistory();
  const tracks = createTracks({
    batch: history.batch,
    initial,
    selection,
    sequence,
  });
  history.track(tracks);
  history.track(sequence);
  /** The tracks in their order, each in its group: `"Kick<Group 1"`. */
  const layout = () =>
    tracks
      .get()
      .map((track) =>
        track.group
          ? `${track.name}<${tracks.trackOf(track.group)?.name}`
          : track.name
      );
  return { history, layout, selection, sequence, tracks };
}

/** The same, the kick and the snare in a group. */
function drums() {
  const made = song();
  made.tracks.group(["kick", "snare"], "Drums", BY);
  return made;
}

describe("tracks grouped (MIX-020)", () => {
  it("go into a new group where the first of them was, in their order, in one step", () => {
    const { history, layout, selection, tracks } = song();
    const before = layout();
    expect(tracks.group(["hats", "kick"], undefined, BY)).toMatchObject({
      group: "Group 1",
      ok: true,
      tracks: ["Kick", "Hats"],
    });
    expect(layout()).toEqual([
      "Group 1",
      "Kick<Group 1",
      "Hats<Group 1",
      "Snare",
      "Bass",
      "Vocal",
    ]);
    expect(tracks.trackOf("Group 1")?.kind).toBe("group");
    expect(selection.get().tracks).toEqual([
      tracks.trackOf("Group 1")?.id as string,
    ]);
    history.undo();
    expect(layout()).toEqual(before);
    expect(history.canUndo()).toBe(false);
  });

  it("make a group within a group, and a group of groups", () => {
    const { layout, tracks } = song();
    tracks.group(["kick", "snare", "hats"], "Drums");
    tracks.group(["snare", "hats"], "Top");
    expect(layout()).toEqual([
      "Drums",
      "Kick<Drums",
      "Top<Drums",
      "Snare<Top",
      "Hats<Top",
      "Bass",
      "Vocal",
    ]);
    tracks.group(["Drums", "Bass", "Kick"], "Rhythm");
    expect(layout().slice(0, 4)).toEqual([
      "Rhythm",
      "Drums<Rhythm",
      "Kick<Drums",
      "Top<Drums",
    ]);
    const id = tracks.trackOf("Rhythm")?.id as string;
    expect(tracksIn(tracks.get(), id)).toHaveLength(6);
  });

  it("leave a return out, and a name another track has", () => {
    const { tracks } = song();
    tracks.add("A Reverb", undefined, {}, "return");
    expect(tracks.group(["kick", "A Reverb"]).ok).toBe(false);
    expect(tracks.group(["kick"], "Bass").ok).toBe(false);
    expect(tracks.group(["nobody"]).ok).toBe(false);
  });

  it("are ungrouped where the group was, by the group or by a track in it", () => {
    const { history, layout, tracks } = drums();
    tracks.group(["Drums"], "All");
    expect(tracks.ungroup("kick")).toMatchObject({
      groups: ["Drums"],
      ok: true,
      tracks: ["Kick", "Snare"],
    });
    expect(layout()).toEqual([
      "All",
      "Kick<All",
      "Snare<All",
      "Hats",
      "Bass",
      "Vocal",
    ]);
    history.undo();
    expect(layout()).toContain("Kick<Drums");
    expect(tracks.ungroup("bass").ok).toBe(false);
  });

  it("are in one named by a file whatever its order, and in none that is not there or is in itself", () => {
    const { layout } = song([
      { id: "kick", group: "bass" },
      { id: "snare", group: "nobody" },
      { id: "hats", group: "hats", kind: "group" },
      { id: "bass", kind: "group" },
    ]);
    expect(layout()).toEqual(["Snare", "Hats", "Bass", "Kick<Bass", "Vocal"]);
    const round: Track[] = [
      { group: "b", id: "a", kind: "group", name: "A" },
      { group: "a", id: "b", kind: "group", name: "B" },
    ];
    expect(nested(round).map((track) => track.group)).toEqual([
      undefined,
      undefined,
    ]);
  });
});

describe("a group (MIX-020)", () => {
  it("moves with its tracks, and a track joins the group it lands in", () => {
    const { layout, tracks } = drums();
    tracks.move("Drums", 4);
    expect(layout()).toEqual([
      "Hats",
      "Bass",
      "Vocal",
      "Drums",
      "Kick<Drums",
      "Snare<Drums",
    ]);
    tracks.move("vocal", 5);
    expect(layout()).toEqual([
      "Hats",
      "Bass",
      "Drums",
      "Kick<Drums",
      "Vocal<Drums",
      "Snare<Drums",
    ]);
    tracks.move("kick", 1);
    expect(layout()[0]).toBe("Kick");
  });

  it("keeps a track moved to its end, and lets go one moved further", () => {
    const { layout, tracks } = drums();
    tracks.move("kick", 3);
    expect(layout().slice(0, 4)).toEqual([
      "Drums",
      "Snare<Drums",
      "Kick<Drums",
      "Hats",
    ]);
    tracks.move("kick", 4);
    expect(layout().slice(0, 4)).toEqual([
      "Drums",
      "Snare<Drums",
      "Hats",
      "Kick",
    ]);
  });

  it("is gone into and out of by a step, or past when it is folded", () => {
    const { layout, tracks } = drums();
    tracks.move("hats", "up");
    expect(layout().slice(0, 4)).toEqual([
      "Drums",
      "Kick<Drums",
      "Snare<Drums",
      "Hats<Drums",
    ]);
    tracks.move("hats", "down");
    expect(layout()[3]).toBe("Hats");
    tracks.move("kick", "up");
    expect(layout().slice(0, 3)).toEqual(["Kick", "Drums", "Snare<Drums"]);
    tracks.move("kick", "down");
    expect(layout().slice(0, 3)).toEqual([
      "Drums",
      "Kick<Drums",
      "Snare<Drums",
    ]);
    tracks.fold("Drums", true);
    tracks.move("hats", "up");
    expect(layout().slice(0, 2)).toEqual(["Hats", "Drums"]);
    tracks.move("hats", "down");
    expect(layout().slice(0, 4)).toEqual([
      "Drums",
      "Kick<Drums",
      "Snare<Drums",
      "Hats",
    ]);
  });

  it("is deleted with its tracks and their clips, in one step", () => {
    const { history, layout, sequence, tracks } = drums();
    expect(tracks.remove("Drums")).toMatchObject({
      ok: true,
      removed: ["Drums", "Kick", "Snare"],
    });
    expect(layout()).toEqual(["Hats", "Bass", "Vocal"]);
    expect(sequence.get()).toEqual([]);
    history.undo();
    expect(layout()).toContain("Kick<Drums");
    expect(sequence.get()).toHaveLength(1);
  });

  it("is copied after its tracks, with copies of them and their clips", () => {
    const { layout, sequence, tracks } = drums();
    expect(tracks.duplicate("Drums")).toMatchObject({ tracks: ["Drums 2"] });
    expect(layout()).toEqual([
      "Drums",
      "Kick<Drums",
      "Snare<Drums",
      "Drums 2",
      "Kick 2<Drums 2",
      "Snare 2<Drums 2",
      "Hats",
      "Bass",
      "Vocal",
    ]);
    expect(
      sequence.get().map((item) => tracks.trackOf(item.lane)?.name)
    ).toEqual(["Kick", "Kick 2"]);
  });

  it("has a track added after it beside it, and one after a track of its own in it", () => {
    const { layout, tracks } = drums();
    tracks.add("Perc", "Drums");
    tracks.add("Clap", "kick");
    expect(layout().slice(0, 5)).toEqual([
      "Drums",
      "Kick<Drums",
      "Clap<Drums",
      "Snare<Drums",
      "Perc",
    ]);
  });

  it("hides its tracks folded, their clips kept", () => {
    const { sequence, tracks } = drums();
    const shown = () => sequence.lanes().map((lane) => lane.label);
    tracks.fold("Drums", true);
    expect(shown()).toEqual(["Drums", "Hats", "Bass", "Vocal"]);
    expect(sequence.lanes({ hidden: true })).toHaveLength(6);
    expect(sequence.get()).toHaveLength(1);
    tracks.fold("Drums", false);
    expect(shown()).toHaveLength(6);
  });

  it("is heard with a track of its own soloed, lets its tracks be heard soloed, and silences them muted", () => {
    const { tracks } = drums();
    const heard = () =>
      tracks
        .get()
        .filter((track) => tracks.heard(track.id))
        .map((track) => track.name);
    tracks.solo("kick");
    expect(heard()).toEqual(["Drums", "Kick"]);
    tracks.solo("Drums");
    expect(heard()).toEqual(["Drums", "Kick", "Snare"]);
    tracks.solo("Drums");
    tracks.mute("Drums");
    expect(heard()).toEqual(["Hats", "Bass", "Vocal"]);
  });

  it("is made, named and taken away by an agent, which reads what is in it", () => {
    const { tracks } = song();
    const agent = { reason: "agent", source: "agent" } as const;
    expect(
      tracks.agent.call("group", [["Kick", "Snare"], "Drums"], agent).ok
    ).toBe(true);
    const read = tracks.agent.read() as {
      tracks: { group?: string; kind: string; name: string }[];
    };
    expect(read.tracks.find((each) => each.name === "Kick")?.group).toBe(
      "Drums"
    );
    expect(tracks.agent.call("ungroup", ["Drums"], agent).ok).toBe(true);
    expect(tracks.trackOf("Drums")).toBeUndefined();
  });
});
