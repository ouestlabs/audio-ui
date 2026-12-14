import { describe, expect, it } from "bun:test";
import { createClipboard } from "../clipboard";
import { createModelHistory } from "../history";
import { createSelection } from "../selection";
import { createSequence, type Item } from "../sequence";
import { placesOf } from "../time";
import { type ClipEdit, createClips } from ".";

const places = placesOf({ beatsPerBar: 4, beatUnit: 4 });

/** Eight bars on two tracks: a beat of four bars, a groove of two from bar 3; `notes` names the clips that play notes. */
function song(notes: readonly string[] = []) {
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
    {
      items: [
        {
          fadeIn: 2,
          fadeOut: 2,
          id: "beat",
          lane: "drums",
          length: 16,
          name: "Beat",
          start: 0,
        },
        { id: "groove", lane: "bass", length: 8, name: "Groove", start: 8 },
      ],
    }
  );
  const selection = createSelection({ places, sequence });
  const edits: ClipEdit[] = [];
  const clipboard = createClipboard({ trackName: sequence.laneName });
  const clips = createClips({
    clipboard,
    onEdit: (edit) => edits.push(edit),
    places,
    selection,
    sequence,
    soundOf: (clip) => !notes.includes(clip.id),
  });
  const history = createModelHistory();
  history.track(sequence);
  return { clipboard, clips, edits, history, selection, sequence };
}

const shapes = (items: readonly Item[], lane = "drums") =>
  items
    .filter((item) => item.lane === lane)
    .map((item) => [item.start, item.length, item.offset ?? 0]);

const errorOf = (result: { ok: boolean }) =>
  (result as { error?: string }).error;

describe("the clips, cut", () => {
  it("splits at the insert marker, through the tracks selected, off the grid too", () => {
    const { clips, selection, sequence } = song();
    selection.place(5.3, "Drums");
    expect(clips.split().ok).toBe(true);
    const [first, second] = sequence.get().filter((i) => i.lane === "drums");
    expect([first?.start, first?.length, first?.fadeOut]).toEqual([0, 5.3, 0]);
    expect([second?.start, second?.offset, second?.fadeIn]).toEqual([
      5.3, 5.3, 0,
    ]);
    expect(shapes(sequence.get(), "bass")).toEqual([[8, 8, 0]]);
  });

  it("splits at both ends of the time selection, in one step of undo", () => {
    const { clips, history, selection, sequence } = song();
    selection.select(4, 10, ["Drums", "Bass"]);
    clips.split();
    expect(shapes(sequence.get())).toEqual([
      [0, 4, 0],
      [4, 6, 4],
      [10, 6, 10],
    ]);
    expect(shapes(sequence.get(), "bass")).toEqual([
      [8, 2, 0],
      [10, 6, 2],
    ]);
    history.undo();
    expect(shapes(sequence.get())).toEqual([[0, 16, 0]]);
  });

  it("says when there is nothing to cut", () => {
    const { clips, selection } = song();
    selection.place(20, "Drums");
    expect(errorOf(clips.split())).toBe("No clip to cut at 6.1.1.");
  });

  it("takes off the part of a clip that is in the time selection", () => {
    const { clips, selection, sequence } = song();
    selection.select(4, 8, ["Drums"]);
    clips.remove();
    expect(shapes(sequence.get())).toEqual([
      [0, 4, 0],
      [8, 8, 8],
    ]);
  });
});

describe("the clips, copied and joined", () => {
  it("duplicates clips after themselves and selects the copies", () => {
    const { clips, selection, sequence } = song();
    selection.selectClips(["Beat"]);
    clips.duplicate();
    expect(shapes(sequence.get())).toEqual([
      [0, 16, 0],
      [16, 16, 0],
    ]);
    expect(sequence.selection()).not.toContain("beat");
    expect(errorOf(clips.duplicate())).toContain("No room after 9.1.1");
  });

  it("duplicates a stretch of time over what follows, and selects it there", () => {
    const { clips, selection, sequence } = song();
    selection.select(0, 4, ["Drums"]);
    clips.duplicate();
    expect(shapes(sequence.get())).toEqual([
      [0, 4, 0],
      [4, 4, 0],
      [8, 8, 8],
    ]);
    expect(selection.get().range).toEqual([4, 8]);
  });

  it("joins a stretch into one clip that plays its parts", () => {
    const { clips, selection, sequence } = song();
    clips.split(6, "Beat");
    selection.select(4, 20, ["Drums"]);
    clips.consolidate();
    const joined = sequence.get().find((item) => item.parts);
    expect([joined?.start, joined?.length, joined?.name]).toEqual([
      4,
      16,
      "Beat",
    ]);
    expect(
      joined?.parts?.map((part) => [part.start, part.length, part.offset])
    ).toEqual([
      [0, 2, 4],
      [2, 10, 6],
    ]);
    expect(shapes(sequence.get())).toEqual([
      [0, 4, 0],
      [4, 16, 0],
    ]);
  });
});

