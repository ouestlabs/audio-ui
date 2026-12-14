import { describe, expect, it } from "bun:test";
import {
  cellStart,
  changeLevel,
  changeVelocity,
  chopNotes,
  deleteTime,
  duplicateAfter,
  duplicateNotes,
  duplicateTime,
  findNotes,
  fitNotesToScale,
  holdNote,
  humanizeNotes,
  insertTime,
  invertNotes,
  joinNotes,
  keyboardEdit,
  legatoNotes,
  moveNotes,
  type Note,
  type NoteId,
  notesWithin,
  pasteNotes,
  quantizeNotes,
  rampVelocity,
  resizeNotes,
  reverseNotes,
  sameNotes,
  sanitizeNote,
  selectionSpan,
  setChance,
  setDeviation,
  snapEdgeDelta,
  spatialOrder,
  splitNotes,
  stepNotes,
  stretchNotes,
  toggleMuted,
} from "@/registry/primitives/piano-roll/edits.ts";

const bounds = { duration: 16, maxPitch: 72, minLength: 0.25, minPitch: 48 };

const note = (
  id: NoteId,
  start: number,
  length: number,
  pitch: number
): Note => ({
  id,
  length,
  pitch,
  start,
  velocity: 0.8,
});

const ids = (...list: NoteId[]) => new Set<NoteId>(list);

function counter(from = 100) {
  let next = from;
  return () => {
    next += 1;
    return next - 1;
  };
}

const byId = (notes: readonly Note[], id: NoteId) =>
  notes.find((each) => each.id === id);

describe("keeping a note on the roll", () => {
  it("holds it inside the timeline and the pitch range, at least the minimum long", () => {
    const kept = sanitizeNote(
      { id: 1, length: 0, pitch: 90.4, start: 20, velocity: 3 },
      bounds
    );
    expect(kept).toMatchObject({
      length: 0.25,
      pitch: 72,
      start: 15.75,
      velocity: 1,
    });
  });

  it("takes a length that is not a number for the minimum, and a start for zero", () => {
    const kept = sanitizeNote(
      { id: 1, length: Number.NaN, pitch: 60, start: Number.NaN },
      bounds
    );
    expect(kept).toMatchObject({ length: 0.25, start: 0, velocity: 1 });
  });

  it("holds a note it is given as it is: its own length, shorter than the minimum, only one with no length taking it", () => {
    const coarse = { ...bounds, minLength: 4 };
    expect(holdNote(note("a", 2, 0.25, 60), coarse)).toMatchObject({
      length: 0.25,
      start: 2,
    });
    expect(
      holdNote({ id: "b", length: 0, pitch: 90, start: 20 }, coarse)
    ).toMatchObject({ length: 4, pitch: 72, start: 12 });
    expect(holdNote(note("c", 15.9, 0.25, 60), coarse)).toMatchObject({
      length: 0.25,
      start: 15.75,
    });
  });
});

describe("moving notes", () => {
  const notes = [note("a", 2, 1, 60), note("b", 4, 2, 64), note("c", 8, 1, 70)];

  it("moves a group together, so a chord keeps its spacing", () => {
    const moved = moveNotes(notes, ids("a", "b"), 1, 2, bounds);
    expect(byId(moved, "a")).toMatchObject({ pitch: 62, start: 3 });
    expect(byId(moved, "b")).toMatchObject({ pitch: 66, start: 5 });
    expect(byId(moved, "c")).toBe(notes[2]);
  });

  it("stops the whole group where its most restricted note would leave the roll", () => {
    const left = moveNotes(notes, ids("a", "b"), -10, 0, bounds);
    expect(byId(left, "a")?.start).toBe(0);
    expect(byId(left, "b")?.start).toBe(2);
    const right = moveNotes(notes, ids("a", "b"), 100, 0, bounds);
    expect(byId(right, "b")).toMatchObject({ start: 14 });
    expect(byId(right, "a")).toMatchObject({ start: 12 });
    const up = moveNotes(notes, ids("a", "c"), 0, 20, bounds);
    expect(byId(up, "c")?.pitch).toBe(72);
    expect(byId(up, "a")?.pitch).toBe(62);
  });

  it("rounds a pitch move to a whole semitone", () => {
    expect(byId(moveNotes(notes, ids("a"), 0, 1.6, bounds), "a")?.pitch).toBe(
      62
    );
  });

  it("changes nothing when nothing is chosen", () => {
    expect(moveNotes(notes, ids(), 1, 1, bounds)).toStrictEqual(notes);
  });

  it("leaves the notes it was given as they were", () => {
    const before = structuredClone(notes);
    moveNotes(notes, ids("a"), 1, 1, bounds);
    expect(notes).toStrictEqual(before);
  });
});

