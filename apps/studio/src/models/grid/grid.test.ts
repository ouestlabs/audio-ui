import { describe, expect, it } from "bun:test";
import {
  createClipHandlers,
  snapPointsOf,
} from "@/models/arrangement/clip-drag";
import { createTimeAxis } from "@/models/axis";
import { createGrid } from "@/models/grid";
import { createModelHistory } from "@/models/history";
import { createMeter } from "@/models/meter";
import { createSelection } from "@/models/selection";
import { createSequence } from "@/models/sequence";
import { createTracks } from "@/models/tracks";

/** Eight bars over 640 px: 20 px a beat, where the adaptive grid is a half note. */
function grid() {
  const axis = createTimeAxis({ duration: 32 });
  axis.measure(640);
  return { axis, grid: createGrid(axis) };
}

describe("the grid", () => {
  it("follows the zoom until it is fixed, and its neighbours fix it where it was", () => {
    const { axis, grid: made } = grid();
    expect(made.stepName()).toBe("1/2");
    made.narrower();
    expect(made.get().division).toBe("1/4");
    axis.zoomTo(300);
    expect(axis.snapStep(0.25)).toBe(1);
    made.set("adaptive");
    expect(axis.state().grid).toBe(0.125);
    made.set("2 bars");
    expect(axis.snapStep(0.25)).toBe(8);
  });

  it("goes in triplets and off, and draws no lines that would touch", () => {
    const { axis, grid: made } = grid();
    made.set("1/32");
    expect(axis.state().lines * axis.state().drawn).toBeGreaterThanOrEqual(8);
    made.set("1/8");
    made.triplets();
    expect(made.stepName()).toBe("1/8 T");
    expect(axis.snapStep(0.25)).toBeCloseTo(1 / 3);
    made.snap(false);
    expect(axis.snapStep(0.25)).toBe(0);
  });

  it("says what it can be, and when it goes no further", () => {
    const { grid: made } = grid();
    const refused = made.agent.call("set", ["1/7"], {
      reason: "call",
      source: "agent",
    });
    expect((refused as { error: string }).error).toContain("adaptive, 4 bars");
    made.set("1/32");
    expect((made.narrower() as { error: string }).error).toBe(
      "The grid is as narrow as it goes: 1/32."
    );
  });
});

