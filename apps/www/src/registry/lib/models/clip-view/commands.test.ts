import { describe, expect, test } from "bun:test";
import { createModelHistory } from "../history";
import { createSequence, rollNotesOf } from "../sequence";
import { type ClipSource, createSources } from "../sources";
import { createClipView } from ".";

const RIFF: ClipSource = {
  id: "riff",
  kind: "midi",
  length: 8,
  notes: [
    { id: "a", lane: "60", length: 0.5, start: 0, velocity: 0.5 },
    // Off the sixteenths, as a fine drag leaves a note.
    { id: "b", lane: "64", length: 0.5, start: 1.1, velocity: 0.8 },
    { id: "c", lane: "67", length: 1, start: 2, velocity: 1 },
    { id: "d", lane: "61", length: 2, start: 4, velocity: 0.6 },
  ],
};

const arrangementOf = (items: Parameters<typeof createSequence>[1]) =>
  createSequence(
    {
      id: "arrangement",
      kind: "clips",
      label: "Arrangement",
      lanes: [{ id: "keys", label: "Keys" }],
      length: 32,
      step: 0.25,
    },
    items
  );

/** The clip view open on a clip of the riff, the transport at `beat`. */
const setup = (beat = 0) => {
  const sequence = arrangementOf({
    items: [
      {
        id: "one",
        lane: "keys",
        length: 8,
        name: "Riff",
        source: "riff",
        start: 0,
      },
    ],
  });
  const history = createModelHistory();
  const sources = createSources({
    batch: history.batch,
    initial: [RIFF],
    sequence,
  });
  history.track(sequence);
  history.track(sources);
  const view = createClipView({
    batch: history.batch,
    beat: () => beat,
    sequence,
    sources,
  });
  view.open("Riff");
  const notes = () =>
    Object.fromEntries(rollNotesOf(view.notes).map((note) => [note.id, note]));
  return { commands: view.commands, history, notes, view };
};

