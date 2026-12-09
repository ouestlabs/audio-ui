/** Where a sound clips: its samples at full scale or past it. Pure. */

/** A stretch that clips, in one channel or one track's. */
export interface WaveformClipping {
  /** The row it is in: a channel's place, or a track's. */
  channel: number;
  /** The seconds it runs over, `[start, end]`. */
  range: readonly [number, number];
}

/** A stretch that clips, with where it first crosses full scale. */
export interface ClippedStretch extends WaveformClipping {
  /** Where it first goes past the top, and past the bottom: `null` where it never does. */
  over: number | null;
  under: number | null;
}

/** Crossings closer than this are one stretch, in samples: a block of audio.js's. */
const BLOCK = 1024;

/** The most stretches an agent reads. */
const MOST = 32;

const found = new WeakMap<
  ArrayLike<number>,
  { rate: number; stretches: ClippedStretch[] }
>();

/** The stretches of a channel at full scale or past it, read once for the samples given. */
function clippedIn(samples: ArrayLike<number>, rate: number) {
  const known = found.get(samples);
  if (known?.rate === rate) {
    return known.stretches;
  }
  const stretches: ClippedStretch[] = [];
  let last = Number.NEGATIVE_INFINITY;
  let open: ClippedStretch | undefined;
  for (let index = 0; index < samples.length; index += 1) {
    const value = samples[index] ?? 0;
    if (value < 1 && value > -1) {
      continue;
    }
    const time = index / rate;
    const end = (index + 1) / rate;
    if (open && index - last <= BLOCK) {
      open.range = [open.range[0], end];
    } else {
      open = { channel: 0, over: null, range: [time, end], under: null };
      stretches.push(open);
    }
    if (value > 0) {
      open.over ??= time;
    } else {
      open.under ??= time;
    }
    last = index;
  }
  found.set(samples, { rate, stretches });
  return stretches;
}

/** The stretches that clip in each row, whose samples are one channel or a track's. */
export const clippedRows = (
  rows: readonly (readonly ArrayLike<number>[])[],
  rate: number
): ClippedStretch[] =>
  rows.flatMap((channels, channel) =>
    channels.flatMap((samples) =>
      clippedIn(samples, rate).map((stretch) => ({ ...stretch, channel }))
    )
  );

const read = new WeakMap<
  ArrayLike<number>,
  { key: unknown[]; clipping: WaveformClipping[] }
>();

/** What an agent reads of `rows`, the same list while their samples are. */
export function clippingIn(
  rows: readonly (readonly ArrayLike<number>[])[],
  rate: number
): readonly WaveformClipping[] {
  const key = [rate, ...rows.flatMap((channels) => [...channels, null])];
  const first = rows[0]?.[0];
  const known = first && read.get(first);
  if (
    known?.key.length === key.length &&
    known.key.every((each, index) => each === key[index])
  ) {
    return known.clipping;
  }
  const clipping = clippingOf(clippedRows(rows, rate));
  if (first) {
    read.set(first, { clipping, key });
  }
  return clipping;
}

/** The stretches as an agent reads them: in order, those that meet joined, the nearest too until few are left. */
export function clippingOf(
  stretches: readonly ClippedStretch[]
): WaveformClipping[] {
  let gap = 0;
  for (;;) {
    const joined: { channel: number; range: [number, number] }[] = [];
    for (const { channel, range } of [...stretches].sort(
      (a, b) => a.channel - b.channel || a.range[0] - b.range[0]
    )) {
      const before = joined.at(-1);
      if (before?.channel === channel && range[0] - before.range[1] <= gap) {
        before.range[1] = Math.max(before.range[1], range[1]);
      } else {
        joined.push({ channel, range: [...range] });
      }
    }
    const rows = new Set(joined.map(({ channel }) => channel)).size;
    if (joined.length <= Math.max(MOST, rows)) {
      return joined;
    }
    gap = Math.max(gap * 2, 0.05);
  }
}