describe("resizing notes", () => {
  const notes = [note("a", 2, 1, 60), note("b", 4, 2, 64)];

  it("moves the end, making notes longer or shorter", () => {
    const longer = resizeNotes(notes, ids("a"), "end", 1, bounds);
    expect(byId(longer, "a")?.length).toBe(2);
  });

  it("trims from the front while the end stays put", () => {
    const trimmed = resizeNotes(notes, ids("b"), "start", 0.5, bounds);
    expect(byId(trimmed, "b")).toMatchObject({ length: 1.5, start: 4.5 });
  });

  it("stops every note at the minimum length together", () => {
    const shorter = resizeNotes(notes, ids("a", "b"), "end", -10, bounds);
    expect(byId(shorter, "a")?.length).toBeCloseTo(0.25, 6);
    expect(byId(shorter, "b")?.length).toBeCloseTo(1.25, 6);
  });

  it("never lengthens a note already shorter than the minimum when an edge is pulled in", () => {
    const short = [note("s", 2, 0.25, 60)];
    const coarse = { ...bounds, minLength: 1 };
    expect(
      byId(resizeNotes(short, ids("s"), "end", -0.25, coarse), "s")
    ).toMatchObject({ length: 0.25, start: 2 });
    expect(
      byId(resizeNotes(short, ids("s"), "start", 0.25, coarse), "s")
    ).toMatchObject({ length: 0.25, start: 2 });
    expect(
      byId(resizeNotes(short, ids("s"), "end", 0.5, coarse), "s")?.length
    ).toBe(0.75);
  });

  it("does not push a note off the end of the timeline", () => {
    const edge = [note("z", 15, 0.5, 60)];
    expect(
      byId(resizeNotes(edge, ids("z"), "end", 5, bounds), "z")?.length
    ).toBe(1);
  });

  it("does not trim a note back past the start of the timeline", () => {
    const edge = [note("z", 0.5, 1, 60)];
    const trimmed = resizeNotes(edge, ids("z"), "start", -5, bounds);
    expect(byId(trimmed, "z")).toMatchObject({ length: 1.5, start: 0 });
  });

  it("finds how far an edge goes on the grid", () => {
    const grid = { offset: 0, step: 0.25 };
    expect(snapEdgeDelta(note("a", 2, 1, 60), "end", 0.4, grid)).toBeCloseTo(
      0.5,
      6
    );
    expect(snapEdgeDelta(note("a", 2, 1, 60), "start", -0.4, grid)).toBeCloseTo(
      -0.5,
      6
    );
  });
});

describe("copying notes", () => {
  const notes = [note("a", 2, 1, 60), note("b", 4, 2, 64)];

  it("copies where the originals are, under new ids", () => {
    const { copyOf, notes: next } = duplicateNotes(notes, ids("a"), counter());
    expect(next).toHaveLength(3);
    expect(copyOf.get("a")).toBe(100);
    expect(byId(next, 100)).toMatchObject({ pitch: 60, start: 2 });
  });

  it("repeats a phrase right after itself, one selection's length on", () => {
    const result = duplicateAfter(notes, ids("a", "b"), counter(), bounds);
    expect(result?.copies).toStrictEqual([100, 101]);
    expect(byId(result?.notes ?? [], 100)?.start).toBe(6);
    expect(byId(result?.notes ?? [], 101)?.start).toBe(8);
  });

  it("copies nothing when the roll leaves no room", () => {
    const end = [note("a", 15.9, 0.1, 60)];
    expect(duplicateAfter(end, ids("a"), counter(), bounds)).toBeNull();
    expect(duplicateAfter(notes, ids(), counter(), bounds)).toBeNull();
  });

  it("pastes a phrase from where asked, keeping its spacing", () => {
    const result = pasteNotes(
      [],
      [note("a", 2, 1, 60), note("b", 4, 1, 62)],
      8,
      counter(),
      bounds
    );
    expect(byId(result?.notes ?? [], 100)?.start).toBe(8);
    expect(byId(result?.notes ?? [], 101)?.start).toBe(10);
    expect(result?.pasted).toStrictEqual([100, 101]);
  });

  it("pastes a phrase back inside the roll when it would run past the end", () => {
    const result = pasteNotes([], [note("a", 0, 2, 60)], 15, counter(), bounds);
    expect(result?.notes[0]?.start).toBe(14);
    expect(pasteNotes([], [], 0, counter(), bounds)).toBeNull();
  });
});