describe("the clips dragged", () => {
  const song = () =>
    createSequence(
      {
        id: "song",
        kind: "clips",
        label: "Song",
        lanes: [
          { id: "a", label: "A" },
          { id: "b", label: "B" },
          { id: "c", label: "C" },
        ],
        length: 32,
        step: 1,
      },
      {
        items: [
          { id: "one", lane: "a", length: 4, start: 4 },
          { id: "two", lane: "b", length: 4, start: 10 },
        ],
      }
    );
  const value = (start: number) => ({ length: 4, offset: 0, start });
  const places = (sequence: ReturnType<typeof song>) =>
    sequence.get().map((item) => [item.lane, item.start]);
  const onto = (track: string) => {
    const lane = document.createElement("div");
    lane.setAttribute("data-track", track);
    return lane;
  };
  const details = {
    cancel: () => undefined,
    clip: "one",
    reason: "drag",
    target: "move",
  };

  it("move together, held by the song's start and its last track, in one commit", () => {
    const sequence = song();
    const on = createClipHandlers(sequence);
    let commits = 0;
    sequence.subscribe((change) => {
      commits += change.type === "commit" ? 1 : 0;
    });
    sequence.select(["one", "two"]);
    on.onClipChange(value(0), details);
    expect(places(sequence)).toEqual([
      ["a", 0],
      ["b", 6],
    ]);
    on.onClipCommitted(value(0), { clip: "one", lane: onto("c") });
    expect(places(sequence)).toEqual([
      ["b", 0],
      ["c", 6],
    ]);
    expect(commits).toBe(1);
  });

  it("are copied where they are dropped, the copies selected", () => {
    const sequence = song();
    const on = createClipHandlers(sequence);
    sequence.select(["one", "two"]);
    on.onClipChange(value(16), details);
    on.onClipCommitted(value(16), { clip: "one", copy: true });
    expect(places(sequence)).toEqual([
      ["a", 4],
      ["b", 10],
      ["a", 16],
      ["b", 22],
    ]);
    expect(sequence.selection()).not.toContain("one");
  });

  it("go to new tracks, dropped under the last one, in one step", () => {
    const sequence = song();
    const selection = createSelection({
      places: createMeter({ length: 32 }),
      sequence,
    });
    const history = createModelHistory();
    const tracks = createTracks({ batch: history.batch, selection, sequence });
    history.track(tracks);
    history.track(sequence);
    const on = createClipHandlers(sequence, tracks);
    const under = document.createElement("div");
    under.setAttribute("data-under-tracks", "");
    const lane = document.createElement("div");
    under.append(lane);
    sequence.select(["one", "two"]);
    on.onClipChange(value(8), details);
    on.onClipCommitted(value(8), { clip: "one", lane });
    // One each, as far apart as they were.
    expect(tracks.get().map((track) => track.name)).toEqual([
      "A",
      "B",
      "C",
      "Track 4",
      "Track 5",
    ]);
    expect(places(sequence)).toEqual([
      ["track-1", 8],
      ["track-2", 14],
    ]);
    expect(sequence.selection()).toEqual(["one", "two"]);
    history.undo();
    expect(tracks.get()).toHaveLength(3);
    expect(places(sequence)).toEqual([
      ["a", 4],
      ["b", 10],
    ]);
    expect(history.canUndo()).toBe(false);
    // The one lowest held: one new track is enough.
    sequence.select(["one", "two"]);
    on.onClipCommitted(value(10), { clip: "two", copy: true, lane });
    expect(tracks.get()).toHaveLength(4);
    expect(places(sequence)).toEqual([
      ["a", 4],
      ["c", 4],
      ["b", 10],
      ["track-3", 10],
    ]);
    // Refused, they stay where they were, and no track is left.
    history.undo();
    const stop = sequence.guard((_, told) => told.cancel());
    sequence.select(["one"]);
    on.onClipCommitted(value(4), { clip: "one", lane });
    stop();
    expect(tracks.get()).toHaveLength(3);
    expect(places(sequence)[0]).toEqual(["a", 4]);
    expect(sequence.selection()).toEqual(["one"]);
  });

  it("are drawn where the drop puts them while the move goes on, held by the tracks there are", () => {
    const sequence = song();
    const on = createClipHandlers(sequence);
    const view = document.createElement("div");
    view.setAttribute("data-timeline-viewport", "");
    const lanes = new Map(
      ["a", "b", "c"].map((track) => {
        const lane = onto(track);
        lane.setAttribute("data-timeline-lane", "");
        view.append(lane);
        return [track, lane] as const;
      })
    );
    const drawn: [string, string | null][] = [];
    const carry = (clip: string, lane: Element | null) => {
      drawn.push([clip, lane?.getAttribute("data-track") ?? null]);
    };
    sequence.select(["one", "two"]);
    on.onClipChange(value(4), { ...details, carry, lane: lanes.get("b") });
    expect(drawn).toEqual([
      ["one", "b"],
      ["two", "c"],
    ]);
    // Over the last track, the one under it is held there: the one moved goes no further.
    drawn.length = 0;
    on.onClipChange(value(4), { ...details, carry, lane: lanes.get("c") });
    expect(drawn).toEqual([
      ["one", "b"],
      ["two", "c"],
    ]);
    on.onClipCommitted(value(4), { clip: "one", lane: lanes.get("c") });
    expect(places(sequence)).toEqual([
      ["b", 4],
      ["c", 10],
    ]);
  });

  it("held under the last track, open a row there for each track the drop makes, a clip drawn on each", () => {
    const sequence = song();
    const on = createClipHandlers(sequence);
    const view = document.createElement("div");
    view.setAttribute("data-timeline-viewport", "");
    const under = document.createElement("div");
    under.setAttribute("data-under-tracks", "");
    const lane = document.createElement("div");
    lane.setAttribute("data-timeline-lane", "");
    under.append(lane);
    view.append(under);
    const drawn: unknown[] = [];
    sequence.select(["one", "two"]);
    on.onClipChange(value(4), {
      ...details,
      carry: (clip, at, row) => {
        drawn.push([clip, at === lane, row]);
      },
      lane,
    });
    expect(under.style.getPropertyValue("--drop-rows")).toBe("2");
    expect(drawn).toEqual([
      ["one", true, { index: 0, rows: 2 }],
      ["two", true, { index: 1, rows: 2 }],
    ]);
  });

  it("take a fade together, one's handle dragged", () => {
    const sequence = song();
    const on = createClipHandlers(sequence);
    sequence.select(["one", "two"]);
    on.onClipChange(
      { ...value(4), fadeIn: 2, fadeInShape: "smooth" },
      { ...details, target: "fade-in" }
    );
    on.onClipCommitted(value(4), { clip: "one" });
    expect(
      sequence.get().map((item) => [item.fadeIn, item.fadeInShape])
    ).toEqual([
      [2, "smooth"],
      [2, "smooth"],
    ]);
  });

  it("are pulled to the edges of the clips they do not move, and to the locators", () => {
    const sequence = song();
    sequence.select(["one"]);
    expect(snapPointsOf(sequence, { get: () => [{ at: 20 }] })).toEqual([
      10, 14, 20,
    ]);
  });
});
