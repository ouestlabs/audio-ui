import { describe, expect, test } from "bun:test";
import { createClipView } from "@/models/clip-view";
import { createModelHistory } from "@/models/history";
import { createSequence, type Item } from "@/models/sequence";
import {
  type ClipSource,
  createSources,
  type MidiSource,
} from "@/models/sources";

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

const setup = (items?: Item[]) => {
  const sequence = createSequence(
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
      items: items ?? [
        {
          id: "beat",
          lane: "drums",
          length: 2,
          name: "Beat",
          source: "beat",
          start: 0,
        },
        {
          id: "one",
          lane: "keys",
          length: 8,
          name: "Chords",
          source: "chords",
          start: 0,
        },
        {
          id: "two",
          lane: "keys",
          length: 4,
          name: "Again",
          offset: 4,
          source: "chords",
          start: 8,
        },
      ],
    }
  );
  const history = createModelHistory();
  const sources = createSources({
    batch: history.batch,
    initial: [BEAT, CHORDS],
    sequence,
  });
  history.track(sequence);
  history.track(sources);
  const view = createClipView({ batch: history.batch, sequence, sources });
  return { history, sequence, sources, view };
};

const lanesOf = (items: readonly Item[]) => items.map((item) => item.lane);

describe("createClipView", () => {
  test("opens on the clip selected, and follows the selection while open", () => {
    const { sequence, view } = setup();
    expect(view.get()).toEqual({ clip: null, open: false });
    sequence.select(["one"]);
    // Closed, it shows nothing new.
    expect(view.get().clip).toBeNull();
    expect(view.open()).toMatchObject({ ok: true });
    expect(view.get()).toEqual({ clip: "one", open: true });
    sequence.select(["two"]);
    expect(view.shown()?.name).toBe("Again");
    // Nothing selected, it keeps the clip it shows.
    sequence.select([]);
    expect(view.get().clip).toBe("two");
    view.close();
    sequence.select(["beat"]);
    expect(view.get()).toEqual({ clip: "two", open: false });
    expect(view.open("Chords")).toMatchObject({ ok: true });
    expect(view.get().clip).toBe("one");
    expect(view.open("Nothing")).toMatchObject({ ok: false });
  });

  test("a clip taken away is shown no more", () => {
    const { sequence, view } = setup();
    view.open("Again");
    sequence.edit([{ id: "two", type: "remove" }]);
    expect(view.get()).toEqual({ clip: null, open: true });
  });

  test("its notes are the MIDI clip's source's, and the stretch it plays", () => {
    const { view } = setup();
    view.open("Again");
    expect(lanesOf(view.notes.get())).toEqual(["57", "60"]);
    expect(view.window()).toEqual([4, 8]);
    expect(view.notes.length()).toBe(8);
    expect(view.agent.read()).toEqual({
      clip: "Again",
      kind: "midi",
      open: true,
      plays: ["2.1.1", "3.1.1"],
    });
  });

  test("a sound has no notes, and an edit says why", () => {
    const { view } = setup();
    view.open("Beat");
    expect(view.notes.get()).toEqual([]);
    expect(
      view.notes.edit([
        { item: { lane: "60", length: 1, start: 0 }, type: "add" },
      ])
    ).toMatchObject({
      error: "The change was refused: Beat plays a sound: it has no notes.",
      ok: false,
    });
    expect(view.agent.read()).toMatchObject({ editable: false, kind: "audio" });
  });

  test("an edit is written to the clip's own source, one step, and undone", () => {
    const { history, sequence, sources, view } = setup();
    view.open("Again");
    expect(
      view.notes.edit([
        { item: { lane: "64", length: 1, start: 5 }, type: "add" },
      ])
    ).toMatchObject({ ok: true });
    const two = sequence.get().find((item) => item.id === "two");
    expect(two?.source).toBe("chords-2");
    expect(sources.source("chords-2")).toMatchObject({ kind: "midi" });
    expect(lanesOf((sources.source("chords-2") as MidiSource).notes)).toEqual([
      "57",
      "60",
      "64",
    ]);
    // The other clip still plays the notes as they were.
    expect(lanesOf((sources.source("chords") as MidiSource).notes)).toEqual([
      "57",
      "60",
    ]);
    // Its own now: a second edit copies nothing more.
    view.notes.edit([{ id: view.notes.get()[0]?.id ?? "", type: "remove" }]);
    expect(sources.get()).toHaveLength(3);
    history.undo();
    expect(lanesOf(view.notes.get())).toEqual(["57", "60", "64"]);
    history.undo();
    expect(sequence.get().find((item) => item.id === "two")?.source).toBe(
      "chords"
    );
    expect(lanesOf(view.notes.get())).toEqual(["57", "60"]);
    expect(sources.get()).toHaveLength(2);
  });

  test("a gesture's notes are drawn on the clip as it goes, and committed once", () => {
    const { history, sequence, sources, view } = setup();
    view.open("Chords");
    const one = () => sequence.get().find((item) => item.id === "one") as Item;
    const [first] = view.notes.get();
    view.notes.begin({ reason: "drag", source: "mouse" });
    view.notes.edit([
      { fields: { lane: "62" }, id: first?.id ?? "", type: "set" },
    ]);
    expect(sources.notesOf(one()).map((note) => note.pitch)).toEqual([62, 60]);
    // The source is not written until the gesture ends.
    expect(lanesOf((sources.source("chords") as MidiSource).notes)).toEqual([
      "57",
      "60",
    ]);
    view.notes.end();
    expect(sources.notesOf(one()).map((note) => note.pitch)).toEqual([62, 60]);
    expect(history.canUndo()).toBe(true);
    history.undo();
    expect(sources.notesOf(one()).map((note) => note.pitch)).toEqual([57, 60]);
  });

  test("a gesture dropped leaves the clip as it was", () => {
    const { sequence, sources, view } = setup();
    view.open("Chords");
    const [first] = view.notes.get();
    view.notes.begin({ reason: "drag", source: "mouse" });
    view.notes.edit([
      { fields: { lane: "62" }, id: first?.id ?? "", type: "set" },
    ]);
    view.notes.cancel();
    const one = sequence.get().find((item) => item.id === "one") as Item;
    expect(sources.notesOf(one).map((note) => note.pitch)).toEqual([57, 60]);
  });

  test("an agent opens and closes it", () => {
    const { view } = setup();
    expect(
      view.agent.call("open", ["Chords"], { reason: "agent", source: "agent" })
    ).toMatchObject({ ok: true });
    expect(view.agent.read()).toMatchObject({ clip: "Chords", open: true });
    view.agent.call("close", [], { reason: "agent", source: "agent" });
    expect(view.agent.read()).toMatchObject({ open: false });
  });
});