describe("tidying notes", () => {
  it("quantizes the start onto the grid and keeps the length", () => {
    const grid = (value: number) => Math.round(value / 0.5) * 0.5;
    const notes = [note("a", 2.3, 1, 60), note("b", 2.3, 1, 62)];
    const next = quantizeNotes(notes, ids("a"), grid, bounds);
    expect(byId(next, "a")).toMatchObject({ length: 1, start: 2.5 });
    expect(byId(next, "b")).toBe(notes[1]);
  });

  it("keeps a quantized note inside the timeline", () => {
    const next = quantizeNotes(
      [note("a", 15.6, 1, 60)],
      ids("a"),
      () => 20,
      bounds
    );
    expect(next[0]?.start).toBe(15);
  });

  it("finds the cell a value falls in", () => {
    expect(cellStart(1.3, { offset: 0, step: 0.5 })).toBe(1);
    expect(cellStart(1.3, { offset: 0.1, step: 0.5 })).toBeCloseTo(1.1, 6);
    expect(cellStart(1.3, { offset: 0, step: 0 })).toBe(1.3);
  });

  it("makes notes meet, so a phrase plays without gaps", () => {
    const notes = [
      note("a", 0, 0.5, 60),
      note("b", 2, 0.5, 62),
      note("c", 4, 0.5, 64),
    ];
    const next = legatoNotes(notes, ids("a", "b", "c"), 0.25, 8);
    expect(next.map((each) => each.length)).toStrictEqual([2, 2, 4]);
    const open = legatoNotes(notes, ids("a", "b", "c"), 0.25);
    expect(open.map((each) => each.length)).toStrictEqual([2, 2, 0.5]);
  });

  it("joins notes of one pitch into one, from the earliest start to the latest end", () => {
    const notes = [
      note("a", 0, 1, 60),
      note("b", 2, 1, 60),
      note("c", 1, 1, 62),
    ];
    const next = joinNotes(notes, ids("a", "b"));
    expect(byId(next, "a")).toMatchObject({ length: 3, start: 0 });
    expect(byId(next, "b")).toBeUndefined();
    expect(byId(next, "c")).toBe(notes[2]);
  });

  it("joins nothing across pitches", () => {
    const notes = [note("a", 0, 1, 60), note("b", 2, 1, 62)];
    expect(joinNotes(notes, ids("a", "b"))).toHaveLength(2);
  });
});

describe("cutting notes", () => {
  it("splits where a note holds the time, the first piece keeping its id", () => {
    const { added, notes } = splitNotes(
      [note("a", 0, 4, 60)],
      ids("a"),
      1,
      counter()
    );
    expect(added).toStrictEqual([100]);
    expect(byId(notes, "a")).toMatchObject({ length: 1, start: 0 });
    expect(byId(notes, 100)).toMatchObject({ length: 3, start: 1 });
  });

  it("splits at each time given, ignoring the ones a note does not hold", () => {
    const { notes } = splitNotes(
      [note("a", 0, 4, 60)],
      ids("a"),
      [1, 2, 9],
      counter()
    );
    expect(notes.map((each) => each.length)).toStrictEqual([1, 1, 2]);
  });

  it("does not split at the edges of a note", () => {
    const { added } = splitNotes(
      [note("a", 0, 4, 60)],
      ids("a"),
      [0, 4],
      counter()
    );
    expect(added).toStrictEqual([]);
  });

  it("chops a held note into equal parts", () => {
    const { added, notes } = chopNotes(
      [note("a", 0, 4, 60)],
      ids("a"),
      4,
      counter(),
      0.25
    );
    expect(notes.map((each) => each.length)).toStrictEqual([1, 1, 1, 1]);
    expect(notes.map((each) => each.start)).toStrictEqual([0, 1, 2, 3]);
    expect(added).toHaveLength(3);
  });

  it("chops into as many parts as fit the minimum length", () => {
    const { notes } = chopNotes(
      [note("a", 0, 1, 60)],
      ids("a"),
      16,
      counter(),
      0.25
    );
    expect(notes).toHaveLength(4);
  });
});

