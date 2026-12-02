import type { Transport } from "@/models/transport";

/** The song's length, in beats: eight bars. */
export const SONG_BEATS = 32;

/** Its shape: a level for each slice, the quiet of an intro, then the body, then the tail. */
export const PEAKS = Array.from({ length: 128 }, (_, index) => {
  const share = index / 128;
  const edge = Math.min(share, 1 - share);
  // Rises over the first tenth, holds, and falls over the last.
  const swell = Math.min(0.8, edge * 6);
  const bar = 0.5 + 0.5 * Math.abs(Math.sin(index * 0.9));
  return Math.min(1, swell * bar);
});

type Details = { cancel: () => void; reason: string; source?: string };

/** A move of the playhead as a seek of the transport: a refusal cancels it. */
export function seekTo(transport: Transport, beat: number, details: Details) {
  const moved = transport.seek(beat, {
    reason: details.reason,
    source: details.source,
  });
  if (!moved.ok) {
    details.cancel();
  }
}

/** A move of the loop region as the transport's loop between its edges. */
export function loopTo(
  transport: Transport,
  range: readonly [number, number],
  details: Details
) {
  const moved = transport.loop(range[0], range[1], {
    reason: details.reason,
    source: details.source,
  });
  if (!moved.ok) {
    details.cancel();
  }
}

/** The loop as the region shows it: its edges, and whether it runs. */
export function loopOf(transport: Transport) {
  const { end, on, start } = transport.state().loop;
  return { on, range: [start, end] as const };
}
