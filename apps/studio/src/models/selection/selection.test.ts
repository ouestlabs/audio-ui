import { describe, expect, it } from "bun:test";
import { createSelection } from "@/models/selection";
import { createSequence } from "@/models/sequence";
import { placesOf } from "@/models/time";
import { createTransport } from "@/models/transport";

const places = placesOf({ beatsPerBar: 4, beatUnit: 4 });

/** Eight bars on three tracks, a clip on each of the first two. */
function song() {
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
      ],
    }
  );
  const transport = createTransport();
  return {
    selection: createSelection({ places, sequence, transport }),
    sequence,
    transport,
  };
}

describe("the selection", () => {
  it("puts the insert marker on a track, where the stopped transport waits", () => {
    const { selection, transport } = song();
    expect(selection.place("3.1", "bass").ok).toBe(true);
    expect(selection.agent.read()).toEqual({
      clips: [],
      marker: "3.1.1",
      selection: { range: null, tracks: ["Bass"] },
    });
    expect(transport.beat()).toBe(8);
  });

  it("extends through the tracks from where it began, either way", () => {
    const { selection } = song();
    selection.place(8, "bass");
    selection.extendTo(16, "keys");
    expect(selection.get()).toMatchObject({
      marker: 8,
      range: [8, 16],
      tracks: ["bass", "keys"],
    });
    selection.extendTo(4, "drums");
    expect(selection.get()).toMatchObject({
      marker: 4,
      range: [4, 8],
      tracks: ["drums", "bass"],
    });
  });

  it("holds time or clips, whoever selects them", () => {
    const { selection, sequence } = song();
    selection.select("1", "3", ["Drums", "Keys"]);
    expect(selection.get().tracks).toEqual(["drums", "keys"]);
    sequence.select(["groove"]);
    expect(selection.get()).toMatchObject({
      marker: 8,
      range: null,
      tracks: ["bass"],
    });
    expect(selection.span()).toEqual([8, 16]);
    selection.select(0, 4, "Bass");
    expect(sequence.selection()).toEqual([]);
    expect(selection.span()).toEqual([0, 4]);
  });

  it("selects a lane, every clip, and puts them down", () => {
    const { selection, sequence } = song();
    selection.selectTrack("Bass");
    expect(selection.get().range).toEqual([0, 32]);
    selection.selectTrack("Keys", true);
    expect(selection.get().tracks).toEqual(["bass", "keys"]);
    selection.selectAll();
    expect(sequence.selection()).toEqual(["beat", "groove"]);
    expect(selection.clear().ok).toBe(true);
    expect(sequence.selection()).toEqual([]);
    expect(selection.clear().ok).toBe(false);
  });

  it("adds a track that is not beside the ones selected, and takes one out, the last one staying", () => {
    const { selection } = song();
    selection.selectTrack("Drums");
    selection.toggleTrack("Keys");
    expect(selection.get()).toMatchObject({
      range: [0, 32],
      tracks: ["drums", "keys"],
    });
    selection.toggleTrack("Drums");
    selection.toggleTrack("Keys");
    expect(selection.get().tracks).toEqual(["keys"]);
    // Shift goes from the track pressed last.
    selection.selectTrack("Drums", true);
    expect(selection.get().tracks).toEqual(["drums", "bass", "keys"]);
    expect(selection.toggleTrack("Strings")).toMatchObject({ ok: false });
  });

  it("goes from clip edge to clip edge on its tracks, then to the ends", () => {
    const { selection } = song();
    selection.place(0, "bass");
    const marks = [1, 1, 1, -1].map((direction) => {
      selection.moveToEdge(direction as -1 | 1);
      return selection.get().marker;
    });
    expect(marks).toEqual([8, 16, 32, 16]);
    selection.moveToEdge(-1, true);
    expect(selection.get().range).toEqual([8, 16]);
  });

  it("commits a drag once, and puts back what a canceled one changed", () => {
    const { selection, sequence, transport } = song();
    const commits: unknown[] = [];
    selection.subscribe((change) => {
      if (change.type === "commit") {
        commits.push(change.value);
      }
    });
    selection.begin();
    selection.place(4, "drums");
    selection.extendTo(8);
    selection.extendTo(12);
    expect(transport.beat()).toBe(0);
    selection.end();
    expect(commits).toHaveLength(1);
    expect(transport.beat()).toBe(4);
    sequence.select(["beat"]);
    selection.begin();
    selection.place(20, "keys");
    selection.cancel();
    expect(sequence.selection()).toEqual(["beat"]);
    expect(selection.get().marker).toBe(0);
  });

  it("leaves a playing transport where it plays", () => {
    const { selection, transport } = song();
    transport.play();
    selection.place(16);
    expect(transport.beat()).toBeLessThan(1);
    transport.stop();
  });

  it("says why it refuses", () => {
    const { selection } = song();
    expect(selection.place(1, "Strings")).toMatchObject({
      error: 'No track is "Strings". There are Drums, Bass, Keys.',
      ok: false,
    });
    expect(selection.select(8, 4).ok).toBe(false);
    expect(selection.place("40.1").ok).toBe(false);
    expect(selection.selectClips(["Nope"]).ok).toBe(false);
  });
});

