/** Places of the sound with a name, a moment or a range, and where the edits take them: pure. */

import type { Stretch } from "./cues";
import { timeAfter, type WaveformEdit } from "./edits";

/** A place of the sound, with a name or with its number alone. */
export interface WaveformMarker {
  /** What it is told by, which no other has. */
  id: string;
  /** What it is called; with none, its number among the others. */
  label?: string;
  /** How long it is; left out, it is a moment. */
  length?: number;
  time: number;
  /** The track it is of; left out, it runs through them all. */
  track?: string;
}

/** What of a marker can be changed. */
export type WaveformMarkerChange = Partial<
  Pick<WaveformMarker, "label" | "length" | "time">
>;

export const endOfMarker = ({ length = 0, time }: WaveformMarker) =>
  time + length;

/** The stretch a marker is over: a moment's is empty. */
export const placeOf = (marker: WaveformMarker): Stretch => [
  marker.time,
  endOfMarker(marker),
];

/** A marker as it is written: its name, or its number as they were made. */
export const markerName = (
  marker: WaveformMarker,
  markers: readonly WaveformMarker[]
) =>
  marker.label ||
  String(markers.findIndex(({ id }) => id === marker.id) + 1 || "");

/** Whether a marker is in `track`, which one of the whole sound always is. */
export const isOf = (marker: WaveformMarker, track: string | null) =>
  marker.track === undefined || track === null || marker.track === track;

/** Those in a track, by time. */
export const markersIn = (
  markers: readonly WaveformMarker[] | null,
  track: string | null
) =>
  (markers ?? [])
    .filter((marker) => isOf(marker, track))
    .sort((a, b) => a.time - b.time || endOfMarker(a) - endOfMarker(b));

/** The markers of the same name in the same track, the one given among them. */
export const kinOf = (
  marker: WaveformMarker,
  markers: readonly WaveformMarker[]
) =>
  marker.label
    ? markers.filter(
        ({ label, track }) => label === marker.label && track === marker.track
      )
    : [marker];

/** A marker over another stretch, inside the sound: one with no length is a moment. */
export function withPlace(
  marker: WaveformMarker,
  [from, to]: Stretch,
  duration: number
): WaveformMarker {
  const inside = (time: number) => Math.min(Math.max(time, 0), duration);
  const start = inside(Math.min(from, to));
  const end = inside(Math.max(from, to));
  const { length: _, ...rest } = marker;
  return end - start > 1e-9
    ? { ...rest, length: end - start, time: start }
    : { ...rest, time: start };
}

/** An id no marker has. */
export function nextId(markers: readonly WaveformMarker[]) {
  let number = markers.length + 1;
  while (markers.some(({ id }) => id === `marker-${number}`)) {
    number += 1;
  }
  return `marker-${number}`;
}

/** Why a marker cannot be there, or `null`. */
export function markerRefused(
  { id, length = 0, time, track }: WaveformMarker,
  room: {
    duration: number;
    ids: readonly string[];
    tracks: readonly string[];
  }
) {
  if (!id || room.ids.includes(id)) {
    return `A marker has an id of its own. Taken: ${room.ids.join(", ") || "none"}.`;
  }
  if (
    !(
      Number.isFinite(time) &&
      Number.isFinite(length) &&
      time >= 0 &&
      length >= 0 &&
      time + length <= room.duration + 1e-9
    )
  ) {
    return `A marker is at a time, and as long as it is, inside 0 to ${room.duration}.`;
  }
  return track === undefined || room.tracks.includes(track)
    ? null
    : `No track "${track}". Tracks: ${room.tracks.join(", ") || "none"}.`;
}