describe("turning notes around", () => {
  const notes = [note("a", 0, 1, 60), note("b", 2, 2, 64)];

  it("plays them backwards, each landing where it would end", () => {
    const next = reverseNotes(notes, ids("a", "b"));
    expect(byId(next, "a")?.start).toBe(3);
    expect(byId(next, "b")?.start).toBe(0);
  });

  it("turns them upside down around the middle of their range", () => {
    const next = invertNotes(notes, ids("a", "b"));
    expect(byId(next, "a")?.pitch).toBe(64);
    expect(byId(next, "b")?.pitch).toBe(60);
  });

  it("changes nothing when nothing is chosen", () => {
    expect(reverseNotes(notes, ids())).toStrictEqual(notes);
    expect(invertNotes(notes, ids())).toStrictEqual(notes);
  });

  it("stretches around the earliest start, by a factor", () => {
    const next = stretchNotes(notes, ids("a", "b"), 2, bounds);
    expect(byId(next, "a")).toMatchObject({ length: 2, start: 0 });
    expect(byId(next, "b")).toMatchObject({ length: 4, start: 4 });
  });

  it("stretches around an anchor", () => {
    const next = stretchNotes(notes, ids("a", "b"), 0.5, bounds, 4);
    expect(byId(next, "b")).toMatchObject({ length: 1, start: 3 });
  });

  it("never lengthens a note already shorter than the minimum by squeezing it", () => {
    const short = [note("s", 2, 0.25, 60), note("t", 4, 2, 64)];
    const next = stretchNotes(short, ids("s", "t"), 0.5, {
      ...bounds,
      minLength: 1,
    });
    expect(byId(next, "s")).toMatchObject({ length: 0.25, start: 2 });
    expect(byId(next, "t")).toMatchObject({ length: 1, start: 3 });
  });

  it("stops a stretch where a note would leave the roll", () => {
    const next = stretchNotes(notes, ids("a", "b"), 100, bounds);
    expect(byId(next, "b")?.start).toBeCloseTo(8, 6);
    const end = (byId(next, "b")?.start ?? 0) + (byId(next, "b")?.length ?? 0);
    expect(end).toBeCloseTo(16, 6);
  });

  it("refuses a factor that is not positive", () => {
    expect(stretchNotes(notes, ids("a"), 0, bounds)).toStrictEqual(notes);
    expect(stretchNotes(notes, ids("a"), Number.NaN, bounds)).toStrictEqual(
      notes
    );
  });

  it("never makes a note shorter than the minimum", () => {
    const next = stretchNotes([note("a", 0, 1, 60)], ids("a"), 0.0001, bounds);
    expect(next[0]?.length).toBe(0.25);
  });
});

describe("fitting notes to a scale", () => {
  const major = { pitchClasses: [0, 2, 4, 5, 7, 9, 11], root: 0 };

  it("moves a note out of the scale to the nearest pitch in it, the lower of two as near", () => {
    const next = fitNotesToScale(
      [note("a", 0, 1, 61), note("b", 0, 1, 63)],
      ids("a", "b"),
      major,
      bounds
    );
    expect(byId(next, "a")?.pitch).toBe(60);
    expect(byId(next, "b")?.pitch).toBe(62);
  });

  it("leaves a note in the scale alone", () => {
    const notes = [note("a", 0, 1, 62)];
    expect(fitNotesToScale(notes, ids("a"), major, bounds)[0]).toBe(notes[0]);
  });

  it("leaves a note that would leave the roll", () => {
    const tight = { ...bounds, minPitch: 61 };
    const notes = [note("a", 0, 1, 61)];
    expect(fitNotesToScale(notes, ids("a"), major, tight)[0]?.pitch).toBe(61);
  });
});

