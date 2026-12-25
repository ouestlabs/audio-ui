import {
  type TimelineTempoChange,
  tempoAt,
} from "@/registry/primitives/timeline/meter";
import type { AudioSource } from "../sources";
import type { Transport, TransportState } from "../transport";

/** A pass shorter than this, in beats, is no take, and a note shorter is no note. */
export const LEAST = 1e-3;

/** Where a recording takes its pass, in beats. */
export interface PassPlace {
  /** Where it starts: the position, or the punch in. */
  at: number;
  /** Where it ends: the loop's end when it turns or punches out there, else none. */
  end: number;
  /** Where the next pass starts when the loop turns at its end: none when it does not. */
  turnsTo?: number;
  /** Where the transport comes to as it starts: the position itself, the punch in, or the loop's end when it goes round to it. */
  until: number;
}

/**
 * Where a recording takes its pass from `position` on: from there, or with
 * punch in from the loop's start, once the transport comes to it or goes
 * round the loop to it; to the loop's end when it loops or punches out there,
 * else on and on. Pure.
 */
export function placeOf(
  position: number,
  { loop, punch }: Pick<TransportState, "loop" | "punch">
): PassPlace {
  // The loop and the punch hold only before the loop's end, as the transport's loop does.
  if (position >= loop.end) {
    return { at: position, end: Number.POSITIVE_INFINITY, until: position };
  }
  const ends = {
    end: loop.on || punch.out ? loop.end : Number.POSITIVE_INFINITY,
    ...(loop.on ? { turnsTo: loop.start } : {}),
  };
  if (punch.in && position < loop.start) {
    return { ...ends, at: loop.start, until: loop.start };
  }
  if (punch.in && loop.on && position > loop.start) {
    return { ...ends, at: loop.start, until: loop.end };
  }
  return { ...ends, at: position, until: position };
}

/** Where an input that gives something only now takes from: `from`, where it was asked, or where the transport is when the loop brought it back before that. */
export const passFrom = (transport: Pick<Transport, "beat">, from: number) =>
  Math.min(from, transport.beat());

/**
 * The tempo a take from `at` is counted at, `bpm` before the song's first
 * change, and the song's changes after it, from its start: a ramp it begins
 * in goes on in it. Pure.
 */
export function tempiFrom(
  at: number,
  bpm: number,
  changes: readonly TimelineTempoChange[]
): Pick<AudioSource, "tempi" | "tempo"> {
  const tempo = tempoAt(at, bpm, changes);
  const sorted = [...changes].sort((a, b) => a.at - b.at);
  const after = sorted
    .filter((change) => change.at > at + LEAST)
    .map((change) => ({ ...change, at: change.at - at }));
  if (after.length === 0) {
    return { tempo };
  }
  const ramping =
    sorted.findLast((change) => change.at <= at + LEAST)?.ramp === true;
  return {
    tempi: [
      { at: 0, bpm: tempo, ...(ramping ? { ramp: true } : {}) },
      ...after,
    ],
    tempo,
  };
}
