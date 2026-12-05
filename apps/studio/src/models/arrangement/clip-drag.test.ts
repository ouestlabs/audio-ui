import { describe, expect, it } from "bun:test";
import {
  type ClipDrag,
  clipDragAfter,
  clipDragOf,
  createClipHandlers,
} from "@/models/arrangement/clip-drag";
import type { ModelChange } from "@/models/model";
import { createSequence, type Item } from "@/models/sequence";

const ITEMS: Item[] = [
  { id: "a", lane: "drums", length: 4, start: 0 },
  { id: "b", lane: "drums", length: 4, start: 8 },
  { id: "c", lane: "bass", length: 4, start: 0 },
];
const IDLE: ClipDrag = { kind: "idle" };

describe("a drag of clips, its states", () => {
  it("starts on the clips selected with the one pressed, or on it alone, no step taken yet", () => {
    expect(clipDragOf(IDLE, "a", ITEMS, ["a", "b"])).toEqual({
      accepted: false,
      from: [ITEMS[0], ITEMS[1]] as Item[],
      kind: "dragging",
    });
    expect(clipDragOf(IDLE, "c", ITEMS, ["a", "b"]).from).toEqual([
      ITEMS[2] as Item,
    ]);
  });

  it("goes on while it holds the clip, from where its clips were when it began", () => {
    const drag = clipDragOf(IDLE, "a", ITEMS, ["a", "b"]);
    const moved = ITEMS.map((item) => ({ ...item, start: item.start + 1 }));
    expect(clipDragOf(drag, "b", moved, [])).toBe(drag);
    // A clip it does not hold begins another.
    expect(clipDragOf(drag, "c", moved, []).from).toEqual([moved[2] as Item]);
  });

  it("goes on once a step was taken, a step refused after it too", () => {
    const drag = clipDragOf(IDLE, "a", ITEMS, []);
    const taken = clipDragAfter(drag, true);
    expect(taken).toEqual({ ...drag, accepted: true });
    expect(clipDragAfter(taken as typeof drag, false)).toBe(taken);
    expect(clipDragAfter(taken as typeof drag, true)).toBe(taken);
  });

  it("is over when its first step is refused", () => {
    expect(clipDragAfter(clipDragOf(IDLE, "a", ITEMS, []), false)).toEqual(
      IDLE
    );
  });
});

describe("a drag of clips, on the sequence", () => {
  const setup = () => {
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
      { items: ITEMS }
    );
    const refusing: { now: boolean } = { now: false };
    sequence.guard((_, details) => {
      if (refusing.now && details.source === "mouse") {
        details.cancel("Not there.");
      }
    });
    const commits: ModelChange[] = [];
    sequence.subscribe((change) => {
      if (change.type === "commit") {
        commits.push(change);
      }
    });
    const steered: unknown[] = [];
    const handlers = createClipHandlers(
      sequence,
      undefined,
      undefined,
      (lanes) => steered.push(lanes)
    );
    let canceled = 0;
    const move = (start: number) =>
      handlers.onClipChange(
        { length: 4, offset: 0, start },
        {
          cancel: () => {
            canceled += 1;
          },
          clip: "a",
          reason: "drag",
          source: "mouse",
          target: "move",
        }
      );
    return {
      canceled: () => canceled,
      commits,
      handlers,
      move,
      refusing,
      sequence,
      steered,
    };
  };

  it("refused from its first move, leaves no gesture open, and draws no points where it went", () => {
    const { canceled, commits, move, refusing, sequence, steered } = setup();
    refusing.now = true;
    move(2);
    expect(canceled()).toBe(1);
    expect(steered).toEqual([null]);
    // The next move, an agent's, is its own commit: no drag holds it.
    sequence.edit([{ fields: { start: 4 }, id: "a", type: "set" }], {
      reason: "agent",
      source: "agent",
    });
    expect(commits.map((change) => change.source)).toEqual(["agent"]);
  });

  it("taken once, holds its gesture to the drop: one commit, the refused step in it", () => {
    const { commits, handlers, move, refusing, sequence } = setup();
    move(2);
    refusing.now = true;
    move(3);
    refusing.now = false;
    move(5);
    expect(commits).toHaveLength(0);
    handlers.onClipCommitted({ length: 4, offset: 0, start: 5 }, { clip: "a" });
    expect(commits).toHaveLength(1);
    expect(sequence.get().find((item) => item.id === "a")?.start).toBe(5);
  });
});