describe("stepping notes", () => {
  const dMinor = { pitchClasses: [2, 4, 5, 7, 9, 10, 0], root: 2 };

  it("moves each note a step of the scale, one out of it to the next pitch in it", () => {
    // E up is F in D minor, F# (out of it) up is G, and down from E is D.
    const notes = [note("e", 0, 1, 64), note("fs", 1, 1, 66)];
    const up = stepNotes(notes, ids("e", "fs"), 1, dMinor, bounds);
    expect([byId(up, "e")?.pitch, byId(up, "fs")?.pitch]).toEqual([65, 67]);
    const down = stepNotes(notes, ids("e"), -1, dMinor, bounds);
    expect(byId(down, "e")?.pitch).toBe(62);
  });

  it("moves the notes by semitones, together, with no scale", () => {
    const notes = [note("a", 0, 1, 60), note("b", 0, 1, 64)];
    const up = stepNotes(notes, ids("a", "b"), 2, null, bounds);
    expect(up.map((each) => each.pitch)).toEqual([62, 66]);
  });

  it("leaves a note that would leave the roll", () => {
    const tight = { ...bounds, maxPitch: 64 };
    const notes = [note("e", 0, 1, 64)];
    expect(stepNotes(notes, ids("e"), 1, dMinor, tight)[0]?.pitch).toBe(64);
  });
});

describe("levels", () => {
  const notes = [
    note("a", 0, 1, 60),
    { ...note("b", 1, 1, 62), velocity: 0.2 },
  ];

  it("changes the velocity of a group and keeps their differences", () => {
    const next = changeVelocity(notes, ids("a", "b"), 0.1);
    expect(byId(next, "a")?.velocity).toBeCloseTo(0.9, 6);
    expect(byId(next, "b")?.velocity).toBeCloseTo(0.3, 6);
  });

  it("holds a level within 0 to 1", () => {
    expect(byId(changeVelocity(notes, ids("a"), 5), "a")?.velocity).toBe(1);
    expect(byId(changeVelocity(notes, ids("b"), -5), "b")?.velocity).toBe(0);
  });

  it("takes a note with no chance for one that always plays", () => {
    const next = changeLevel(notes, ids("a"), "chance", -0.25);
    expect(byId(next, "a")?.chance).toBe(0.75);
  });

  it("sets a chance and a deviation within their bounds", () => {
    expect(setChance(notes, ids("a"), 3)[0]?.chance).toBe(1);
    expect(setChance(notes, ids("a"), -3)[0]?.chance).toBe(0);
    expect(setDeviation(notes, ids("a"), 3)[0]?.deviation).toBe(1);
    expect(setDeviation(notes, ids("a"), -3)[0]?.deviation).toBe(-1);
  });

  it("ramps velocity from the earliest note to the latest", () => {
    const row = [note("a", 0, 1, 60), note("b", 1, 1, 60), note("c", 2, 1, 60)];
    const next = rampVelocity(row, ids("a", "b", "c"), 0.2, 1);
    const velocities = next.map((each) => each.velocity ?? 0);
    expect(velocities[0]).toBeCloseTo(0.2, 6);
    expect(velocities[1]).toBeCloseTo(0.6, 6);
    expect(velocities[2]).toBeCloseTo(1, 6);
  });

  it("gives every note the start of a ramp when they start together", () => {
    const chord = [note("a", 0, 1, 60), note("b", 0, 1, 64)];
    expect(
      rampVelocity(chord, ids("a", "b"), 0.3, 1).map((each) => each.velocity)
    ).toStrictEqual([0.3, 0.3]);
  });

  it("loosens timing and velocity by up to the amounts, from the random it is given", () => {
    const row = [note("a", 4, 1, 60)];
    const high = humanizeNotes(
      row,
      ids("a"),
      { timing: 0.1, velocity: 0.1 },
      bounds,
      () => 1
    );
    expect(high[0]?.start).toBeCloseTo(4.1, 6);
    expect(high[0]?.velocity).toBeCloseTo(0.9, 6);
    const low = humanizeNotes(
      row,
      ids("a"),
      { timing: 0.1, velocity: 0.1 },
      bounds,
      () => 0
    );
    expect(low[0]?.start).toBeCloseTo(3.9, 6);
    const first = humanizeNotes(
      [note("a", 0, 1, 60)],
      ids("a"),
      { timing: 1, velocity: 0 },
      bounds,
      () => 0
    );
    expect(first[0]?.start).toBe(0);
  });

  it("mutes the notes, and unmutes them when every one is", () => {
    const muted = toggleMuted(notes, ids("a", "b"));
    expect(muted.every((each) => each.muted)).toBe(true);
    expect(toggleMuted(muted, ids("a", "b")).every((each) => !each.muted)).toBe(
      true
    );
    const mixed = toggleMuted(
      [{ ...notes[0], muted: true } as Note, notes[1] as Note],
      ids("a", "b")
    );
    expect(mixed.every((each) => each.muted)).toBe(true);
  });
});

