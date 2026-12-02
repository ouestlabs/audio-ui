/** Where a press or a click lands in a sound's own landmarks: pure, over times the engine found. */

/** A stretch of time, `[start, end]`. */
export type Stretch = readonly [number, number];

/** How near a cue and a pause's edge are to be the same place, in seconds: two ways of finding one hit. */
export const SAME_PLACE = 0.03;

/** `time`, or the nearest of `cues` when one is within `tolerance` of it. */
export function nearestCue(
  time: number,
  cues: readonly number[],
  tolerance: number
) {
  let found: number | null = null;
  let distance = tolerance;
  for (const cue of cues) {
    const away = Math.abs(cue - time);
    if (away <= distance) {
      found = cue;
      distance = away;
    }
  }
  return found;
}

/** The stretch of `edges` around `time`. */
function between(
  time: number,
  edges: readonly number[],
  duration: number
): Stretch {
  let start = 0;
  let end = duration;
  for (const edge of edges) {
    if (edge <= time && edge > start) {
      start = edge;
    }
    if (edge > time && edge < end) {
      end = edge;
    }
  }
  return [start, end];
}

const pauseAt = (time: number, pauses: readonly Stretch[]) =>
  pauses.find(([start, end]) => time >= start && time <= end);

/** What a double-click takes: the pause under `time`, else the fragment between the cues either side, or between the pauses' edges where no cue was found. */
export function fragmentAt(
  time: number,
  duration: number,
  cues: readonly number[],
  pauses: readonly Stretch[]
): Stretch {
  return (
    pauseAt(time, pauses) ??
    between(time, cues.length ? cues : pauses.flat(), duration)
  );
}

/** What a triple-click takes: the pause under `time`, else the sound between the pauses either side, its edges on the cues where they are the same place. */
export function phraseAt(
  time: number,
  duration: number,
  cues: readonly number[],
  pauses: readonly Stretch[]
): Stretch {
  return (
    pauseAt(time, pauses) ??
    between(
      time,
      pauses.flat().map((edge) => nearestCue(edge, cues, SAME_PLACE) ?? edge),
      duration
    )
  );
}
