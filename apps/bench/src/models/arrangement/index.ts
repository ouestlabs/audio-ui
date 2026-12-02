import type { Layout } from "@/models/layout";
import type { Markers } from "@/models/markers";
import {
  clipEdits,
  type FadeShape,
  type Item,
  type Sequence,
} from "@/models/sequence";
import type { Transport } from "@/models/transport";

type Details = { cancel: () => void; reason: string; source?: string };

/** A clip's value as a timeline reports it. */
type ClipValue = { length: number; offset: number; start: number };

/** What a key on a marker needs of its event: a React one has it as well as a DOM one. */
export interface MarkerKeyEvent {
  currentTarget: EventTarget | null;
  key: string;
  preventDefault: () => void;
  shiftKey: boolean;
  stopPropagation: () => void;
  target: EventTarget | null;
}

/**
 * A key on a marker: arrows move it, Delete takes it away, Enter or F2 starts
 * naming it. Says whether it took the key.
 */
export function keyOnMarker(
  markers: Markers,
  event: MarkerKeyEvent,
  marker: { at: number; id: string },
  startNaming: () => void
) {
  // A key typed in the name field inside the mark is the field's.
  if (event.target !== event.currentTarget) {
    return false;
  }
  const origin = { reason: "keyboard", source: "keyboard" };
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    const direction = event.key === "ArrowLeft" ? -1 : 1;
    markers.move(
      marker.id,
      marker.at + direction * (event.shiftKey ? 4 : 1),
      origin
    );
  } else if (event.key === "Delete" || event.key === "Backspace") {
    markers.remove(marker.id, origin);
  } else if (event.key === "Enter" || event.key === "F2") {
    startNaming();
  } else {
    return false;
  }
  // The mark moves from the keys too: this is the one that does, so the primitive's own does not move it a second time.
  event.preventDefault();
  (event as Partial<Event>).stopImmediatePropagation?.();
  event.stopPropagation();
  return true;
}

/**
 * What an arrangement does with what a view reports, with no framework and no
 * DOM: the clips, the selection, the loop, the markers and the track heights,
 * each through its model, so a React, a Vue and a custom-element view move
 * them the same way and the agent, Undo and the guard see one kind of change.
 */