describe("keys on the notes", () => {
  const notes = [note("a", 2, 1, 60)];

  it("moves by a step with Left and Right, and by a semitone with Up and Down", () => {
    const right = keyboardEdit(
      notes,
      ids("a"),
      "ArrowRight",
      false,
      0.25,
      bounds
    );
    expect(right?.edit).toBe("move");
    expect(byId(right?.notes ?? [], "a")?.start).toBe(2.25);
    const down = keyboardEdit(
      notes,
      ids("a"),
      "ArrowDown",
      false,
      0.25,
      bounds
    );
    expect(byId(down?.notes ?? [], "a")?.pitch).toBe(59);
  });

  it("changes the length with Shift and Left or Right, and moves an octave with Shift and Up", () => {
    const longer = keyboardEdit(
      notes,
      ids("a"),
      "ArrowRight",
      true,
      0.25,
      bounds
    );
    expect(longer?.edit).toBe("resize");
    expect(byId(longer?.notes ?? [], "a")?.length).toBe(1.25);
    const octave = keyboardEdit(notes, ids("a"), "ArrowUp", true, 0.25, bounds);
    expect(byId(octave?.notes ?? [], "a")?.pitch).toBe(72);
  });

  it("does nothing for another key", () => {
    expect(keyboardEdit(notes, ids("a"), "a", false, 0.25, bounds)).toBeNull();
  });
});

describe("time", () => {
  const notes = [note("a", 0, 2, 60), note("b", 4, 2, 62), note("c", 8, 1, 64)];

  it("takes a stretch out, moving later notes back and trimming a note it crosses", () => {
    const next = deleteTime(notes, 1, 5);
    expect(byId(next, "a")).toMatchObject({ length: 1, start: 0 });
    expect(byId(next, "b")).toMatchObject({ length: 1, start: 1 });
    expect(byId(next, "c")).toMatchObject({ start: 4 });
  });

  it("drops a note the stretch holds whole", () => {
    expect(byId(deleteTime(notes, 3, 7), "b")).toBeUndefined();
  });

  it("changes nothing for a stretch with no length", () => {
    expect(deleteTime(notes, 3, 3)).toStrictEqual(notes);
  });

  it("opens silence, splitting a note it crosses and moving later notes on", () => {
    const next = insertTime(notes, 1, 2, counter(), 16);
    expect(byId(next, "a")).toMatchObject({ length: 1, start: 0 });
    expect(byId(next, 100)).toMatchObject({ length: 1, start: 3 });
    expect(byId(next, "b")?.start).toBe(6);
    expect(byId(next, "c")?.start).toBe(10);
  });

  it("cuts what runs past the end after opening silence", () => {
    const gone = insertTime([note("a", 14, 2, 60)], 0, 3, counter(), 16);
    expect(gone).toStrictEqual([]);
    const cut = insertTime(
      [note("a", 12, 2, 60), note("b", 14, 2, 62)],
      0,
      3,
      counter(),
      16
    );
    expect(byId(cut, "a")).toMatchObject({ length: 1, start: 15 });
    expect(byId(cut, "b")).toBeUndefined();
  });

  it("repeats a stretch right after itself", () => {
    const { added, notes: next } = duplicateTime(
      [note("a", 0, 2, 60), note("b", 4, 1, 62)],
      0,
      2,
      counter(),
      16
    );
    expect(added).toStrictEqual([100]);
    expect(byId(next, 100)).toMatchObject({ length: 2, start: 2 });
    expect(byId(next, "b")?.start).toBe(6);
  });

  it("repeats nothing for a stretch with no length", () => {
    expect(duplicateTime(notes, 2, 2, counter(), 16).added).toStrictEqual([]);
  });
});

