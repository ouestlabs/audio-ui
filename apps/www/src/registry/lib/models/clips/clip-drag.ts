import { dragStep } from "../gesture";
import {
  clipEdits,
  type Edit,
  type FadeShape,
  type Item,
  type Sequence,
} from "../sequence";
import { type Kinds, type SourceKind, takenBy } from "../sources";
import type { Tracks } from "../tracks";

type Details = { cancel: () => void; reason: string; source?: string };

/** What a timeline gives a move to draw another clip on a lane until it ends, or back on its own with `null`, on a row of the lane cut into several. */
type Carry = (
  clip: string,
  lane: Element | null,
  row?: { index: number; rows: number }
) => void;

/** A clip's value as a timeline reports it. */
type ClipValue = {
  fadeIn?: number;
  fadeInShape?: FadeShape;
  fadeOut?: number;
  fadeOutShape?: FadeShape;
  length: number;
  offset: number;
  start: number;
};

/**
 * A drag of clips, as the timeline reports it: none, or the clips it moves as
 * they were when it began, and whether a step of it was taken. The sequence's
 * gesture is open exactly while a step was taken: the timeline's commit ends
 * both, and a step refused before any was taken ends the drag at once.
 */
export type ClipDrag =
  | { kind: "idle" }
  | { accepted: boolean; from: readonly Item[]; kind: "dragging" };

const IDLE: ClipDrag = { kind: "idle" };

/** The drag a press on `clip` holds: the one going on when it moves the clip, else one of the clips selected with it, or of it alone. */
export function clipDragOf(
  drag: ClipDrag,
  clip: string,
  items: readonly Item[],
  selected: readonly string[]
): Extract<ClipDrag, { kind: "dragging" }> {
  if (drag.kind === "dragging" && drag.from.some((item) => item.id === clip)) {
    return drag;
  }
  const ids = selected.includes(clip) ? selected : [clip];
  return {
    accepted: false,
    from: items.filter((item) => ids.includes(item.id)),
    kind: "dragging",
  };
}

/** The drag after a step: taken, it goes on; refused before any was taken, it is over, its gesture closed. */
export function clipDragAfter(
  drag: Extract<ClipDrag, { kind: "dragging" }>,
  taken: boolean
): ClipDrag {
  if (taken) {
    return drag.accepted ? drag : { ...drag, accepted: true };
  }
  return drag.accepted ? drag : IDLE;
}

/** The row under the last track, which opens for a clip held there. */
const UNDER = "[data-under-tracks]";
/** How many tracks a drop there makes: the row opens as tall as they are. */
const DROP_ROWS = "--drop-rows";

/**
 * While the pointer `pointerId` holds what it pressed: the signal aborts as it
 * lifts, the browser takes it over or the page loses the focus, which are what
 * end a drag of the timeline. Another pointer's lift ends nothing.
 */
function whileHeld(pointerId: number, letGo: () => void): AbortSignal {
  const done = new AbortController();
  const stop = (event: Event) => {
    if (
      event.type === "blur" ||
      (event as PointerEvent).pointerId === pointerId
    ) {
      done.abort();
      letGo();
    }
  };
  const during = { capture: true, signal: done.signal };
  window.addEventListener("pointerup", stop, during);
  window.addEventListener("pointercancel", stop, during);
  window.addEventListener("blur", stop, { signal: done.signal });
  return done.signal;
}

/** The rows under the tracks a pointer opens and closes now: one pointer each. */
const followed = new WeakSet<Element>();

/**
 * From the press of `pointerId` on a clip's title bar until it is let go: the
 * clip held lower than the last track, the row under it opens (`data-drop`),
 * with the room the tracks the drop makes will take (`--drop-rows`, which a
 * move carrying several clips there sets), and the timeline draws the clips
 * there.
 */
