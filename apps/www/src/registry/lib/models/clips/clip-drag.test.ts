import { afterEach, describe, expect, it } from "bun:test";
import type { ModelChange } from "../model";
import { createSequence, type Item } from "../sequence";
import type { Kinds } from "../sources";
import {
  type ClipDrag,
  clipDragAfter,
  clipDragOf,
  createClipHandlers,
  openUnderTracks,
  refuseOtherKinds,
} from "./clip-drag";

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

describe("a clip held by its title bar, another finger beside it", () => {
  const frame = () =>
    new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  const tell = (type: string, pointerId: number, clientY = 0) =>
    window.dispatchEvent(new PointerEvent(type, { clientY, pointerId }));
  const root = document.createElement("div");
  root.innerHTML =
    '<div data-track="drums"></div><div data-track="bass"></div><div data-under-tracks><div></div></div>';
  document.body.appendChild(root);
  const lane = (id: string) =>
    root.querySelector(`[data-track="${id}"]`) as HTMLElement;
  const under = root.querySelector("[data-under-tracks]") as HTMLElement;
  lane("bass").getBoundingClientRect = () => new DOMRect(0, 40, 800, 40);
  const clip = ITEMS[0] as Item;
  const kinds: Kinds = {
    clip: () => "audio",
    lane: (id) => (id === "bass" ? "midi" : "audio"),
  };
  const refused = () => lane("bass").hasAttribute("data-refuses-drop");
  const opened = () => under.hasAttribute("data-drop");
  afterEach(async () => {
    tell("pointerup", 1);
    tell("pointerup", 2);
    await frame();
  });

  it("keeps the tracks of the other kind refused until the finger that holds it lifts", async () => {
    refuseOtherKinds(root, clip, kinds, 1);
    expect(refused()).toBe(true);
    expect(lane("drums").hasAttribute("data-refuses-drop")).toBe(false);
    tell("pointerup", 2);
    await frame();
    expect(refused()).toBe(true);
    // The other finger on the title bar too: what it presses, it lets go alone.
    refuseOtherKinds(root, clip, kinds, 2);
    tell("pointerup", 2);
    await frame();
    expect(refused()).toBe(true);
    tell("pointerup", 1);
    await frame();
    expect(refused()).toBe(false);
  });

  it("keeps the row under the tracks open while the finger that holds it is there", async () => {
    openUnderTracks(root, 1);
    tell("pointermove", 1, 100);
    expect(opened()).toBe(true);
    openUnderTracks(root, 2);
    tell("pointermove", 2, 10);
    tell("pointerup", 2);
    await frame();
    expect(opened()).toBe(true);
    tell("pointermove", 1, 60);
    expect(opened()).toBe(false);
    tell("pointermove", 1, 100);
    tell("pointerup", 1);
    await frame();
    expect(opened()).toBe(false);
  });

  it("lets go of it when the page loses the focus, as the timeline's drag does", async () => {
    openUnderTracks(root, 1);
    refuseOtherKinds(root, clip, kinds, 1);
    tell("pointermove", 1, 100);
    window.dispatchEvent(new Event("blur"));
    await frame();
    expect([opened(), refused()]).toEqual([false, false]);
    // A finger put down later takes another number.
    openUnderTracks(root, 5);
    tell("pointermove", 5, 100);
    expect(opened()).toBe(true);
    tell("pointerup", 5);
    await frame();
    expect(opened()).toBe(false);
  });
});