/** The stretches an edit takes out, or puts something else over. */
function goneWith(edit: WaveformEdit): readonly Stretch[] {
  const [start, end] = edit.range;
  switch (edit.type) {
    case "crop":
      return [
        [Number.NEGATIVE_INFINITY, start],
        [end, Number.POSITIVE_INFINITY],
      ];
    case "crossfade":
      return [edit.range];
    case "length":
      return edit.mode === "trim" && edit.to < end ? [[edit.to, end]] : [];
    case "move":
      return edit.over ? [[edit.to, edit.to + end - start]] : [];
    case "remove":
      return edit.ranges;
    default:
      return [];
  }
}

/** Where a time of the sound is once its cues are moved. */
function timeWarped(
  time: number,
  { from, pins, to }: Extract<WaveformEdit, { type: "warp" }>,
  duration: number
) {
  const start = pins.findLast((pin) => pin < from) ?? 0;
  const end = pins.find((pin) => pin > from) ?? duration;
  if (time <= start || time >= end) {
    return time;
  }
  return time <= from
    ? start + ((time - start) * (to - start)) / Math.max(from - start, 1e-9)
    : end - ((end - time) * (end - to)) / Math.max(end - from, 1e-9);
}

/**
 * The markers once `edit` is made: each goes with the sound it is on, and goes
 * with it when it is taken out. Those of another track stay. An app that holds
 * its markers with an undo of its own calls this with each edit it makes.
 */
export function markersAfter(
  markers: readonly WaveformMarker[],
  edit: WaveformEdit,
  duration: number
): readonly WaveformMarker[] {
  // What goes to another track leaves silence: nothing moves.
  if (edit.type === "move" && edit.into !== undefined) {
    return markers;
  }
  const gone = goneWith(edit);
  const carried =
    edit.type === "move" && !edit.copy
      ? (time: number) => time >= edit.range[0] && time <= edit.range[1]
      : () => false;
  const isGone = (time: number) =>
    !carried(time) && gone.some(([from, to]) => time > from && time < to);
  // A copy leaves them where they are, but for what makes room for it.
  const after = (time: number) => {
    if (edit.type === "warp") {
      return timeWarped(time, edit, duration);
    }
    if (edit.type === "move" && edit.copy) {
      const [start, end] = edit.range;
      return edit.over || time < edit.to ? time : time + end - start;
    }
    return timeAfter(time, edit);
  };
  const next = markers.flatMap((marker) => {
    if (
      edit.track !== null &&
      marker.track !== edit.track &&
      !(marker.track && edit.across?.includes(marker.track))
    ) {
      return [marker];
    }
    const [start, end] = placeOf(marker);
    if (!marker.length) {
      return isGone(start) ? [] : [{ ...marker, time: after(start) }];
    }
    const [from, to] = [after(start), after(end)];
    const whole = gone.some((range) => range[0] <= start && range[1] >= end);
    return (whole && !(carried(start) && carried(end))) || to - from <= 1e-9
      ? []
      : [{ ...marker, length: to - from, time: from }];
  });
  return next.length === markers.length &&
    next.every(
      (marker, index) =>
        marker.time === markers[index]?.time &&
        marker.length === markers[index]?.length
    )
    ? markers
    : next;
}

const seen = new WeakMap<
  readonly WaveformMarker[],
  Map<string, { cues: readonly number[]; times: readonly number[] }>
>();

/** The cues with the times of the markers of `track`, but for `without`, in order: the same list while neither changes. */
export function timesWith(
  cues: readonly number[],
  markers: readonly WaveformMarker[] | null,
  track: string | null,
  without: string | null = null
): readonly number[] {
  if (!markers?.length) {
    return cues;
  }
  const key = `${track} ${without}`;
  const known = seen.get(markers) ?? new Map();
  seen.set(markers, known);
  const held = known.get(key);
  if (held?.cues === cues) {
    return held.times;
  }
  const marked = markersIn(markers, track)
    .filter(({ id }) => id !== without)
    .flatMap(placeOf);
  const times = [...new Set([...cues, ...marked])].sort((a, b) => a - b);
  known.set(key, { cues, times });
  return times;
}