export function openUnderTracks(root: HTMLElement, pointerId: number) {
  const row = root.querySelector<HTMLElement>(UNDER);
  const column = row?.firstElementChild;
  if (!(row && column) || followed.has(row)) {
    return;
  }
  followed.add(row);
  const show = (open: boolean) => {
    if (!open) {
      row.style.removeProperty(DROP_ROWS);
    }
    if (open !== row.hasAttribute("data-drop")) {
      row.toggleAttribute("data-drop", open);
      const label = document.createElement("span");
      label.className =
        "flex h-full items-center ps-3 text-muted-foreground text-sm";
      label.textContent = "New track";
      label.setAttribute("data-new-tracks", "");
      column.replaceChildren(...(open ? [label] : []));
    }
  };
  let height = 0;
  const place = () => {
    const last = [...root.querySelectorAll("[data-track]")].at(-1);
    show(last !== undefined && height > last.getBoundingClientRect().bottom);
  };
  const signal = whileHeld(pointerId, () => {
    followed.delete(row);
    // Once the drop is done, and a view has drawn the track made in its place.
    requestAnimationFrame(() => show(false));
  });
  // Before the timeline places the clip, which it draws on the lanes as they are.
  const during = { capture: true, signal };
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerId === pointerId) {
        height = event.clientY;
        place();
      }
    },
    during
  );
  // Held still at the bottom, the tracks go by under it: a scroll says no place of its own.
  window.addEventListener("scroll", place, during);
}

/**
 * From the press of `pointerId` on a clip's title bar until it is let go: the
 * lanes of the tracks of the other kind than the clip's refuse it
 * (`data-refuses-drop`), so a timeline passes it over them, to the nearest
 * that takes it. A clip that plays nothing known goes anywhere.
 */
export function refuseOtherKinds(
  root: HTMLElement,
  clip: Item,
  kinds: Kinds,
  pointerId: number
) {
  const kind = kinds.clip(clip);
  if (!kind) {
    return;
  }
  // A lane another pointer's clip has refuse it already is that one's to give back.
  const refused = [
    ...root.querySelectorAll<HTMLElement>(
      "[data-track]:not([data-refuses-drop])"
    ),
  ].filter((lane) => {
    const taken = kinds.lane(lane.getAttribute("data-track") ?? "");
    return taken !== undefined && takenBy(taken) !== kind;
  });
  for (const lane of refused) {
    lane.setAttribute("data-refuses-drop", "");
  }
  // Once the timeline has read where the clip is dropped.
  whileHeld(pointerId, () =>
    requestAnimationFrame(() => {
      for (const lane of refused) {
        lane.removeAttribute("data-refuses-drop");
      }
    })
  );
}

/**
 * What a sequence does with what a timeline reports of its clips, with no
 * framework: a clip of several selected moves or fades them all, by as much, through as
 * many tracks, each drawn where the drop puts it while the move goes on, and a
 * drop is one step of undo. With the tracks, what is dropped
 * under the last one goes to new ones, each of the kind of what `clipKind`
 * says its clips play.
 */