describe("the clips, through the clipboard", () => {
  it("copies the clips selected and pastes them where the insert marker is, over what is there", () => {
    const { clipboard, clips, selection, sequence } = song();
    selection.selectClips(["Groove"]);
    expect(clips.copy()).toEqual({ copied: 1, ok: true });
    expect(clipboard.get()).toMatchObject({
      length: 8,
      time: false,
      tracks: ["bass"],
    });
    selection.place(20, "Bass");
    expect(clips.paste().ok).toBe(true);
    expect(shapes(sequence.get(), "bass")).toEqual([
      [8, 8, 0],
      [20, 8, 0],
    ]);
    expect(sequence.selection()).toHaveLength(1);
    expect(sequence.selection()).not.toContain("groove");
    // On the drums, the copy lands over the beat, which makes room.
    selection.place(12, "Drums");
    clips.paste();
    expect(shapes(sequence.get())).toEqual([
      [0, 12, 0],
      [12, 8, 0],
    ]);
  });

  it("cuts what the time selection holds, leaving a gap, and an undo keeps the copy", () => {
    const { clipboard, clips, history, selection, sequence } = song();
    selection.select(4, 8, ["Drums"]);
    expect(clips.cut().ok).toBe(true);
    expect(shapes(sequence.get())).toEqual([
      [0, 4, 0],
      [8, 8, 8],
    ]);
    expect(clipboard.get()?.clips).toMatchObject([
      { length: 4, offset: 4, start: 0 },
    ]);
    history.undo();
    expect(shapes(sequence.get())).toEqual([[0, 16, 0]]);
    expect(clipboard.get()?.length).toBe(4);
  });

  it("pastes a copy of every track on each its own, and trims what goes past the end", () => {
    const { clips, selection, sequence } = song();
    selection.select(8, 16, ["Drums", "Bass"]);
    clips.copy();
    selection.place(28, "Bass");
    expect(clips.paste().ok).toBe(true);
    expect(shapes(sequence.get())).toEqual([
      [0, 16, 0],
      [28, 4, 8],
    ]);
    expect(shapes(sequence.get(), "bass")).toEqual([
      [8, 8, 0],
      [28, 4, 0],
    ]);
    selection.place(32, "Bass");
    expect(errorOf(clips.paste())).toContain("No room at 9.1.1");
  });

  it("copies, cuts and pastes for an agent, only given a clipboard", () => {
    const { clips, sequence } = song();
    expect(clips.agent.actions).toContain("paste");
    clips.agent.call("copy", [["Groove"]], { reason: "call", source: "agent" });
    clips.agent.call("paste", ["7.1"], { reason: "call", source: "agent" });
    // The insert marker's track is the drums: the copy goes there.
    expect(shapes(sequence.get())).toEqual([
      [0, 16, 0],
      [24, 8, 0],
    ]);
    const bare = createClips({
      places,
      selection: createSelection({ places, sequence }),
      sequence,
    });
    expect(bare.agent.actions).not.toContain("copy");
    expect(errorOf(bare.copy("Beat"))).toContain("no clipboard");
  });
});