describe("finding notes", () => {
  const notes = [
    { ...note("a", 0, 1, 60), velocity: 0.2 },
    { ...note("b", 1, 1, 61), velocity: 0.5 },
    { ...note("c", 2, 2, 62), muted: true, velocity: 0.9 },
    { ...note("d", 3, 1, 72), chance: 0.5, velocity: 0.9 },
  ];
  const major = { pitchClasses: [0, 2, 4, 5, 7, 9, 11], root: 0 };

  it("finds by pitch class, in any octave", () => {
    expect(findNotes(notes, { pitchClasses: [0] })).toStrictEqual(["a", "d"]);
  });

  it("finds by range of velocity, length and chance, ends included", () => {
    expect(findNotes(notes, { velocity: [0.5, 0.9] })).toStrictEqual([
      "b",
      "c",
      "d",
    ]);
    expect(findNotes(notes, { length: [2, 3] })).toStrictEqual(["c"]);
    expect(findNotes(notes, { chance: [0, 0.5] })).toStrictEqual(["d"]);
  });

  it("finds muted notes only, or active ones only", () => {
    expect(findNotes(notes, { muted: true })).toStrictEqual(["c"]);
    expect(findNotes(notes, { muted: false })).toStrictEqual(["a", "b", "d"]);
  });

  it("finds the notes in a scale, or out of it", () => {
    expect(
      findNotes(notes, { scale: { scale: major, within: false } })
    ).toStrictEqual(["b"]);
    expect(
      findNotes(notes, { scale: { scale: major, within: true } })
    ).toStrictEqual(["a", "c", "d"]);
  });

  it("finds every other one from an offset, in the order they play", () => {
    expect(findNotes(notes, { every: { count: 2, offset: 0 } })).toStrictEqual([
      "a",
      "c",
    ]);
    expect(findNotes(notes, { every: { count: 2, offset: 1 } })).toStrictEqual([
      "b",
      "d",
    ]);
  });

  it("finds what does not match when inverted", () => {
    expect(findNotes(notes, { invert: true, muted: true })).toStrictEqual([
      "a",
      "b",
      "d",
    ]);
  });

  it("finds every note for an empty query", () => {
    expect(findNotes(notes, {})).toHaveLength(4);
  });
});

describe("reading notes", () => {
  it("orders notes left to right, then top to bottom", () => {
    const ordered = spatialOrder([
      note("a", 1, 1, 60),
      note("b", 0, 1, 60),
      note("c", 0, 1, 64),
    ]);
    expect(ordered.map((each) => each.id)).toStrictEqual(["c", "b", "a"]);
  });

  it("tells whether two lists hold the same notes", () => {
    const one = [note("a", 0, 1, 60)];
    expect(sameNotes(one, [{ ...one[0] } as Note])).toBe(true);
    expect(sameNotes(one, [{ ...(one[0] as Note), pitch: 61 }])).toBe(false);
    expect(sameNotes(one, [])).toBe(false);
  });

  it("finds the notes within an area of time and rows", () => {
    const rowOf = (pitch: number) => 72 - pitch;
    const notes = [
      note("a", 0, 1, 60),
      note("b", 2, 1, 60),
      note("c", 0, 1, 70),
    ];
    expect(
      notesWithin(
        notes,
        { end: 1.5, firstRow: 10, lastRow: 14, start: 0.5 },
        rowOf
      )
    ).toStrictEqual(["a"]);
  });

  it("finds the time a selection covers", () => {
    const notes = [note("a", 2, 1, 60), note("b", 5, 2, 60)];
    expect(selectionSpan(notes, ids("a", "b"))).toStrictEqual({
      end: 7,
      start: 2,
    });
    expect(selectionSpan(notes, ids())).toBeNull();
  });
});
