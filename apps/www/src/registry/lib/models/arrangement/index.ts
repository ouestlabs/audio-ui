import type { Automation } from "../automation";
import { createClipHandlers } from "../clips/clip-drag";
import { dragStep, viewStep } from "../gesture";
import type { Markers } from "../markers";
import type { ModelCallResult } from "../model";
import type { Item, Sequence } from "../sequence";
import type { SourceKind } from "../sources";
import type { Takes } from "../takes";
import type { Tracks } from "../tracks";
import type { LoopModel, Transport } from "../transport";

type Details = { cancel: () => void; reason: string; source?: string };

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

/** A marker moved by its view: the markers can refuse it, and a drag is one gesture, which `markers.end` closes at its commit. */
export function moveMarker(
  markers: Markers,
  marker: string,
  at: number,
  details: Details
) {
  const origin = { reason: details.reason, source: details.source };
  const move = () => markers.move(marker, at, origin);
  const kept =
    details.reason === "drag" || details.reason === "cancel"
      ? viewStep(markers, origin, move)
      : move().ok;
  if (!kept) {
    details.cancel();
  }
}

/**
 * What an arrangement does with what a view reports, with no framework and no
 * DOM: the clips, the selection, the loop, the markers and the track heights,
 * each through its model, so a React, a Vue and a custom-element view move
 * them the same way and the agent, Undo and the guard see one kind of change.
 */
export function createArrangementHandlers(models: {
  /** What an automation lane's edge resizes. */
  automation?: Pick<Automation, "laneOf" | "lanes" | "resize" | "steer">;
  /** What a clip plays: a track made under the last for it is of its kind. */
  clipKind?: (clip: Item) => SourceKind | undefined;
  /** The loop's edges as the history keeps them: a drag of them is one step. */
  loop?: LoopModel;
  markers: Markers;
  sequence: Sequence;
  /** What a take lane's edge resizes. */
  takes?: Pick<Takes, "resize">;
  tracks: Tracks;
  transport: Transport;
}) {
  const {
    automation,
    clipKind,
    loop,
    markers,
    sequence,
    takes,
    tracks,
    transport,
  } = models;
  /** A lane's own height, an automation lane's or a take lane's: every one of the kind on its track with `all`. Says what it did, or nothing when `id` is no such lane. */
  const resizeLane = (
    id: string,
    height: number | "auto",
    all: boolean,
    origin: { reason: string; source: string }
  ): ModelCallResult | undefined => {
    const automated = automation?.laneOf(id);
    if (automated && automation) {
      return automation.resize(
        all ? automation.lanes(automated.track.id).map((lane) => lane.id) : id,
        height,
        origin
      );
    }
    const owned = tracks.laneOf(id);
    if (owned?.take && takes) {
      return takes.resize(
        all ? (owned.track.takes ?? []).map((take) => take.id) : id,
        height,
        origin
      );
    }
  };
  return {
    ...createClipHandlers(sequence, tracks, clipKind, automation?.steer),
    /** The loop dragged on the ruler: the transport's own loop, a drag one step of undo. */
    onLoopChange: (
      value: readonly [number, number],
      details: { reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      const move = () => transport.loop(value[0], value[1], origin);
      if (loop && (details.reason === "drag" || details.reason === "draw")) {
        dragStep(loop, origin, move);
      } else {
        move();
      }
    },
    /** The loop's drag let go: its one step of undo. */
    onLoopCommit: () => loop?.end(),
    /** A marker moved: the markers can refuse it. */
    onMarkMove: (marker: string, at: number, details: Details) =>
      moveMarker(markers, marker, at, details),
    /** A marker's drag let go: its one step of undo. */
    onMarkMoved: () => markers.end(),
    /**
     * A track's height as its edge is dragged: the tracks selected take it with
     * the one dragged when it is one of them, and every track does with Alt.
     * A take lane's is its own, every take lane of its track's with Alt; an
     * automation lane's too, every automation lane of its track's with Alt.
     */
    onResize: (
      track: string,
      height: number | undefined,
      details: { event?: Event; source?: string }
    ) => {
      const origin = { reason: "resize", source: details.source ?? "mouse" };
      const alt = (details.event as MouseEvent | undefined)?.altKey === true;
      dragStep(tracks, origin, () => {
        const lane = resizeLane(track, height ?? "auto", alt, origin);
        if (lane) {
          return lane;
        }
        const chosen = tracks.selected();
        let ids = chosen.includes(track) ? [...chosen] : [track];
        if (alt) {
          ids = tracks.get().map((each) => each.id);
        }
        return tracks.resize(ids, height ?? "auto", origin);
      });
    },
    /** The edge let go: a drag is one step of undo. */
    onResized: () => tracks.end(),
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