describe("the clips, dressed", () => {
  it("deactivates the part selected, and activates it again", () => {
    const { clips, selection, sequence } = song();
    selection.select(4, 8, ["Drums"]);
    clips.activate();
    expect(
      sequence
        .get()
        .filter((item) => item.lane === "drums")
        .map((item) => item.muted === true)
    ).toEqual([false, true, false]);
    clips.activate();
    expect(sequence.get().some((item) => item.muted)).toBe(false);
  });

  it("reverses a clip, and a cut of it keeps what each half plays", () => {
    const { clips, sequence } = song();
    clips.reverse("Beat");
    clips.split(4, "Beat");
    // Backwards, the first beats play the end of the source.
    expect(shapes(sequence.get())).toEqual([
      [0, 4, 12],
      [4, 12, 0],
    ]);
  });

  it("loops whole clips over what each shows, and plays them once again, its start back in its source", () => {
    const { clips, edits, sequence } = song();
    const groove = () => sequence.get().find((item) => item.name === "Groove");
    clips.loop(undefined, "Groove");
    expect(groove()?.loop).toEqual([0, 8]);
    expect(edits.at(-1)).toMatchObject({ type: "loop" });
    // Its start in a later turn: once again, the same beat of its source.
    sequence.edit([{ fields: { offset: 10 }, id: "groove", type: "set" }]);
    clips.loop(undefined, "Groove");
    expect(groove()).toMatchObject({ loop: null, offset: 2 });
    expect(
      clips.agent.call("loop", ["Groove"], { reason: "call", source: "agent" })
    ).toMatchObject({ ok: true });
    expect(groove()?.loop).toEqual([2, 10]);
  });

  it("renames and colours whole clips, and refuses what is neither", () => {
    const { clips, selection, sequence } = song();
    selection.select(4, 8, ["Drums"]);
    clips.rename("Loop");
    clips.color("blue");
    expect(sequence.get().filter((item) => item.lane === "drums")).toEqual([
      expect.objectContaining({ color: "blue", length: 16, name: "Loop" }),
    ]);
    expect(errorOf(clips.rename("  "))).toContain("A clip's name is text");
    expect(errorOf(clips.color("teal"))).toContain("a hex such as #3e63dd");
    clips.color("#A0522D");
    expect(sequence.get()[0]?.color).toBe("#a0522d");
    expect(errorOf(clips.color("#a0522"))).toContain("red, orange");
    clips.color("none");
    expect(sequence.get()[0]?.color).toBeUndefined();
  });
});

describe("the clips, asked by an agent", () => {
  it("does each on clips it names, and says it as an edit", () => {
    const { clips, edits, sequence } = song();
    clips.agent.call("deactivate", [["Groove"]], {
      reason: "call",
      source: "agent",
    });
    expect(edits).toEqual([
      { clips: ["groove"], source: "agent", type: "deactivate" },
    ]);
    expect(
      (sequence.agent.read().items as { active?: boolean }[]).filter(
        (item) => item.active === false
      )
    ).toHaveLength(1);
  });

  it("says when nothing is selected, and makes nothing a guard refuses", () => {
    const { clips, edits, sequence } = song();
    expect(errorOf(clips.remove())).toContain("Nothing is selected");
    sequence.guard((_, details) => details.cancel());
    expect(clips.remove("Beat").ok).toBe(false);
    expect(edits).toEqual([]);
    expect(sequence.get()).toHaveLength(2);
  });
});

