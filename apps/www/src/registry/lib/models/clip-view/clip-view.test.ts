import { describe, expect, test } from "bun:test";
import { createModelHistory } from "../history";
import {
  createSequence,
  type Item,
  type RollNote,
  rollChange,
  rollNotesOf,
} from "../sequence";
import { type ClipSource, createSources, type MidiSource } from "../sources";
import { beatOfSource, createClipView, sourceBeatOf } from ".";

const CHORDS: ClipSource = {
  id: "chords",
  kind: "midi",
  length: 8,
  notes: [
    { id: "n1", lane: "57", length: 4, start: 0, velocity: 0.8 },
    { id: "n2", lane: "60", length: 4, start: 4 },
  ],
};
/** Two seconds at 120 bpm: four beats. */
const BEAT: ClipSource = {
  channels: [new Float32Array(88_200)],
  id: "beat",
  kind: "audio",
  rate: 44_100,
  tempo: 120,
};

const setup = (
  items?: Item[],
  play?: Parameters<typeof createClipView>[0]["play"]
) => {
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
  const view = createClipView({
    batch: history.batch,
    play,
    sequence,
    sources,
  });
  return { history, sequence, sources, view };
};

const lanesOf = (items: readonly Item[]) => items.map((item) => item.lane);
const AGENT = { reason: "agent", source: "agent" } as const;

