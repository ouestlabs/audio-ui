import {
  clipEdits,
  type Edit,
  type Item,
  type Sequence,
} from "@/models/sequence";

type Details = { cancel: () => void; reason: string; source?: string };

/** A clip's value as a timeline reports it. */
type ClipValue = { length: number; offset: number; start: number };

/**
 * What a sequence does with what a timeline reports of its clips, with no
 * framework: a clip of several selected moves them all, by as much, through as
 * many tracks, and a drop is one step of undo.
 */
export function createClipHandlers(sequence: Sequence) {
  // What each clip was when the drag began: what it moves from, and is put back to when the drop is a copy.
  let dragged: readonly Item[] = [];

  const begun = (clip: string) => {
    if (!dragged.some((item) => item.id === clip)) {
      const held = sequence.selection();
      const ids = held.includes(clip) ? held : [clip];
      dragged = sequence.get().filter((item) => ids.includes(item.id));
    }
    return dragged.find((item) => item.id === clip);
  };

  /** How far the clips go together, none of them past the arrangement's ends. */
  const within = (by: number) => {
    const first = Math.min(...dragged.map((item) => item.start));
    const last = Math.max(...dragged.map((item) => item.start + item.length));
    return Math.min(sequence.spec.length - last, Math.max(-first, by));
  };

  /** Each clip's track, `by` tracks lower, all of them staying on the tracks there are. */
  const laneFrom = (lane: string | undefined, from: string) => {
    const ids = (sequence.spec.lanes ?? []).map((each) => each.id);
    const rows = dragged.map((item) => ids.indexOf(item.lane));
    const asked = lane ? ids.indexOf(lane) - ids.indexOf(from) : 0;
    const by = Math.min(
      ids.length - 1 - Math.max(...rows),
      Math.max(-Math.min(...rows), asked)
    );
    return (item: Item) => ids[ids.indexOf(item.lane) + by] ?? item.lane;
  };

  return {
    /** A clip moved, trimmed or faded: one gesture of the sequence, which can refuse it. */
    onClipChange: (
      value: ClipValue,
      details: Details & { clip: string; target?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      const before = begun(details.clip);
      sequence.begin(origin);
      let edits = clipEdits(sequence, details.clip, value);
      if (before && details.target === "move" && dragged.length > 1) {
        const by = within(value.start - before.start);
        edits = dragged.map((item) => ({
          fields: { start: item.start + by },
          id: item.id,
          type: "set",
        }));
      }
      if (!sequence.edit(edits, origin).ok) {
        details.cancel();
      }
    },
    /** A clip dropped: on another track, or as a copy of where it began. */
    onClipCommitted: (
      value: ClipValue,
      details: { clip: string; copy?: boolean; lane?: Element | null }
    ) => {
      const before = begun(details.clip);
      const track = details.lane?.getAttribute("data-track") ?? undefined;
      const lane = sequence.spec.lanes?.find((each) => each.id === track)?.id;
      if (before) {
        const onto = laneFrom(lane, before.lane);
        const by = within(value.start - before.start);
        const edits: Edit[] = details.copy
          ? dragged.flatMap((item): Edit[] => {
              const { id, ...copy } = item;
              return [
                { fields: item, id, type: "set" },
                {
                  item: { ...copy, lane: onto(item), start: item.start + by },
                  type: "add",
                },
              ];
            })
          : dragged
              .filter((item) => onto(item) !== item.lane)
              .map((item) => ({
                fields: { lane: onto(item) },
                id: item.id,
                type: "set",
              }));
        if (edits.length > 0) {
          const made = sequence.edit(edits);
          if (details.copy && made.ok) {
            sequence.select(made.added as string[], { source: "mouse" });
          }
        }
      }
      dragged = [];
      sequence.end();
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