describe("the clips, faded", () => {
  const drums = (sequence: ReturnType<typeof song>["sequence"]) =>
    sequence
      .get()
      .filter((item) => item.lane === "drums")
      .map((item) => [
        item.start,
        item.length,
        item.offset ?? 0,
        item.fadeIn ?? 0,
        item.fadeOut ?? 0,
        item.crossfade ?? 0,
      ]);
  /** The beat cut at bar 3, its halves crossfading from 7 to 9. */
  const pair = () => {
    const made = song();
    made.clips.unfade("Beat");
    made.clips.split(8, "Beat");
    made.selection.select(7, 9, ["Drums"]);
    made.clips.fade();
    return made;
  };

  it("fades an edge as far as the time selection goes over it", () => {
    const { clips, selection, sequence } = song();
    selection.select(6, 11, ["Bass"]);
    clips.fade();
    selection.select(12, 17, ["Bass"]);
    clips.fade();
    expect(sequence.get().find((item) => item.id === "groove")).toMatchObject({
      fadeIn: 3,
      fadeOut: 4,
    });
  });

  it("fades whole clips over a length, or a short one", () => {
    const { clips, sequence } = song();
    clips.fade(undefined, "Groove");
    expect(sequence.get()[1]).toMatchObject({ fadeIn: 0.25, fadeOut: 0.25 });
    clips.fade("1/1", "Groove");
    expect(sequence.get()[1]).toMatchObject({ fadeIn: 4, fadeOut: 4 });
    clips.unfade("Groove");
    expect(sequence.get()[1]).toMatchObject({ fadeIn: 0, fadeOut: 0 });
    expect(errorOf(clips.unfade("Groove"))).toBe(
      "No fade is in what is selected."
    );
    expect(errorOf(clips.fade("long", "Groove"))).toContain("long");
  });

  it("crossfades two clips that meet, each playing on under the other", () => {
    const { history, sequence } = pair();
    expect(drums(sequence)).toEqual([
      [0, 9, 0, 0, 2, 0],
      [7, 9, 7, 2, 0, 2],
    ]);
    history.undo();
    expect(drums(sequence)).toEqual([
      [0, 8, 0, 0, 0, 0],
      [8, 8, 8, 0, 0, 0],
    ]);
  });

  it("follows a fade dragged and an edge trimmed, on both clips", () => {
    const { sequence } = pair();
    const [left, right] = sequence.get().filter((i) => i.lane === "drums");
    const set = (id: string | undefined, fields: Partial<Item>) =>
      sequence.edit([{ fields, id: id as string, type: "set" }]);
    set(right?.id, { fadeIn: 3 });
    expect(drums(sequence)).toEqual([
      [0, 10, 0, 0, 3, 0],
      [7, 9, 7, 3, 0, 3],
    ]);
    set(left?.id, { fadeOut: 4 });
    expect(drums(sequence)[1]).toEqual([6, 10, 6, 4, 0, 4]);
    set(left?.id, { fadeOut: 1 });
    expect(drums(sequence)[1]).toEqual([9, 7, 9, 1, 0, 1]);
    set(left?.id, { length: 9.5 });
    expect(drums(sequence)).toEqual([
      [0, 9.5, 0, 0, 0.5, 0],
      [9, 7, 9, 0.5, 0, 0.5],
    ]);
  });

  it("is taken off in its middle, and goes when a clip leaves", () => {
    const first = pair();
    first.clips.unfade();
    expect(drums(first.sequence)).toEqual([
      [0, 8, 0, 0, 0, 0],
      [8, 8, 8, 0, 0, 0],
    ]);
    const second = pair();
    const right = second.sequence.get().find((item) => item.crossfade);
    second.sequence.edit([
      { fields: { start: 20 }, id: right?.id as string, type: "set" },
    ]);
    expect(drums(second.sequence)).toEqual([
      [0, 9, 0, 0, 2, 0],
      [20, 9, 7, 2, 0, 0],
    ]);
  });

  it("is held by the start of the later clip's source", () => {
    const { clips, selection, sequence } = song();
    sequence.edit([
      {
        item: { id: "new", lane: "drums", length: 8, name: "New", start: 16 },
        type: "add",
      },
    ]);
    selection.select(15, 18, ["Drums"]);
    clips.fade();
    // Nothing of it is before its start: the crossfade is all after.
    expect(drums(sequence)).toEqual([
      [0, 18, 0, 2, 2, 0],
      [16, 8, 0, 2, 0, 2],
    ]);
  });
});

describe("the clips of notes", () => {
  it("neither fade nor reverse, and say why", () => {
    const { clips, sequence } = song(["beat", "groove"]);
    expect(errorOf(clips.fade(undefined, "Groove"))).toBe(
      "Notes have no fades: only a clip of sound fades in and out."
    );
    expect(errorOf(clips.unfade("Beat"))).toBe(
      "Notes have no fades: only a clip of sound fades in and out."
    );
    expect(errorOf(clips.reverse("Beat"))).toBe(
      "Notes do not reverse: only a clip of sound plays backwards."
    );
    expect(sequence.get().some((item) => item.reversed)).toBe(false);
  });

  it("leave the clips of sound asked with them to be changed alone", () => {
    const { clips, sequence } = song(["groove"]);
    expect(clips.reverse(["Beat", "Groove"]).ok).toBe(true);
    const reversed = sequence
      .get()
      .filter((item) => item.reversed)
      .map((item) => item.id);
    expect(reversed).toEqual(["beat"]);
  });
});

describe("a clip's gain", () => {
  it("is set in dB, whole, and 0 leaves it out", () => {
    const { clips, history, sequence } = song();
    expect(clips.gain(-6, "Beat").ok).toBe(true);
    expect(sequence.get().find((item) => item.id === "beat")?.gain).toBe(-6);
    expect(clips.gain(0, "Beat").ok).toBe(true);
    expect(
      sequence.get().find((item) => item.id === "beat")?.gain
    ).toBeUndefined();
    history.undo();
    expect(sequence.get().find((item) => item.id === "beat")?.gain).toBe(-6);
  });

  it("refuses a value out of its range, and notes", () => {
    const { clips } = song(["groove"]);
    expect(errorOf(clips.gain(30, "Beat"))).toBe(
      "A clip's gain is a number of dB from -70 to +24. 30 is not."
    );
    expect(errorOf(clips.gain("-3", "Beat"))).toContain("is not");
    expect(errorOf(clips.gain(-3, "Groove"))).toBe(
      "Notes have no gain of their own: only a clip of sound does."
    );
  });
});

