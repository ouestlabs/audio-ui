import { describe, expect, it } from "bun:test";
import { type ClipEdit, createClips } from "@/models/clips";
import { createModelHistory } from "@/models/history";
import { createSelection } from "@/models/selection";
import { createSequence, type Item } from "@/models/sequence";
import { placesOf } from "@/models/time";

const places = placesOf({ beatsPerBar: 4, beatUnit: 4 });

/** Eight bars on two tracks: a beat of four bars, a groove of two from bar 3. */
function song() {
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
  const clips = createClips({
    onEdit: (edit) => edits.push(edit),
    places,
    selection,
    sequence,
  });
  const history = createModelHistory();
  history.track(sequence);
  return { clips, edits, history, selection, sequence };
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

  it("renames and colours whole clips, and refuses what is neither", () => {
    const { clips, selection, sequence } = song();
    selection.select(4, 8, ["Drums"]);
    clips.rename("Loop");
    clips.color("blue");
    expect(sequence.get().filter((item) => item.lane === "drums")).toEqual([
      expect.objectContaining({ color: "blue", length: 16, name: "Loop" }),
    ]);
    expect(errorOf(clips.rename("  "))).toContain("A clip's name is text");
    expect(errorOf(clips.color("teal"))).toContain("red, orange");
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