describe("several stretches", () => {
  it("keeps a stretch beside the next one a drag makes, a command run over each, the last first, and any other press puts them down", () => {
    const { selection } = song();
    selection.select("2.1", "3.1", ["Drums"]);
    selection.begin();
    selection.keep();
    selection.place("5.1", "Bass");
    selection.extendTo("6.1", "Bass");
    selection.end();
    expect(selection.stretches()).toEqual([
      { range: [4, 8], tracks: ["drums"] },
      { range: [16, 20], tracks: ["bass"] },
    ]);
    expect(selection.agent.read()).toMatchObject({
      selection: { also: ["2.1.1 to 3.1.1, Drums"], range: "5.1.1 to 6.1.1" },
    });
    const seen = selection.acrossStretches(() => selection.get().range);
    expect(seen).toEqual([
      [4, 8],
      [16, 20],
    ]);
    expect(selection.get().range).toEqual([16, 20]);
    expect(selection.stretches()).toHaveLength(2);
    selection.select("7.1", "8.1", ["Keys"], {
      reason: "agent",
      source: "agent",
    });
    expect(selection.stretches()).toHaveLength(1);
    selection.agent.call("select", ["1.1", "2.1", ["Keys"], "add"], {
      reason: "agent",
      source: "agent",
    });
    expect(selection.stretches()).toHaveLength(2);
  });

  it("keeps a stretch only inside a gesture, an Alt drag one commit with what it keeps", () => {
    const { selection } = song();
    const commits: string[] = [];
    selection.subscribe((change) => {
      if (change.type === "commit") {
        commits.push(change.reason);
      }
    });
    selection.select("2.1", "3.1", ["Drums"]);
    // Outside a gesture, nothing to keep it beside.
    selection.keep();
    expect(selection.get().others).toBeUndefined();
    selection.begin({ reason: "press", source: "mouse" });
    selection.keep();
    selection.place("5.1", "Bass");
    selection.extendTo("6.1", "Bass");
    selection.end();
    expect(commits).toEqual(["select", "press"]);
    expect(selection.stretches()).toHaveLength(2);
  });

  it("puts back an Alt drag dropped, nothing kept, told as a cancel and never committed", () => {
    const { selection } = song();
    selection.select("2.1", "3.1", ["Drums"]);
    const before = selection.get();
    const heard: string[] = [];
    selection.subscribe((change) =>
      heard.push(
        change.type === "commit"
          ? `commit ${change.reason}`
          : `change ${change.reason} ${change.gesture}`
      )
    );
    selection.begin({ reason: "press", source: "mouse" });
    selection.keep();
    selection.place("5.1", "Bass");
    selection.cancel();
    expect(selection.get()).toBe(before);
    expect(selection.agent.read()).toMatchObject({
      selection: { range: "2.1.1 to 3.1.1", tracks: ["Drums"] },
    });
    expect(selection.stretches()).toHaveLength(1);
    expect(heard).toEqual(["change place true", "change cancel false"]);
  });
});