describe("a clip's transposition", () => {
  it("moves a clip of notes by whole semitones, 0 leaves it out", () => {
    const { clips, sequence } = song(["groove"]);
    expect(clips.transpose(3, "Groove").ok).toBe(true);
    expect(sequence.get().find((item) => item.id === "groove")?.transpose).toBe(
      3
    );
    expect(clips.transpose(0, "Groove").ok).toBe(true);
    expect(
      sequence.get().find((item) => item.id === "groove")?.transpose
    ).toBeUndefined();
  });

  it("refuses half a semitone, too far, and a clip of sound", () => {
    const { clips } = song(["groove"]);
    expect(errorOf(clips.transpose(0.5, "Groove"))).toContain("0.5 is not");
    expect(errorOf(clips.transpose(60, "Groove"))).toContain("60 is not");
    expect(errorOf(clips.transpose(2, "Beat"))).toBe(
      "A clip of sound transposes in Beats or Tones: in Repitch its pitch moves with its speed. Set its warp first."
    );
  });
});

describe("a clip's swing (MID-012)", () => {
  it("swings a clip of notes from 0 to 100 by sixteenths or eighths, its own kept when none is asked, 0 and sixteenths left out", () => {
    const { clips, sequence } = song(["groove"]);
    const groove = () => sequence.get().find((item) => item.id === "groove");
    expect(clips.swing(60, "Groove").ok).toBe(true);
    expect(groove()).toMatchObject({ swing: 60 });
    expect(groove()?.swingStep).toBeUndefined();
    expect(
      clips.agent.call("swing", [40, "Groove", 0.5], {
        reason: "call",
        source: "agent",
      }).ok
    ).toBe(true);
    expect(groove()).toMatchObject({ swing: 40, swingStep: 0.5 });
    // Its step left out, the clip keeps its own.
    expect(clips.swing(70, "Groove").ok).toBe(true);
    expect(groove()).toMatchObject({ swing: 70, swingStep: 0.5 });
    expect(clips.swing(0, "Groove").ok).toBe(true);
    expect(groove()?.swing).toBeUndefined();
  });

  it("a clip joined from swung clips swings as the first, in its scale", () => {
    const { clips, selection, sequence } = song(["groove"]);
    clips.swing(50, "Groove", {}, 0.5);
    sequence.edit([
      {
        fields: { scale: { name: "minor", root: 9 } },
        id: "groove",
        type: "set",
      },
    ]);
    selection.select(8, 16, ["Bass"]);
    clips.consolidate();
    expect(sequence.get().find((item) => item.parts)).toMatchObject({
      scale: { name: "minor", root: 9 },
      swing: 50,
      swingStep: 0.5,
    });
  });

  it("refuses a swing out of range, another step, and a clip of sound", () => {
    const { clips } = song(["groove"]);
    expect(errorOf(clips.swing(120, "Groove"))).toContain("120 is not");
    expect(errorOf(clips.swing(50, "Groove", {}, 1 / 3))).toContain(
      "is neither"
    );
    expect(errorOf(clips.swing(50, "Beat"))).toBe(
      "A clip of sound has no swing: only a clip of notes does."
    );
  });
});

describe("a clip of sound's warp (CLP-015)", () => {
  it("plays in Repitch, Beats or Tones, one step, notes having none", () => {
    const { clips, history, sequence } = song(["groove"]);
    const beat = () => sequence.get().find((item) => item.id === "beat");
    expect(clips.warp("beats", ["beat"]).ok).toBe(true);
    expect(beat()?.warp).toBe("beats");
    expect(clips.warp("repitch", ["beat"]).ok).toBe(true);
    expect(beat()?.warp).toBeUndefined();
    history.undo();
    expect(beat()?.warp).toBe("beats");
    expect(errorOf(clips.warp("stretch", ["beat"]))).toContain("repitch");
    expect(errorOf(clips.warp("tones", ["groove"]))).toContain("Notes");
  });

  it("transposes a sound in Beats or Tones only, its speed kept", () => {
    const { clips, sequence } = song();
    expect(errorOf(clips.transpose(3, ["beat"]))).toContain("Beats or Tones");
    clips.warp("tones", ["beat"]);
    expect(clips.transpose(3, ["beat"]).ok).toBe(true);
    expect(sequence.get().find((item) => item.id === "beat")?.transpose).toBe(
      3
    );
  });
});
