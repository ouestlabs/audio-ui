import { describe, expect, it } from "bun:test";
import { createModelHistory } from "../history";
import { createMeter } from "../meter";
import { mixAt } from "../player/playback";
import { createSelection } from "../selection";
import { createSequence } from "../sequence";
import { holdKinds } from "../sources";
import {
  createTracks,
  returnOfSend,
  SEND_OFF,
  type Track,
  type Tracks,
} from ".";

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

  it("colour a track in a hex of the user's own, and refuse one that is not six digits", () => {
    const { tracks } = song();
    expect(tracks.color("#3E63DD", "Keys").ok).toBe(true);
    expect(tracks.trackOf("keys")?.color).toBe("#3e63dd");
    expect(tracks.color("#3e63d", "Keys")).toMatchObject({ ok: false });
    expect(tracks.trackOf("keys")?.color).toBe("#3e63dd");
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

describe("the tracks' heights", () => {
  const heights = (tracks: Tracks) =>
    tracks.get().map((track) => track.height ?? "auto");

  it("share the room until they are given one, held to the limits and the step", () => {
    const { tracks } = song();
    expect(heights(tracks)).toEqual(["auto", "auto", "auto"]);
    expect(tracks.resize("Bass", 1000)).toMatchObject({ height: 240 });
    expect(tracks.resize(["Drums", "Keys"], 1)).toMatchObject({
      height: 48,
      tracks: ["Drums", "Keys"],
    });
    tracks.resize("Keys", 101);
    expect(heights(tracks)).toEqual([48, 240, 104]);
    tracks.resize("Bass", "auto");
    expect(tracks.trackOf("bass")).not.toHaveProperty("height");
    expect(tracks.resize("Bass", "tall")).toMatchObject({ ok: false });
    expect(tracks.resize("Bass", Number.NaN)).toMatchObject({ ok: false });
    expect(tracks.resize("Lead", 80)).toMatchObject({
      error: 'No track is "Lead". There are Drums, Bass, Keys.',
    });
  });

  it("make a drag one step, and none when it ends where it began", () => {
    const { history, tracks } = song();
    const told: string[] = [];
    tracks.subscribe((change) =>
      told.push(
        change.type === "change"
          ? `change ${change.gesture}`
          : `commit ${change.source}`
      )
    );
    tracks.begin({ source: "mouse" });
    tracks.resize("Bass", 80, { source: "mouse" });
    tracks.resize("Bass", 96, { source: "mouse" });
    tracks.end();
    expect(told).toEqual(["change true", "change true", "commit mouse"]);
    tracks.begin();
    tracks.resize("Bass", 120);
    tracks.resize("Bass", 96);
    tracks.end();
    expect(told.filter((each) => each.startsWith("commit"))).toHaveLength(1);
    history.undo();
    expect(heights(tracks)).toEqual(["auto", "auto", "auto"]);
    expect(history.canUndo()).toBe(false);
  });

  it("go with a copy of the track", () => {
    const { tracks } = song();
    tracks.resize("Bass", 96);
    tracks.duplicate("Bass");
    expect(tracks.trackOf("Bass 2")?.height).toBe(96);
  });

  it("are given up to fit every track, and given back when it is asked again", () => {
    const { tracks } = song();
    tracks.resize("Bass", 96);
    tracks.fold("Keys");
    expect(tracks.fit()).toEqual({ fitted: true, ok: true });
    expect(heights(tracks)).toEqual(["auto", "auto", "auto"]);
    expect(on(tracks, "folded")).toEqual(["Keys"]);
    tracks.remove("Drums");
    expect(tracks.fit()).toEqual({ fitted: false, ok: true });
    expect(heights(tracks)).toEqual([96, "auto"]);
    expect(tracks.fit(false)).toEqual({ fitted: false, ok: true });
    expect(heights(tracks)).toEqual([96, "auto"]);
  });

  it("unfold to fit when every track is folded, and fold again", () => {
    const { tracks } = song();
    tracks.fold(["Drums", "Bass", "Keys"]);
    tracks.agent.call("fit", [true], AGENT);
    expect(on(tracks, "folded")).toEqual([]);
    tracks.agent.call("fit", [true], AGENT);
    expect(on(tracks, "folded")).toEqual([]);
    tracks.agent.call("fit", [], AGENT);
    expect(on(tracks, "folded")).toEqual(["Drums", "Bass", "Keys"]);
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

  it("add an audio track, or a MIDI one when asked, which a copy keeps", () => {
    const { tracks } = song();
    expect(tracks.add("Synth", "Keys", {}, "midi")).toMatchObject({
      ok: true,
    });
    expect(tracks.add("Pad", "Keys", {}, "notes")).toMatchObject({
      ok: false,
    });
    tracks.duplicate("Synth");
    const read = tracks.agent.read().tracks as { kind: string; name: string }[];
    expect(read.map(({ kind, name }) => `${name} ${kind}`)).toEqual([
      "Drums audio",
      "Bass audio",
      "Keys audio",
      "Synth midi",
      "Synth 2 midi",
    ]);
    expect(
      tracks.agent.call("add", ["Lead", "Synth 2", "midi"], AGENT)
    ).toMatchObject({ ok: true });
    expect(tracks.get().at(-1)).toMatchObject({ kind: "midi", name: "Lead" });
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

  it("move by one, up or down, the tracks between them staying between them", () => {
    const { tracks } = song();
    tracks.add("Vox", "Keys");
    tracks.move(["Bass", "Vox"], "up");
    expect(names(tracks)).toEqual(["Bass", "Drums", "Vox", "Keys"]);
    // One at the end holds the others.
    tracks.move(["Bass", "Vox"], "up");
    expect(names(tracks)).toEqual(["Bass", "Drums", "Vox", "Keys"]);
    tracks.move(["Bass", "Drums"], "down");
    expect(names(tracks)).toEqual(["Vox", "Bass", "Drums", "Keys"]);
    tracks.move("Vox", "down");
    expect(names(tracks)).toEqual(["Bass", "Vox", "Drums", "Keys"]);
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
  it("says each track's name, colour, height and switches, and takes the same calls", () => {
    const { tracks } = song();
    expect(tracks.agent.call("resize", ["Bass", 120], AGENT).ok).toBe(true);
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
        height: "auto",
        kind: "audio",
        muted: false,
        name: "Pad",
        soloed: false,
      },
      {
        armed: false,
        color: "none",
        folded: false,
        heard: false,
        height: "auto",
        kind: "audio",
        muted: false,
        name: "Drums",
        soloed: false,
      },
      {
        armed: false,
        color: "blue",
        folded: false,
        heard: true,
        height: 120,
        kind: "audio",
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

describe("where a track's parameters stand with no automation line", () => {
  const VOLUME = {
    default: 0,
    id: "volume",
    label: "Volume",
    max: 6,
    min: -70,
    step: 0.1,
    unit: "dB",
  } as const;
  const PAN = {
    default: 0,
    id: "pan",
    label: "Pan",
    max: 50,
    min: -50,
    step: 1,
  } as const;

  function mixed() {
    const sequence = createSequence(
      {
        id: "song",
        kind: "clips",
        label: "Song",
        lanes: [
          { id: "drums", label: "Drums" },
          { id: "bass", label: "Bass" },
        ],
        length: 32,
        step: 1,
      },
      { items: [] }
    );
    const history = createModelHistory();
    const tracks = createTracks({
      batch: history.batch,
      parameters: [VOLUME, PAN],
      sequence,
    });
    history.track(tracks);
    return { history, tracks };
  }

  it("is the parameter's default until the track holds a value", () => {
    const { tracks } = mixed();
    expect(tracks.value("drums", "volume")).toBe(0);
    expect(tracks.value("Drums", "pan")).toBe(0);
    expect(tracks.value("drums", "cutoff")).toBeUndefined();
    expect(tracks.value("nowhere", "volume")).toBeUndefined();
  });

  it("is set by id or by name, from a number or text, held to the range, one step of undo", () => {
    const { history, tracks } = mixed();
    expect(tracks.setValue("Drums", "Volume", "-6 dB", AGENT)).toMatchObject({
      ok: true,
      track: "Drums",
      volume: "-6.0 dB",
    });
    expect(tracks.value("drums", "volume")).toBe(-6);
    tracks.setValue("drums", "pan", 80);
    expect(tracks.value("drums", "pan")).toBe(50);
    history.undo();
    expect(tracks.value("drums", "pan")).toBe(0);
    history.undo();
    expect(tracks.value("drums", "volume")).toBe(0);
  });

  it("refuses a track, a parameter or a value it does not have, saying why", () => {
    const { tracks } = mixed();
    expect(tracks.setValue("Guitar", "volume", 0).ok).toBe(false);
    const parameter = tracks.setValue("drums", "cutoff", 0);
    expect(parameter.ok).toBe(false);
    expect(parameter.error).toContain("Volume, Pan");
    expect(tracks.setValue("drums", "volume", "loud").ok).toBe(false);
  });

  it("is set by an agent and read by one", () => {
    const { tracks } = mixed();
    expect(tracks.agent.actions).toContain("setValue");
    expect(tracks.agent.call("setValue", ["Bass", "Pan", -20], AGENT).ok).toBe(
      true
    );
    const read = tracks.agent.read() as {
      tracks: { name: string; values: Record<string, string> }[];
    };
    expect(read.tracks.find((track) => track.name === "Bass")?.values).toEqual({
      Pan: "-20",
      Volume: "0.0 dB",
    });
  });
});

describe("return tracks and the sends to them", () => {
  const VOLUME = {
    default: 0,
    id: "volume",
    label: "Volume",
    max: 6,
    min: -70,
    step: 0.1,
    unit: "dB",
  } as const;

  function withReturn() {
    const sequence = createSequence(
      {
        id: "song",
        kind: "clips",
        label: "Song",
        lanes: [
          { id: "drums", label: "Drums" },
          { id: "verb", label: "A Reverb" },
        ],
        length: 32,
        step: 1,
      },
      { items: [] }
    );
    const tracks = createTracks({
      initial: [{ id: "verb", kind: "return" }],
      parameters: [VOLUME],
      sequence,
    });
    return { sequence, tracks };
  }

  it("keep the returns after every other track, whatever adds or moves one", () => {
    const { sequence, tracks } = withReturn();
    const order = () => tracks.get().map((each) => each.name);
    expect(tracks.add("Bass", "A Reverb")).toMatchObject({
      ok: true,
      place: 2,
    });
    expect(order()).toEqual(["Drums", "Bass", "A Reverb"]);
    tracks.move("A Reverb", "up");
    expect(order()).toEqual(["Drums", "Bass", "A Reverb"]);
    tracks.move("Drums", 3);
    expect(order()).toEqual(["Bass", "Drums", "A Reverb"]);
    expect(sequence.lanes().map((lane) => lane.label)).toEqual([
      "Bass",
      "Drums",
      "A Reverb",
    ]);
  });

  it("name a new return by the next letter free", () => {
    const { tracks } = withReturn();
    tracks.add(undefined, undefined, undefined, "return");
    tracks.add(undefined, undefined, undefined, "return");
    expect(tracks.get().map((each) => each.name)).toEqual([
      "Drums",
      "A Reverb",
      "B Return",
      "C Return",
    ]);
  });

  it("put a return saved among the other tracks after them", () => {
    const sequence = createSequence(
      {
        id: "song",
        kind: "clips",
        label: "Song",
        lanes: [
          { id: "verb", label: "A Reverb" },
          { id: "drums", label: "Drums" },
        ],
        length: 32,
        step: 1,
      },
      { items: [] }
    );
    const tracks = createTracks({
      initial: [{ id: "verb", kind: "return" }],
      parameters: [VOLUME],
      sequence,
    });
    expect(tracks.get().map((each) => each.name)).toEqual([
      "Drums",
      "A Reverb",
    ]);
    expect(sequence.lanes().map((lane) => lane.id)).toEqual(["drums", "verb"]);
  });

  it("arm every track but a return, which records nothing", () => {
    const { tracks } = withReturn();
    expect((tracks.arm("A Reverb") as { error?: string }).error).toBe(
      "A return or a group records nothing: arm an audio or a MIDI track."
    );
    expect(tracks.trackOf("verb")?.armed).toBeFalsy();
    expect(tracks.arm(["drums", "verb"]).ok).toBe(true);
    expect(tracks.trackOf("drums")?.armed).toBe(true);
    expect(tracks.trackOf("verb")?.armed).toBeFalsy();
  });

  it("give every track but a return a send to each return, off until raised", () => {
    const { tracks } = withReturn();
    const drums = tracks.trackOf("drums");
    const verb = tracks.trackOf("verb");
    expect(drums && tracks.parameters(drums).map((each) => each.id)).toEqual([
      "volume",
      "send:verb",
    ]);
    expect(verb && tracks.parameters(verb).map((each) => each.id)).toEqual([
      "volume",
    ]);
    expect(tracks.value("drums", "send:verb")).toBe(SEND_OFF);
    expect(tracks.setValue("Drums", "Send A Reverb", "-12 dB").ok).toBe(true);
    expect(tracks.value("drums", "send:verb")).toBe(-12);
    expect(returnOfSend("send:verb")).toBe("verb");
    expect(returnOfSend("volume")).toBeUndefined();
  });

  it("are added by kind, and a send follows a return added", () => {
    const { tracks } = withReturn();
    expect(tracks.add("B Delay", undefined, {}, "return").ok).toBe(true);
    const drums = tracks.trackOf("drums");
    expect(drums && tracks.parameters(drums).map((each) => each.label)).toEqual(
      ["Volume", "Send A Reverb", "Send B Delay"]
    );
    expect(tracks.add("Bus", undefined, {}, "group").ok).toBe(true);
    expect(tracks.add("Odd", undefined, {}, "bus").ok).toBe(false);
  });

  it("leave a track the same list of parameters until it or the returns change", () => {
    const { tracks } = withReturn();
    const drums = tracks.trackOf("drums") as Track;
    const list = () => tracks.parameters(drums);
    const labels = () => list().map((each) => each.label);
    const first = list();
    // Another track's volume, as a drag of its fader moves it, and what a return holds beside its name.
    tracks.setValue("verb", "volume", -12);
    tracks.preFader("verb", true);
    expect(tracks.trackOf("drums")).toBe(drums);
    expect(list()).toBe(first);

    tracks.add("B Delay", undefined, {}, "return");
    expect(tracks.trackOf("drums")).toBe(drums);
    expect(labels()).toEqual(["Volume", "Send A Reverb", "Send B Delay"]);
    tracks.rename("A Reverb", "A Hall");
    expect(labels()).toEqual(["Volume", "Send A Hall", "Send B Delay"]);
    tracks.remove("B Delay");
    expect(labels()).toEqual(["Volume", "Send A Hall"]);
  });

  it("stay heard while another track is soloed, unless muted", () => {
    const { tracks } = withReturn();
    tracks.solo("drums");
    expect(tracks.heard("drums")).toBe(true);
    expect(tracks.heard("verb")).toBe(true);
    tracks.mute("verb");
    expect(tracks.heard("verb")).toBe(false);
  });

  it("take no clip", () => {
    const { sequence, tracks } = withReturn();
    holdKinds(sequence, { clip: () => "audio", lane: tracks.kindOf });
    const result = sequence.edit([
      {
        item: { id: "beat", lane: "verb", length: 4, name: "Beat", start: 0 },
        type: "add",
      },
    ]);
    expect(result.ok).toBe(false);
    expect(result.error).toContain("a return track");
  });

  it("each send is heard as a gain after the fader, nothing at its bottom", () => {
    const { tracks } = withReturn();
    tracks.setValue("drums", "send:verb", -6);
    const drums = tracks.trackOf("drums");
    const parameters = drums ? tracks.parameters(drums) : [];
    const mix = mixAt(drums ?? { id: "drums" }, parameters, () => [], true, 0);
    expect(mix.sends?.verb).toBeCloseTo(0.501, 3);
    tracks.setValue("drums", "send:verb", SEND_OFF);
    const off = tracks.trackOf("drums");
    expect(
      mixAt(off ?? { id: "drums" }, parameters, () => [], true, 0).sends?.verb
    ).toBe(0);
  });

  it("MIX-004 and MIX-007: take a return's sends before the fader, which a mute lets through and a solo elsewhere does not", () => {
    const { tracks } = withReturn();
    expect(tracks.preFader("drums").ok).toBe(false);
    expect(tracks.preFader("A Reverb")).toMatchObject({
      ok: true,
      preFader: true,
    });
    expect(tracks.trackOf("verb")?.preFader).toBe(true);
    expect(
      tracks.agent.call("preFader", ["A Reverb", false], AGENT)
    ).toMatchObject({
      preFader: false,
    });
    tracks.mute("drums", true);
    expect(tracks.heard("drums")).toBe(false);
    expect(tracks.heard("drums", true)).toBe(true);
    tracks.add("Bass");
    tracks.solo("Bass", true);
    expect(tracks.heard("drums", true)).toBe(false);
  });
});

describe("a track with no output", () => {
  const VOLUME = {
    default: 0,
    id: "volume",
    label: "Volume",
    max: 6,
    min: -70,
    step: 0.1,
    unit: "dB",
  } as const;
  const SYNTH = {
    device: "synth",
    id: "synth",
    instrument: true,
    state: {},
  } as const;

  function withoutInstrument() {
    const sequence = createSequence(
      {
        id: "song",
        kind: "clips",
        label: "Song",
        lanes: [
          { id: "keys", label: "Keys" },
          { id: "lead", label: "Lead" },
          { id: "verb", label: "A Reverb" },
        ],
        length: 32,
        step: 1,
      },
      { items: [] }
    );
    const points = createSequence(
      {
        id: "automation",
        kind: "points",
        label: "Automation",
        length: 32,
        step: 0.25,
      },
      {
        items: [
          { id: "fade", lane: "lead/volume", length: 0, start: 4, value: -12 },
        ],
      }
    );
    const tracks = createTracks({
      automation: points,
      devicesOf: (track) =>
        track.kind === "midi" ? [{ ...SYNTH, id: `${track.id}-synth` }] : [],
      initial: [
        { devices: [SYNTH], id: "keys", kind: "midi" },
        {
          automation: ["volume"],
          automationShown: true,
          id: "lead",
          kind: "midi",
          values: { volume: -6 },
        },
        { id: "verb", kind: "return" },
      ],
      parameters: [VOLUME],
      sequence,
      silent: true,
    });
    return { points, tracks };
  }
  const ids = (tracks: Tracks, track: string) =>
    tracks
      .parameters(
        tracks.trackOf(track) as NonNullable<ReturnType<Tracks["trackOf"]>>
      )
      .map((each) => each.id);

  it("MIX-024: a MIDI track with no instrument has no volume, pan or sends, its values and points kept for when it has one again", () => {
    const { points, tracks } = withoutInstrument();
    expect(ids(tracks, "keys")).toEqual(["volume", "send:verb"]);
    expect(ids(tracks, "lead")).toEqual([]);
    expect(tracks.setValue("lead", "volume", -3).ok).toBe(false);
    // Its points stay in a lane, hidden, so nothing shows of them.
    expect(points.lanes().some((lane) => lane.id === "lead/volume")).toBe(
      false
    );
    expect(
      points.lanes({ hidden: true }).some((lane) => lane.id === "lead/volume")
    ).toBe(true);
    expect(points.get().map((point) => point.id)).toEqual(["fade"]);
    tracks.setDevices("lead", [{ ...SYNTH, id: "lead-synth" }]);
    expect(ids(tracks, "lead")).toEqual(["volume", "send:verb"]);
    expect(tracks.value("lead", "volume")).toBe(-6);
    expect(points.lanes().some((lane) => lane.id === "lead/volume")).toBe(true);
  });

  it("MIX-024: a new MIDI track holds what it is given to start with, an instrument", () => {
    const { tracks } = withoutInstrument();
    tracks.add("Pad", undefined, undefined, "midi");
    const pad = tracks.trackOf("Pad");
    expect(pad?.devices?.[0]?.instrument).toBe(true);
    expect(ids(tracks, "Pad")).toContain("volume");
    tracks.add("Voice", undefined, undefined, "audio");
    expect(tracks.trackOf("Voice")?.devices).toBeUndefined();
  });
});