describe("createNoteCommands", () => {
  test("takes the notes named, else those selected, else every note, each command one step of undo", () => {
    const { commands, history, notes, view } = setup();
    // Nothing selected: every note, played backwards across their span, 0 to 6.
    expect(commands.reverse()).toMatchObject({ ok: true });
    expect(notes().a?.start).toBe(5.5);
    expect(notes().d?.start).toBe(0);
    history.undo();
    expect(notes().a?.start).toBe(0);
    // The selection: the highest of them becomes the lowest.
    view.notes.select(["a", "c"]);
    commands.invert();
    expect([notes().a?.pitch, notes().c?.pitch, notes().b?.pitch]).toEqual([
      67, 60, 64,
    ]);
    // Named, whatever is selected.
    commands.chance(0.5, ["d"]);
    expect(notes().d?.chance).toBe(0.5);
    expect(notes().a?.chance).toBeUndefined();
    history.undo();
    history.undo();
    expect(notes().a?.pitch).toBe(60);
    expect(commands.reverse("z")).toEqual({
      error: 'No note is "z".',
      ok: false,
    });
  });

  test("quantizes the starts to the grid shown, the snap on or off, and changes nothing already on it", () => {
    const { commands, history, notes, view } = setup();
    view.notesGrid.set("1/8");
    view.notesGrid.snap(false);
    expect(commands.agent.read()).toMatchObject({ grid: "1/8" });
    expect(commands.quantize()).toMatchObject({ ok: true });
    expect(notes().b).toMatchObject({ length: 0.5, start: 1 });
    expect(commands.quantize()).toEqual({ changed: 0, ok: true });
    history.undo();
    expect(notes().b?.start).toBe(1.1);
  });

  test("legato ends each note where the next starts, the last ones where the clip loops", () => {
    const { commands, notes, view } = setup();
    commands.legato();
    expect(notes().a?.length).toBe(1.1);
    expect(notes().c?.length).toBe(2);
    // The clip loops its whole source: the last note reaches its end.
    expect(notes().d?.length).toBe(4);
    view.loop([0, 5]);
    commands.legato(["d"]);
    expect(notes().d?.length).toBe(1);
  });

  test("splits at a place, or where the transport is in the clip's source, the pieces selected with the selection", () => {
    const { commands, notes, view } = setup(4.5);
    expect(commands.agent.read()).toMatchObject({ position: "2.1.3" });
    view.notes.select(["d"]);
    expect(commands.split()).toMatchObject({ ok: true });
    expect(notes().d).toMatchObject({ length: 0.5, start: 4 });
    expect(view.notes.selection()).toHaveLength(2);
    const [, piece] = view.notes.selection();
    expect(notes()[piece ?? ""]).toMatchObject({ length: 1.5, start: 4.5 });
    // A place in bars of the source, on the notes named.
    expect(commands.split("1.3.3", ["c"])).toMatchObject({ ok: true });
    expect(notes().c).toMatchObject({ length: 0.5, start: 2 });
    expect(commands.split("1.1.1", ["c"])).toEqual({
      error: "No note holds 1.1.1.",
      ok: false,
    });
  });

  test("chops, joins and stretches the notes asked for", () => {
    const { commands, notes, view } = setup();
    view.notes.select(["c"]);
    commands.chop(4);
    // Four sixteenths, the new ones selected with it.
    expect(view.notes.selection()).toHaveLength(4);
    expect(
      rollNotesOf(view.notes)
        .filter((note) => note.pitch === 67)
        .map((note) => [note.start, note.length])
    ).toEqual([
      [2, 0.25],
      [2.25, 0.25],
      [2.5, 0.25],
      [2.75, 0.25],
    ]);
    commands.join();
    expect(rollNotesOf(view.notes).filter((note) => note.pitch === 67)).toEqual(
      [expect.objectContaining({ id: "c", length: 1, start: 2 })]
    );
    // From where the earliest starts, twice as long.
    commands.stretch(2, ["a", "b"]);
    expect(notes().a).toMatchObject({ length: 1, start: 0 });
    expect(notes().b).toMatchObject({ length: 1, start: 2.2 });
    expect(commands.chop(1)).toMatchObject({ ok: false });
    expect(commands.stretch(0)).toMatchObject({ ok: false });
  });

  test("fits the notes to the scale lit, else the last one lit, and finds the notes out of it", () => {
    const { commands, notes, view } = setup();
    view.tools.scale("A major");
    view.tools.scale(null);
    expect(commands.agent.read()).toMatchObject({ scale: "A major" });
    // C and G are out of A major, E and C# in it.
    expect(commands.find({ scale: "out" })).toEqual({ ok: true, selected: 2 });
    expect(view.notes.selection()).toEqual(["a", "c"]);
    commands.fit();
    expect([notes().a?.pitch, notes().c?.pitch, notes().d?.pitch]).toEqual([
      59, 66, 61,
    ]);
  });

  test("steps the notes along the scale lit, else by semitones, and by octaves (MID-011)", () => {
    const { commands, notes, view } = setup();
    // No scale lit: semitones, C and C# down to B and C.
    commands.step(-1, ["a", "d"]);
    expect([notes().a?.pitch, notes().d?.pitch]).toEqual([59, 60]);
    commands.step(1, ["a", "d"]);
    // In A major, C (out of it) and C# both step down to B.
    view.tools.scale("A major");
    commands.agent.call("step", [-1, ["a", "d"]], {
      reason: "call",
      source: "agent",
    });
    expect([notes().a?.pitch, notes().d?.pitch]).toEqual([59, 59]);
    commands.octave(1, ["a"]);
    expect(notes().a?.pitch).toBe(71);
    expect(commands.step(0.5)).toMatchObject({ ok: false });
    expect(commands.octave("up")).toMatchObject({ ok: false });
  });

  test("ramps the velocities, from the earliest's to the latest's or as asked, never down to silence", () => {
    const { commands, notes } = setup();
    commands.ramp(0, 1, ["a", "b", "c"]);
    // 0 is no velocity to the notes: the quietest is a MIDI velocity of 1.
    expect(notes().a?.velocity).toBeCloseTo(1 / 127);
    expect(notes().b?.velocity).toBeCloseTo(0.55);
    expect(notes().c?.velocity).toBe(1);
    commands.ramp(undefined, undefined, ["c", "d"]);
    expect([notes().c?.velocity, notes().d?.velocity]).toEqual([1, 0.6]);
    expect(commands.ramp(2)).toMatchObject({ ok: false });
  });

  test("humanizes the notes, each start by up to what is asked either way and each velocity too", () => {
    const { commands, notes } = setup();
    expect(
      commands.humanize({ timing: "1/64", velocity: 0.1 }, ["c"])
    ).toMatchObject({ ok: true });
    const { c } = notes();
    expect(Math.abs((c?.start ?? 0) - 2)).toBeLessThanOrEqual(1 / 16);
    expect(c?.velocity).toBeGreaterThanOrEqual(0.9);
    expect(notes().a).toMatchObject({ start: 0, velocity: 0.5 });
    expect(commands.humanize("a lot")).toMatchObject({ ok: false });
  });

  test("deactivates and activates the notes, toggling them with none said", () => {
    const { commands, notes } = setup();
    commands.activate(false, ["d"]);
    expect(notes().d?.muted).toBe(true);
    commands.activate(undefined, ["c", "d"]);
    expect([notes().c?.muted, notes().d?.muted]).toEqual([true, true]);
    commands.activate(undefined, ["c", "d"]);
    expect([notes().c?.muted, notes().d?.muted]).toEqual([
      undefined,
      undefined,
    ]);
    expect(commands.chance(2)).toMatchObject({ ok: false });
  });

  test("deletes, inserts and repeats a stretch of time: two places, else what the notes asked for cover", () => {
    const { commands, history, notes, view } = setup();
    expect(commands.deleteTime()).toMatchObject({ ok: false });
    // Beats 1 to 2: b goes, what follows moves back a beat.
    expect(commands.deleteTime(["1.2", "1.3"])).toMatchObject({ ok: true });
    expect(notes().b).toBeUndefined();
    expect([notes().c?.start, notes().d?.start]).toEqual([1, 3]);
    history.undo();
    // What c covers: a beat of silence opened at 2.
    view.notes.select(["c"]);
    commands.insertTime();
    expect([notes().c?.start, notes().d?.start]).toEqual([3, 5]);
    history.undo();
    // Repeated right after itself, the copy selected.
    commands.duplicateTime(undefined, ["c"]);
    const [copy] = view.notes.selection();
    expect(notes()[copy ?? ""]).toMatchObject({
      length: 1,
      pitch: 67,
      start: 3,
    });
    expect(notes().d?.start).toBe(5);
    expect(commands.insertTime(["2.1", "1.1"])).toMatchObject({ ok: false });
  });

  test("duplicates the notes after themselves and selects the copies, as long as the clip has room", () => {
    const { commands, notes, view } = setup();
    view.notes.select(["a", "b"]);
    commands.duplicate();
    const copies = view.notes.selection();
    expect(copies.map((id) => notes()[id]?.start)).toEqual([
      1.6,
      expect.closeTo(2.7),
    ]);
    // d's copy ends where the clip does: no room after it for another.
    expect(commands.duplicate(["d"])).toMatchObject({ ok: true });
    expect(commands.duplicate()).toEqual({
      error: "The clip has no room after the notes for their copies.",
      ok: false,
    });
  });

  test("finds the notes that match, and says what it takes", () => {
    const { commands, view } = setup();
    expect(commands.find({ pitch: "C" })).toEqual({ ok: true, selected: 1 });
    expect(view.notes.selection()).toEqual(["a"]);
    commands.find({ pitch: ["C#", "E"] });
    expect(view.notes.selection()).toEqual(["b", "d"]);
    commands.find({ every: 2 });
    expect(view.notes.selection()).toEqual(["a", "c"]);
    commands.find({ length: ["1/8", "1/4"], velocity: [0.6, 1] });
    expect(view.notes.selection()).toEqual(["b", "c"]);
    commands.find({ invert: true, pitch: "C" });
    expect(view.notes.selection()).toEqual(["b", "c", "d"]);
    expect(commands.find({ pitch: "H" })).toMatchObject({ ok: false });
    expect(commands.find({ loud: true })).toMatchObject({ ok: false });
    expect(commands.find({ velocity: 0 })).toEqual({
      error: "No note matches.",
      ok: false,
    });
  });

  test("refuses every command while the clip view shows no MIDI clip, saying why", () => {
    const sequence = arrangementOf({ items: [] });
    const none = createClipView({
      sequence,
      sources: createSources({ initial: [], sequence }),
    });
    for (const result of [
      none.commands.reverse(),
      none.commands.deleteTime(["1.1", "1.2"]),
      none.commands.find({ pitch: "C" }),
    ]) {
      expect(result).toEqual({
        error: "The clip view shows no clip: open it on a MIDI clip.",
        ok: false,
      });
    }
  });

  test("an agent runs each command, on the notes it names, and reads what they take", () => {
    const { commands, notes, view } = setup();
    const agent = { reason: "agent", source: "agent" } as const;
    expect(commands.agent.component).toBe("note-commands");
    expect(commands.agent.read()).toEqual({
      count: 4,
      grid: expect.any(String),
      notes: "all",
      position: "1.1.1",
      scale: "C major",
    });
    expect(commands.agent.call("deactivate", [["a"]], agent)).toMatchObject({
      ok: true,
    });
    expect(notes().a?.muted).toBe(true);
    expect(commands.agent.call("chop", [2, ["d"]], agent)).toMatchObject({
      ok: true,
    });
    expect(notes().d?.length).toBe(1);
    expect(commands.agent.call("find", [{ active: false }], agent)).toEqual({
      ok: true,
      selected: 1,
    });
    expect(commands.agent.read()).toMatchObject({
      count: 1,
      notes: "selected",
    });
    expect(view.notes.selection()).toEqual(["a"]);
    expect(
      commands.agent.call("ramp", [0.2, 0.4, ["a", "c"]], agent)
    ).toMatchObject({ ok: true });
    expect(notes().c?.velocity).toBeCloseTo(0.4);
    expect(commands.agent.call("glue", [], agent)).toEqual({
      error: "The notes' commands have no glue.",
      ok: false,
    });
  });
});
