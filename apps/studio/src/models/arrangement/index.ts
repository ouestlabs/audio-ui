import type { Layout } from "@/models/layout";
import type { Markers } from "@/models/markers";
import { clipEdits, type Item, type Sequence } from "@/models/sequence";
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

/** What a double-click on the markers' band needs of its event: a React one has it as well as a DOM one. */
export interface MarkerLaneEvent {
  clientX: number;
  currentTarget: EventTarget | null;
  target: EventTarget | null;
}

/**
 * A double-click on the markers' band, off a marker: one is put there, on the
 * grid. `length` is the arrangement's, in beats, as wide as the band. Says
 * whether it put one.
 */
export function markerOnLane(
  markers: Markers,
  transport: Transport,
  event: MarkerLaneEvent,
  { length, step }: { length: number; step: number }
) {
  const lane = event.currentTarget as Element | null;
  const target = event.target as Element | null;
  if (!lane || target?.closest('[data-slot="timeline-mark"]')) {
    return false;
  }
  const rect = lane.getBoundingClientRect();
  const beat = ((event.clientX - rect.left) / Math.max(rect.width, 1)) * length;
  const at = Math.min(
    length,
    Math.max(0, step > 0 ? Math.round(beat / step) * step : beat)
  );
  return markers.add(
    `Marker ${markers.get().length + 1}`,
    transport.nameOf(at),
    { reason: "add", source: "mouse" }
  ).ok;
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
    /** A double-click on the markers' band puts one there. */
    onMarkerLaneDoubleClick: (
      event: MarkerLaneEvent,
      place: { length: number; step: number }
    ) => markerOnLane(markers, transport, event, place),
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
