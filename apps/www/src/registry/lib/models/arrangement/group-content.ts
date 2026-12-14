import type { Item } from "../sequence";
import { playedLane, type Track, tracksIn } from "../tracks";
import { hueOf } from "./clip-look";
import { clipColorOn } from "./track-gestures";

/** A clip drawn small in its group's lane: where it is in the time and down the lane, and its colour. */
export interface GroupedClip {
  id: string;
  style: Record<string, string>;
}

/** The element a group's lane draws its tracks' clips in, over its whole height: nothing in it takes a press. */
export const GROUP_CONTENT_CLASS =
  "pointer-events-none absolute inset-x-0 inset-y-1";

/** A clip of a group's tracks, in its lane. */
export const GROUPED_CLIP_CLASS =
  "absolute min-w-px rounded-[1px] bg-[var(--clip-color,var(--primary))] opacity-60 data-muted:bg-muted-foreground data-muted:opacity-30";

/**
 * What a group's lane shows of the tracks in it: a row for each, down the
 * lane, with the clips it plays. A group in it counts by its tracks.
 */
export function groupedClips(
  tracks: readonly Track[],
  group: string,
  items: readonly Item[]
): (GroupedClip & { muted: boolean })[] {
  const inside = new Set(tracksIn(tracks, group));
  const rows = tracks.filter(
    (track) => inside.has(track.id) && track.kind !== "group"
  );
  return rows.flatMap((track, row) =>
    items
      .filter((item) => item.lane === playedLane(track))
      .map((item) => {
        const color = clipColorOn(item, track);
        return {
          id: item.id,
          muted: item.muted === true,
          style: {
            ...(color ? { "--clip-color": hueOf(color) } : {}),
            height: `calc(${100 / rows.length}% - 1px)`,
            left: `calc(var(--timeline-unit) * ${item.start})`,
            top: `${(100 * row) / rows.length}%`,
            width: `calc(var(--timeline-unit) * ${item.length})`,
          },
        };
      })
  );
}