export function createArrangementHandlers(models: {
  layout: Layout;
  markers: Markers;
  sequence: Sequence;
  transport: Transport;
}) {
  const { layout, markers, sequence, transport } = models;
  // What a clip was when its drag began, to put it back when the drop is a copy.
  const dragged = new Map<string, Item>();

  return {
    /** A clip moved, trimmed or faded: one gesture of the sequence, which can refuse it. */
    onClipChange: (value: ClipValue, details: Details & { clip: string }) => {
      const origin = { reason: details.reason, source: details.source };
      if (!dragged.has(details.clip)) {
        const item = sequence.get().find((each) => each.id === details.clip);
        if (item) {
          dragged.set(details.clip, item);
        }
      }
      sequence.begin(origin);
      const result = sequence.edit(
        clipEdits(sequence, details.clip, value),
        origin
      );
      if (!result.ok) {
        details.cancel();
      }
    },
    /** A clip dropped: on another track, or as a copy of where it began. */
    onClipCommitted: (
      value: ClipValue,
      details: { clip: string; copy?: boolean; lane?: Element | null }
    ) => {
      const before = dragged.get(details.clip);
      dragged.delete(details.clip);
      const track = details.lane?.getAttribute("data-track") ?? undefined;
      const lane =
        track && sequence.spec.lanes?.some((each) => each.id === track)
          ? track
          : undefined;
      if (details.copy && before) {
        const { id: _, ...copy } = before;
        sequence.edit([
          { fields: before, id: before.id, type: "set" },
          {
            item: { ...copy, ...value, lane: lane ?? before.lane },
            type: "add",
          },
        ]);
      } else if (lane) {
        sequence.edit(clipEdits(sequence, details.clip, { lane }));
      }
      sequence.end();
    },
    onClipRemove: (clip: string) => {
      sequence.edit([{ id: clip, type: "remove" }], {
        reason: "keyboard",
        source: "keyboard",
      });
    },
    /** A press on a clip: it alone is selected; Shift, Cmd or Ctrl adds it, or takes it out. */
    onClipSelected: (details: {
      clip: string;
      event: PointerEvent;
      reason: string;
    }) => {
      const { clip, event } = details;
      const held = sequence.selection();
      let next = [clip];
      if (event.shiftKey || event.metaKey || event.ctrlKey) {
        next = held.includes(clip)
          ? held.filter((id) => id !== clip)
          : [...held, clip];
      }
      sequence.select(next, { reason: details.reason, source: "mouse" });
    },
    /** A press on a lane away from every clip puts the selection down. */
    onLanePress: (target: Element) => {
      if (
        target.closest('[data-slot="timeline-lane"]') &&
        !target.closest('[data-slot="timeline-clip"]')
      ) {
        sequence.select([], { reason: "press", source: "mouse" });
      }
    },
    /** The shape of one of a clip's fades. */
    onFadeShape: (
      clip: string,
      edge: "in" | "out",
      shape: FadeShape,
      source: string
    ) => {
      sequence.edit(
        [
          {
            fields:
              edge === "in" ? { fadeInShape: shape } : { fadeOutShape: shape },
            id: clip,
            type: "set",
          },
        ],
        { reason: "fade-shape", source }
      );
    },
    /** The loop dragged on the ruler: the transport's own loop. */
    onLoopChange: (
      value: readonly [number, number],
      details: { reason: string; source?: string }
    ) => {
      transport.loop(value[0], value[1], {
        reason: details.reason,
        source: details.source,
      });
    },
    /** A marker moved: the markers can refuse it. */
    onMarkMove: (marker: string, at: number, details: Details) => {
      const moved = markers.move(marker, at, {
        reason: details.reason,
        source: details.source,
      });
      if (!moved.ok) {
        details.cancel();
      }
    },
    /** A track's height as it is dragged, and its end: a drag is one gesture. */
    onResize: (track: string, height: number | undefined, source: string) => {
      layout.begin({ reason: "resize", source });
      layout.resize(track, height, { reason: "resize", source });
    },
    onResized: () => layout.end(),
    /** Jump to the marker before or after the playhead. */
    jump: (next: boolean) => {
      const from = transport.beat();
      const to = next ? markers.next(from) : markers.previous(from);
      if (to) {
        transport.seek(to.at, { reason: "marker", source: "mouse" });
      }
    },
    /** Put a marker at the playhead. */
    addMarker: () => {
      markers.add(
        `Marker ${markers.get().length + 1}`,
        transport.nameOf(transport.beat()),
        { reason: "add", source: "mouse" }
      );
    },
    /** A marker nudged by the keyboard: a beat, or a bar with `bar`. */
    nudgeMarker: (
      marker: string,
      at: number,
      direction: -1 | 1,
      bar: boolean
    ) =>
      markers.move(marker, at + direction * (bar ? 4 : 1), {
        reason: "keyboard",
        source: "keyboard",
      }),
    /** A key on a marker: arrows move it, Delete takes it away, Enter or F2 starts naming it. Says whether it took the key. */
    markerKey: (
      event: MarkerKeyEvent,
      marker: { at: number; id: string },
      startNaming: () => void
    ) => keyOnMarker(markers, event, marker, startNaming),
    removeMarker: (marker: string) =>
      markers.remove(marker, { reason: "keyboard", source: "keyboard" }),
    renameMarker: (marker: string, name: string) =>
      markers.rename(marker, name, { reason: "rename", source: "keyboard" }),
  };
}

export type ArrangementHandlers = ReturnType<typeof createArrangementHandlers>;
