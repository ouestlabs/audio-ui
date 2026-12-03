/** How each track is shown and heard, by its name, and where that puts its row: pure. */

import { laneRows, ROW_GAP } from "./paint-gl";
import { TRACK_HEAD } from "./tracks";

/** What is set of a track: what is left out is as it comes. */
export interface WaveformTrackSettings {
  /** The colour of its sound and its name, any CSS one. @default the waveform's */
  color?: string;
  /** How high its row is, in pixels. @default its share of the waveform */
  height?: number;
  /** A press in its row does not take it, and nothing edits it. */
  locked?: boolean;
  /** It is not heard, and is drawn fainter: the app leaves it out of what plays. */
  muted?: boolean;
}

export type WaveformTracksSettings = Readonly<
  Record<string, WaveformTrackSettings>
>;

/** The least a row is when the tracks share the height, and the least and most one is dragged to, in pixels. */
export const LEAST_SHARE = 40;
export const LEAST_ROW = 24;
export const MOST_ROW = 800;

export const trackHeight = (height: number) =>
  Math.round(Math.min(Math.max(height, LEAST_ROW), MOST_ROW));

/** The rows of the tracks: each one's height, or `null` for its share, and how far they are scrolled up. */
export interface TrackLayout {
  heights: readonly (number | null)[];
  scroll: number;
}

/** The rows `names` have, with what is set of them. */
export const layoutOfTracks = (
  names: readonly string[],
  settings: WaveformTracksSettings,
  scroll: number
): TrackLayout => ({
  heights: names.map((name) => settings[name]?.height ?? null),
  scroll,
});

const fixedOf = ({ heights }: TrackLayout) =>
  ROW_GAP * (heights.length - 1) +
  TRACK_HEAD * heights.length +
  heights.reduce<number>((all, each) => all + (each ?? 0), 0);

const sharing = ({ heights }: TrackLayout) =>
  heights.filter((each) => each === null).length;

/** How far the tracks can be scrolled in a surface `height` px high: not at all while they fit. */
export function spareOf(height: number, layout: TrackLayout) {
  const count = sharing(layout);
  const room = height - fixedOf(layout);
  return Math.max(0, count * LEAST_SHARE - room);
}

/** The row of each track in a surface `height` px high, as `[y, height]`, its name over it. */
export function trackRows(
  height: number,
  layout: TrackLayout
): (readonly [number, number])[] {
  const { heights, scroll } = layout;
  const count = sharing(layout);
  const room = height - fixedOf(layout);
  if (count === heights.length && room >= count * LEAST_SHARE) {
    return laneRows(height, count, TRACK_HEAD);
  }
  const share = Math.max(LEAST_SHARE, room / Math.max(count, 1));
  let at = -Math.min(scroll, spareOf(height, layout));
  return heights.map((each) => {
    const top = Math.round(at + TRACK_HEAD);
    const bottom = at + TRACK_HEAD + (each ?? share);
    at = bottom + ROW_GAP;
    return [top, Math.round(bottom) - top] as const;
  });
}

/** Where track `index` is down the surface, in CSS, as `trackRows` cuts it: its name's top, its row's, and what is left under it. */
export function trackPlace(index: number, layout: TrackLayout) {
  const { heights, scroll } = layout;
  const count = sharing(layout);
  const fixed = fixedOf(layout);
  const before = heights.slice(0, index);
  const shares = before.filter((each) => each === null).length;
  const pixels = before.reduce<number>(
    (all, each) => all + (each ?? 0) + ROW_GAP + TRACK_HEAD,
    0
  );
  const share = `max(${LEAST_SHARE}px, (100% - ${fixed}px) / ${Math.max(count, 1)})`;
  const gone = scroll
    ? ` - min(${scroll}px, max(0px, ${fixed}px + ${share} * ${count} - 100%))`
    : "";
  const row = heights[index] ?? null;
  const own = row === null ? share : `${row}px`;
  const at = (more: number) =>
    `${pixels + more}px + ${share} * ${shares}${gone}`;
  return {
    bottom: `calc(100% - (${at(TRACK_HEAD)} + ${own}))`,
    foot: `calc(${at(TRACK_HEAD)} + ${own})`,
    head: `calc(${at(0)})`,
    top: `calc(${at(TRACK_HEAD)})`,
  };
}

const REFUSED: Record<
  keyof WaveformTrackSettings,
  (value: unknown) => string | null
> = {
  color: (value) =>
    typeof value === "string"
      ? null
      : "A track's colour is a CSS colour, or \"\" for the waveform's.",
  height: (value) =>
    Number.isFinite(value) && Number(value) >= 0
      ? null
      : `A track's height is in pixels, from ${LEAST_ROW} to ${MOST_ROW}, or 0 for its share.`,
  locked: (value) =>
    typeof value === "boolean"
      ? null
      : "A track is locked or not: true or false.",
  muted: (value) =>
    typeof value === "boolean"
      ? null
      : "A track is muted or not: true or false.",
};

/** Why settings cannot be a track's; `null` when they can. */
export function settingsRefused(settings: WaveformTrackSettings) {
  for (const [key, value] of Object.entries(settings)) {
    const refused = REFUSED[key as keyof WaveformTrackSettings];
    if (!refused) {
      return `A track has no "${key}". It has: color, height, locked, muted.`;
    }
    const why = value === undefined ? null : refused(value);
    if (why) {
      return why;
    }
  }
  return null;
}

/** The settings with a track's changed: what comes back to what it is without them is left out. */
export function withSettings(
  all: WaveformTracksSettings,
  name: string,
  change: WaveformTrackSettings
): WaveformTracksSettings {
  const { [name]: was, ...others } = all;
  const next: WaveformTrackSettings = { ...was, ...change };
  if (next.height) {
    next.height = trackHeight(next.height);
  }
  const kept = Object.fromEntries(
    Object.entries(next).filter(([, value]) => Boolean(value))
  );
  return Object.keys(kept).length ? { ...others, [name]: kept } : others;
}

/** Whether a track is heard and no other is. */
export const isAlone = (
  all: WaveformTracksSettings,
  names: readonly string[],
  name: string
) =>
  !all[name]?.muted && names.every((each) => each === name || all[each]?.muted);

/** One track heard alone, the others muted; every one heard when it is alone already. */
export function soloed(
  all: WaveformTracksSettings,
  names: readonly string[],
  name: string
): WaveformTracksSettings {
  const alone = isAlone(all, names, name);
  return names.reduce(
    (next, each) =>
      withSettings(next, each, { muted: !alone && each !== name }),
    all
  );
}
