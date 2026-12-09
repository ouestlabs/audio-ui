/** What is heard of an edit while it is being made: pure. */

import type { Stretch } from "./cues";
import type { WaveformEdit } from "./edits";
import type { WaveformBand } from "./frequencies";

/** An edit being made, for the engine to play as it will sound. */
export interface WaveformAudition {
  /** The edit as it is now; `null` where it changes nothing, the sound heard as it is. */
  edit: WaveformEdit | null;
  /** The stretch it is heard in, once it is made. */
  range: Stretch;
  /** The moment of it to hear, once it is made: where the hand is, or where what changed begins. */
  time: number;
  /** The track edited, alone; `null` with none. */
  track: string | null;
}

/** Where an edit of a sound of `duration` is heard, in the sound it makes. `point` is the one held of a gain line. */
export function heardIn(
  edit: WaveformEdit,
  duration: number,
  point: number | null
): Pick<WaveformAudition, "range" | "time"> {
  const [start, end] = edit.range;
  if (edit.type === "warp") {
    return { range: edit.range, time: edit.to };
  }
  if (edit.type === "gain-line") {
    const held = point ?? -1;
    return {
      range: [
        edit.points[held - 1]?.[0] ?? 0,
        edit.points[held + 1]?.[0] ?? duration,
      ],
      time: edit.points[held]?.[0] ?? 0,
    };
  }
  if (edit.type === "length") {
    // Trimmed, what changes is what comes after its new end.
    return edit.mode === "trim"
      ? { range: [start, duration + edit.to - end], time: edit.to }
      : { range: [start, edit.to], time: start };
  }
  if (edit.type === "move") {
    return { range: [edit.to, edit.to + end - start], time: edit.to };
  }
  if (edit.type === "crossfade") {
    return {
      range: [Math.max(0, start - (end - start)), end],
      time: start,
    };
  }
  return { range: edit.range, time: start };
}

/** What of a moment is heard while it is held. */
export interface ScrubDetails {
  /** The band of the box held, its frequencies alone; `null` for all of them. */
  band: WaveformBand | null;
  /** The track edited, alone; `null` with none. */
  track: string | null;
}