describe("createClipView", () => {
  test("auditions a pitch through the instrument of the clip's track while its tools preview, letting it go as it closes", () => {
    const played: string[] = [];
    const { view } = setup(undefined, (tracks, event) => {
      played.push(`${event.on ? "on" : "off"} ${event.pitch} ${tracks}`);
    });
    // Closed, nothing sounds.
    view.audition(60, 0.8);
    expect(played).toEqual([]);
    view.open("Chords");
    view.audition(60, 0.8);
    expect(view.sounding()).toEqual([60]);
    expect(view.tools.agent.read()).toMatchObject({ sounding: ["C4"] });
    view.audition(60, 0);
    expect(view.sounding()).toEqual([]);
    // Previewing no more, what sounds is let go and a press sounds nothing.
    view.audition(64, 1);
    view.tools.preview(false);
    view.audition(67, 1);
    view.tools.preview(true);
    view.audition(62, 0.5);
    view.close();
    expect(played).toEqual([
      "on 60 keys",
      "off 60 ",
      "on 64 keys",
      "off 64 ",
      "on 62 keys",
      "off 62 ",
    ]);
    // A sound has no notes to audition.
    view.open("Beat");
    view.audition(60, 1);
    expect(view.sounding()).toEqual([]);
  });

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
      // A MIDI clip loops its whole source unless it says otherwise.
      loops: ["1.1.1", "3.1.1"],
      open: true,
      plays: ["2.1.1", "3.1.1"],
      sourceEnds: "3.1.1",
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

  test("a roll's drag refused from its first step leaves the notes free: a key's move after it is written, one step", () => {
    const { history, sequence, sources, view } = setup();
    view.open("Chords");
    const one = () => sequence.get().find((item) => item.id === "one") as Item;
    const [first, second] = rollNotesOf(view.notes) as [RollNote, RollNote];
    // Before the source's start: the notes refuse it, and the roll commits no drag it never moved.
    const drag = { reason: "drag", source: "mouse" };
    expect(
      rollChange(view.notes, [{ ...first, start: -1 }, second], drag)
    ).toMatchObject({ ok: false });
    const key = { reason: "keyboard", source: "keyboard" };
    expect(
      rollChange(view.notes, [{ ...first, start: 0.25 }, second], key)
    ).toMatchObject({ ok: true });
    expect(sources.notesOf(one()).map((note) => note.at)).toEqual([0.25, 4]);
    // Written to the clip's own source, copied for it on this first edit.
    const own = sources.source(one().source ?? "") as MidiSource;
    expect(own.notes.map((note) => note.start)).toEqual([0.25, 4]);
    history.undo();
    expect(sources.notesOf(one()).map((note) => note.at)).toEqual([0, 4]);
  });

  test("a drag of the notes ends with the clip shown: put back, never written, and the next clip's notes shown", () => {
    const { history, sequence, sources, view } = setup();
    view.open("Chords");
    const one = () => sequence.get().find((item) => item.id === "one") as Item;
    const [first, second] = rollNotesOf(view.notes) as [RollNote, RollNote];
    rollChange(view.notes, [{ ...first, pitch: 62 }, second], {
      reason: "drag",
      source: "mouse",
    });
    expect(sources.notesOf(one()).map((note) => note.pitch)).toEqual([62, 60]);
    sequence.select(["beat"]);
    expect(view.get().clip).toBe("beat");
    expect(view.notes.get()).toEqual([]);
    expect(sources.notesOf(one()).map((note) => note.pitch)).toEqual([57, 60]);
    // The roll's commit, when it comes, has no gesture to end.
    view.notes.end();
    expect(history.canUndo()).toBe(false);
    expect(lanesOf((sources.source("chords") as MidiSource).notes)).toEqual([
      "57",
      "60",
    ]);
  });

  test("trims an audio clip in its source, its sound where it was, one step", () => {
    const { history, sequence, view } = setup([
      {
        id: "beat",
        lane: "drums",
        length: 2,
        name: "Beat",
        offset: 1,
        source: "beat",
        start: 4,
      },
    ]);
    const beat = () => sequence.get()[0] as Item;
    view.open("Beat");
    expect(view.window()).toEqual([1, 3]);
    // The start a beat earlier: the clip begins a beat earlier in time.
    expect(view.trim([0, 3])).toMatchObject({ ok: true });
    expect(beat()).toMatchObject({ length: 3, offset: 0, start: 3 });
    // Past the sound's end, it stops there; on the step.
    view.trim([0.3, 9]);
    expect(beat()).toMatchObject({ length: 3.75, offset: 0.25, start: 3.25 });
    expect(view.window()).toEqual([0.25, 4]);
    history.undo();
    expect(beat()).toMatchObject({ length: 3, offset: 0, start: 3 });
    history.undo();
    expect(beat()).toMatchObject({ length: 2, offset: 1, start: 4 });
  });

  test("a trim keeps the clip at the arrangement's start or after, and a step long", () => {
    const { sequence, view } = setup([
      {
        id: "beat",
        lane: "drums",
        length: 2,
        name: "Beat",
        offset: 2,
        source: "beat",
        start: 1,
      },
    ]);
    view.open("Beat");
    view.trim([0, 4]);
    expect(sequence.get()[0]).toMatchObject({ length: 3, offset: 1, start: 0 });
    view.trim([3.9, 3.9]);
    expect(view.window()).toEqual([3.75, 4]);
  });

  test("a clip played backwards keeps its sound in place: its source's start is its end in time", () => {
    const { sequence, view } = setup([
      {
        id: "beat",
        lane: "drums",
        length: 4,
        name: "Beat",
        reversed: true,
        source: "beat",
        start: 8,
      },
    ]);
    view.open("Beat");
    view.trim([1, 4]);
    expect(sequence.get()[0]).toMatchObject({ length: 3, offset: 1, start: 8 });
    view.trim([1, 3]);
    expect(sequence.get()[0]).toMatchObject({ length: 2, offset: 1, start: 9 });
  });

  test("a drag of an edge is one gesture, committed once, or dropped", () => {
    const { history, sequence, view } = setup();
    view.open("Beat");
    const drag = { reason: "drag", source: "mouse" } as const;
    view.trim([0.5, 2], drag);
    view.trim([1, 2], drag);
    expect(view.window()).toEqual([1, 2]);
    expect(history.canUndo()).toBe(false);
    sequence.end();
    history.undo();
    expect(view.window()).toEqual([0, 2]);
    view.trim([0.5, 2], drag);
    sequence.cancel();
    expect(view.window()).toEqual([0, 2]);
  });

  test("an agent trims the clip shown in bars of its source, and reads where its source ends", () => {
    const { view } = setup();
    view.open("Beat");
    expect(view.agent.read()).toMatchObject({
      plays: ["1.1.1", "1.3.1"],
      sourceEnds: "2.1.1",
    });
    const agent = { reason: "agent", source: "agent" } as const;
    expect(view.agent.call("trim", ["1.2", null], agent)).toMatchObject({
      ok: true,
    });
    expect(view.agent.read()).toMatchObject({ plays: ["1.2.1", "1.3.1"] });
    expect(view.agent.call("trim", [null, "2.1"], agent)).toMatchObject({
      ok: true,
    });
    expect(view.window()).toEqual([1, 4]);
    expect(view.agent.call("trim", ["soon"], agent)).toMatchObject({
      ok: false,
    });
    expect(setup().view.agent.call("trim", ["1.1"], agent)).toMatchObject({
      error: "The clip view shows no clip.",
      ok: false,
    });
  });

  test("loops the clip shown over a stretch of its source, held to it, on the step, one step; a sound that played once loops from then", () => {
    const { history, sequence, view } = setup();
    view.open("Chords");
    // A MIDI clip loops its whole source unless it says otherwise.
    expect(view.loopWindow()).toEqual([0, 8]);
    expect(view.loop([2.1, 6])).toMatchObject({ ok: true });
    expect(view.loopWindow()).toEqual([2, 6]);
    expect(sequence.get()[1]?.loop).toEqual([2, 6]);
    // Past the source's end it stops there, a step long at least.
    view.loop([7.9, 12]);
    expect(view.loopWindow()).toEqual([7.75, 8]);
    history.undo();
    expect(view.loopWindow()).toEqual([2, 6]);
    view.open("Beat");
    expect(view.loopWindow()).toBeUndefined();
    view.loop([1, 3]);
    expect(view.loopWindow()).toEqual([1, 3]);
  });

  test("a drag of the brace is one gesture, committed once", () => {
    const { history, sequence, view } = setup();
    view.open("Chords");
    const drag = { reason: "drag", source: "mouse" } as const;
    view.loop([1, 5], drag);
    view.loop([2, 6], drag);
    expect(view.loopWindow()).toEqual([2, 6]);
    expect(history.canUndo()).toBe(false);
    sequence.end();
    history.undo();
    expect(view.loopWindow()).toEqual([0, 8]);
  });

  test("an agent loops the clip shown in bars of its source, over what it plays when it played once, and reads its loop", () => {
    const { view } = setup();
    view.open("Beat");
    const agent = { reason: "agent", source: "agent" } as const;
    expect(view.agent.read()).not.toHaveProperty("loops");
    expect(view.agent.call("loop", [], agent)).toMatchObject({ ok: true });
    expect(view.agent.read()).toMatchObject({ loops: ["1.1.1", "1.3.1"] });
    expect(view.agent.call("loop", ["1.2", null], agent)).toMatchObject({
      ok: true,
    });
    expect(view.loopWindow()).toEqual([1, 2]);
    expect(view.agent.call("loop", ["soon"], agent)).toEqual({
      error: `Loop takes places in bars of the clip's source, as "1.3".`,
      ok: false,
    });
  });

  test("a beat of the arrangement and a place of the source, for a clip, either way", () => {
    const clip: Item = { id: "c", lane: "a", length: 4, offset: 2, start: 8 };
    expect(sourceBeatOf(clip, 9)).toBe(3);
    expect(sourceBeatOf(clip, 0)).toBe(2);
    expect(sourceBeatOf(clip, 20)).toBe(6);
    expect(beatOfSource(clip, 3)).toBe(9);
    expect(beatOfSource(clip, 0)).toBe(8);
    const back = { ...clip, reversed: true };
    expect(sourceBeatOf(back, 9)).toBe(5);
    expect(beatOfSource(back, 5)).toBe(9);
  });

  test("what a roll shows of the notes: the source's length spread across it, an agent's window in bars of the source, no look", () => {
    const { sequence, view } = setup();
    expect(view.notesAxis.state().zoom).toBeNull();
    view.notesAxis.measure(56 + 160);
    // No clip shown, four bars across what the keys leave.
    expect(view.notesAxis.state().fit).toBe(10);
    view.open("Chords");
    expect(view.notesAxis.state().fit).toBe(20);
    expect(view.notesView.agent.actions).not.toContain("look");
    expect(view.notesView.agent.read()).toEqual({ shown: "1.1.1 to 3.1.1" });
    view.notesView.agent.call("zoomIn", [], AGENT);
    expect(view.notesView.agent.read()).toEqual({ shown: "1.3.1 to 2.3.1" });
    expect(view.notesView.asked()).toEqual([2, 6]);
    view.notes.select(["n2"]);
    view.notesView.agent.call("zoomToSelection", [], AGENT);
    expect(view.notesView.shown()).toEqual([4, 8]);
    // The rows' height, which Alt and the wheel zoom, held between their bounds.
    view.notesRows.zoomTo(100);
    expect(view.notesRows.state().rowHeight).toBe(32);
    // Opened on another clip, or again, a roll shows its notes whole.
    view.notesAxis.zoomTo(40);
    sequence.select(["two"]);
    expect(view.notesView.agent.read()).toEqual({ shown: "1.1.1 to 3.1.1" });
    expect(view.notesAxis.state().zoom).toBeNull();
  });

  test("lights the scale of the clip of notes shown, and keeps the one lit on it, one step", () => {
    const { history, sequence, view } = setup();
    const one = () => sequence.get().find((item) => item.id === "one");
    view.open("Chords");
    expect(view.tools.get().scale).toBeNull();
    expect(view.tools.scale("D dorian")).toMatchObject({ ok: true });
    expect(one()?.scale).toEqual({ name: "dorian", root: 2 });
    // Another clip with none puts it out, and the first lights it again.
    sequence.select(["two"]);
    expect(view.tools.get().scale).toBeNull();
    expect(
      sequence.get().find((item) => item.id === "two")?.scale
    ).toBeUndefined();
    sequence.select(["one"]);
    expect(view.tools.get().scale).toEqual({ name: "dorian", root: 2 });
    history.undo();
    expect(one()?.scale).toBeUndefined();
    expect(view.tools.get().scale).toBeNull();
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