export function createClipHandlers(
  sequence: Sequence,
  tracks?: Pick<Tracks, "add" | "batch" | "get">,
  clipKind?: (clip: Item) => SourceKind | undefined,
  /** Told where the clips a drag carries go before the drop: the automation's `steer`, which draws their points there. */
  steer?: (lanes: ReadonlyMap<string, string> | null) => void
) {
  // The drag going on: what each clip was when it began, what it moves from, and is put back to when the drop is a copy.
  let drag: ClipDrag = IDLE;
  const dragged = () => (drag.kind === "dragging" ? drag.from : []);

  const begun = (clip: string) => {
    const now = clipDragOf(drag, clip, sequence.get(), sequence.selection());
    drag = now;
    return now.from.find((item) => item.id === clip);
  };

  /** How far the clips go together, none of them past the arrangement's ends. */
  const within = (by: number) => {
    const first = Math.min(...dragged().map((item) => item.start));
    const last = Math.max(...dragged().map((item) => item.start + item.length));
    return Math.min(sequence.length() - last, Math.max(-first, by));
  };

  /** The fade a handle was given, on each clip selected with it, as long as the clip has room. */
  const fadeOf = (item: Item, into: boolean, value: ClipValue) =>
    into
      ? {
          fadeIn: Math.min(
            value.fadeIn ?? 0,
            item.length - (item.fadeOut ?? 0)
          ),
          fadeInShape: value.fadeInShape,
        }
      : {
          fadeOut: Math.min(
            value.fadeOut ?? 0,
            item.length - (item.fadeIn ?? 0)
          ),
          fadeOutShape: value.fadeOutShape,
        };

  const idsNow = () => sequence.lanes().map((each) => each.id);

  /** Each clip's track, `by` tracks lower, all of them staying on the tracks there are. */
  const laneFrom = (lane: string | undefined, from: string) => {
    const ids = idsNow();
    const rows = dragged().map((item) => ids.indexOf(item.lane));
    const asked = lane ? ids.indexOf(lane) - ids.indexOf(from) : 0;
    const by = Math.min(
      ids.length - 1 - Math.max(...rows),
      Math.max(-Math.min(...rows), asked)
    );
    return (item: Item) => ids[ids.indexOf(item.lane) + by] ?? item.lane;
  };

  /** The lane that holds the track `id`, in the timeline of the lane `near`. */
  const laneNear = (near: Element, id: string | undefined) =>
    id === undefined
      ? null
      : (near
          .closest("[data-timeline-viewport]")
          ?.querySelector(
            `[data-timeline-lane][data-track="${CSS.escape(id)}"]`
          ) ?? null);

  /**
   * Draws what a move drags where the drop would put it, the clip `held` over
   * `lane` too: as many tracks lower or higher, held by the tracks there are;
   * over the room under the last track, what goes to the first new track is
   * drawn there.
   */
  const carryAll = (held: Item, lane: Element, carry: Carry) => {
    const before = idsNow();
    const under = lane.closest<HTMLElement>(UNDER);
    if (under) {
      const by = before.length - before.indexOf(held.lane);
      const rows = dragged().map((item) => before.indexOf(item.lane) + by);
      // A track each, from the one the clip held goes to: the room opens as tall, before the clips are placed in it.
      const made = Math.max(...rows) - before.length + 1;
      under.style.setProperty(DROP_ROWS, String(made));
      const label = under.querySelector("[data-new-tracks]");
      if (label) {
        label.textContent = made > 1 ? "New tracks" : "New track";
      }
      dragged().forEach((item, index) => {
        const row = rows[index] ?? 0;
        if (row < before.length) {
          carry(item.id, laneNear(lane, before[row]));
        } else {
          carry(item.id, lane, { index: row - before.length, rows: made });
        }
      });
      return;
    }
    const onto = laneFrom(
      lane.getAttribute("data-track") ?? undefined,
      held.lane
    );
    for (const item of dragged()) {
      carry(item.id, laneNear(lane, onto(item)));
    }
  };

  /** The track each clip dragged goes to over `lane`, by its id: none over the room under the last track, where tracks are made at the drop. */
  const steeredOf = (held: Item, lane: Element) => {
    if (lane.closest(UNDER)) {
      return null;
    }
    const onto = laneFrom(
      lane.getAttribute("data-track") ?? undefined,
      held.lane
    );
    return new Map(dragged().map((item) => [item.id, onto(item)]));
  };

  /** Drops what is dragged, the clip `held` on `lane`: moved there, or as copies of where it all began. */
  const drop = (
    held: Item,
    lane: string | undefined,
    { start }: ClipValue,
    copied = false
  ) => {
    const onto = laneFrom(lane, held.lane);
    const by = within(start - held.start);
    const edits: Edit[] = copied
      ? dragged().flatMap((item): Edit[] => {
          const { id, ...copy } = item;
          return [
            { fields: item, id, type: "set" },
            {
              item: { ...copy, lane: onto(item), start: item.start + by },
              type: "add",
            },
          ];
        })
      : dragged()
          .filter((item) => onto(item) !== item.lane)
          .map((item) => ({
            fields: { lane: onto(item) },
            id: item.id,
            type: "set",
          }));
    if (edits.length === 0) {
      return { ok: true };
    }
    const made = sequence.edit(edits);
    if (copied && made.ok) {
      sequence.select(made.added as string[], { source: "mouse" });
    }
    return made;
  };

  /** Drops it under the last track: on a new one, and the clips lower than the one held on one each, of the kind of what goes there, in one step. */
  const dropUnder = (
    held: Item,
    value: ClipValue,
    copied: boolean | undefined,
    { add, batch, get }: Pick<Tracks, "add" | "batch" | "get">
  ) => {
    const origin = { reason: "drag", source: "mouse" as const };
    const before = idsNow();
    const rows = dragged().map((item) => before.indexOf(item.lane));
    const lowest = Math.max(...rows);
    const kindAt = (row: number) =>
      dragged()
        .filter((_, index) => rows[index] === row)
        .map((item) => clipKind?.(item))
        .find(Boolean);
    const made = batch(() => {
      for (let row = before.indexOf(held.lane); row <= lowest; row += 1) {
        // After the last track, and its take lanes.
        const added = add(undefined, get().at(-1)?.id, origin, kindAt(row));
        if (!added.ok) {
          return added;
        }
      }
      const dropped = drop(held, idsNow()[before.length], value, copied);
      if (dropped.ok) {
        sequence.end();
      }
      return dropped;
    });
    // A new track is selected as it is made: what is dropped stays so.
    if (!(copied && made.ok)) {
      sequence.select(
        dragged().map((item) => item.id),
        origin
      );
    }
  };

  return {
    /** A clip moved, trimmed or faded: one gesture of the sequence, which can refuse it. */
    onClipChange: (
      value: ClipValue,
      details: Details & {
        carry?: Carry;
        clip: string;
        lane?: Element | null;
        target?: string;
      }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      const before = begun(details.clip);
      let edits = clipEdits(sequence, details.clip, value);
      if (before && details.target === "move" && dragged().length > 1) {
        const by = within(value.start - before.start);
        edits = dragged().map((item) => ({
          fields: { start: item.start + by },
          id: item.id,
          type: "set",
        }));
      }
      if (details.target === "fade-in" || details.target === "fade-out") {
        edits = dragged().map((item) => ({
          fields: fadeOf(item, details.target === "fade-in", value),
          id: item.id,
          type: "set",
        }));
      }
      // A step refused before any was taken closes the gesture it opened, and the drag is over.
      const taken = dragStep(sequence, origin, () =>
        sequence.edit(edits, origin)
      ).ok;
      if (drag.kind === "dragging") {
        drag = clipDragAfter(drag, taken);
      }
      if (!taken) {
        details.cancel();
        if (drag.kind === "idle") {
          steer?.(null);
        }
      } else if (before && details.target === "move" && details.lane) {
        // Where the clips go before the drop: their points drawn there.
        steer?.(steeredOf(before, details.lane));
        if (details.carry && dragged().length > 1) {
          carryAll(before, details.lane, details.carry);
        }
      }
    },
    /** A clip dropped: on another track, on a new one under the last, or as a copy of where it began. */
    onClipCommitted: (
      value: ClipValue,
      details: { clip: string; copy?: boolean; lane?: Element | null }
    ) => {
      const held = begun(details.clip);
      if (held && tracks && details.lane?.closest(UNDER)) {
        dropUnder(held, value, details.copy, tracks);
      } else if (held) {
        const track = details.lane?.getAttribute("data-track");
        const lane = idsNow().find((id) => id === track);
        drop(held, lane, value, details.copy);
      }
      drag = IDLE;
      sequence.end();
      steer?.(null);
    },
    onClipRemove: (clip: string) => {
      sequence.edit([{ id: clip, type: "remove" }], {
        reason: "keyboard",
        source: "keyboard",
      });
    },
    /** A press on a clip: it alone is selected, or the clips it is one of; Shift, Cmd or Ctrl adds it, or takes it out. */
    onClipSelected: (details: {
      clip: string;
      event: PointerEvent;
      reason: string;
    }) => {
      const { clip, event } = details;
      const held = sequence.selection();
      const of = held.includes(clip);
      let next = of ? held : [clip];
      if (event.shiftKey || event.metaKey || event.ctrlKey) {
        next = of ? held.filter((id) => id !== clip) : [...held, clip];
      }
      sequence.select(next, { reason: details.reason, source: "mouse" });
    },
  };
}

/** Where a drag over an arrangement is pulled to: the edges of the clips it does not move, and the locators. */
export function snapPointsOf(
  sequence: Sequence,
  markers: { get: () => readonly { at: number }[] }
): number[] {
  const held = new Set(sequence.selection());
  const points = new Set(markers.get().map((marker) => marker.at));
  for (const item of sequence.get()) {
    if (!held.has(item.id)) {
      points.add(item.start);
      points.add(item.start + item.length);
    }
  }
  return [...points].sort((a, b) => a - b);
}
