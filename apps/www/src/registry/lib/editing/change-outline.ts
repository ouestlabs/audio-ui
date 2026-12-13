/**
 * What a change changed of a sound, over its wave: the outline of the sound
 * as it was, as audio.js draws the sound before its edits, and what it
 * takes away filled in, only where the two differ by a pixel. Samples in, a
 * canvas drawn: no framework, no sound made.
 */

import { laneRows } from "@/registry/primitives/waveform/paint";

/** The samples of a leaf of a channel's extremes: a column of a long sound reads a few of them, not thousands of samples. */
const LEAF = 256;

/** How long a channel's extremes are read before the page takes a turn, in milliseconds. */
const SLICE = 8;

/** How much of what a change takes away shows through its fill. */
const LOST = 0.16;

/** A channel and its extremes, a leaf at a time. */
interface Extremes {
  readonly high: Float32Array;
  readonly low: Float32Array;
  readonly samples: ArrayLike<number>;
}

/** A sound read for its outline: its channels' extremes. */
export type OutlinedSound = readonly Extremes[];

/** Each channel read once, whatever it is drawn over. */
const read = new WeakMap<object, Promise<Extremes>>();

/** A turn of the page: a frame drawn, a key typed. */
const turn = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

async function readExtremes(samples: ArrayLike<number>): Promise<Extremes> {
  const leaves = Math.ceil(samples.length / LEAF);
  const high = new Float32Array(leaves);
  const low = new Float32Array(leaves);
  const readLeaf = (leaf: number) => {
    let most = Number.NEGATIVE_INFINITY;
    let least = Number.POSITIVE_INFINITY;
    const end = Math.min(samples.length, (leaf + 1) * LEAF);
    for (let index = leaf * LEAF; index < end; index += 1) {
      const sample = samples[index] as number;
      most = Math.max(most, sample);
      least = Math.min(least, sample);
    }
    high[leaf] = most;
    low[leaf] = least;
  };
  /** The leaves from `leaf` on, a few milliseconds of them at a time. */
  const readFrom = async (leaf: number): Promise<void> => {
    const since = performance.now();
    let next = leaf;
    while (next < leaves && performance.now() - since <= SLICE) {
      readLeaf(next);
      next += 1;
    }
    if (next < leaves) {
      await turn();
      await readFrom(next);
    }
  };
  await readFrom(0);
  return { high, low, samples };
}

/** A sound's channels read for its outline, each once, the page taking its turns. */
export function outlinedOf(
  channels: readonly ArrayLike<number>[]
): Promise<OutlinedSound> {
  return Promise.all(
    channels.map((channel) => {
      let found = read.get(channel as object);
      if (!found) {
        found = readExtremes(channel);
        read.set(channel as object, found);
      }
      return found;
    })
  );
}

/** The quietest and the loudest of a channel's samples from `from` to `to`: its leaves where they are whole, its samples at their ends. */
export function extremesIn(
  { high, low, samples }: Extremes,
  from: number,
  to: number
): readonly [number, number] {
  const first = Math.max(0, Math.floor(from));
  const last = Math.min(samples.length, Math.max(first + 1, Math.ceil(to)));
  let most = Number.NEGATIVE_INFINITY;
  let least = Number.POSITIVE_INFINITY;
  const take = (index: number, until: number) => {
    for (let each = index; each < until; each += 1) {
      const sample = samples[each] as number;
      most = Math.max(most, sample);
      least = Math.min(least, sample);
    }
  };
  const whole = Math.ceil(first / LEAF);
  const end = Math.floor(last / LEAF);
  if (whole >= end) {
    take(first, last);
  } else {
    take(first, whole * LEAF);
    for (let leaf = whole; leaf < end; leaf += 1) {
      most = Math.max(most, high[leaf] as number);
      least = Math.min(least, low[leaf] as number);
    }
    take(end * LEAF, last);
  }
  return least <= most ? [least, most] : [0, 0];
}

/** What an outline is drawn of, and how the wave under it is shown. */
export interface ChangeView {
  /** The sound as it is, drawn under the outline. */
  readonly after: OutlinedSound;
  /** Whether each channel is in a row of its own, rather than all over each other in one. */
  readonly apart: boolean;
  /** The sound as it was. */
  readonly before: OutlinedSound;
  /** The sample values at the bottom and the top of each row. */
  readonly levels: readonly [number, number];
  /** The stretch shown, `[start, end]` in seconds. */
  readonly range: readonly [number, number];
  /** The samples of a second of them. */
  readonly rate: number;
}

/** A row's channels as one: the quietest and the loudest across them, from `from` to `to`. */
const rowIn = (sound: OutlinedSound, from: number, to: number) => {
  let most = Number.NEGATIVE_INFINITY;
  let least = Number.POSITIVE_INFINITY;
  for (const channel of sound) {
    const [low, high] = extremesIn(channel, from, to);
    most = Math.max(most, high);
    least = Math.min(least, low);
  }
  return [least, most] as const;
};

/** Draws one edge of the sound as it was, its top or its bottom, where it differs from the sound as it is by a pixel, and fills what went between them. */
function drawEdge(
  context: CanvasRenderingContext2D,
  was: readonly number[],
  is: readonly number[],
  { lost, ratio }: { lost: (was: number, is: number) => boolean; ratio: number }
) {
  const line = new Path2D();
  const fill = new Path2D();
  let drawing = false;
  for (const [column, at] of was.entries()) {
    const now = is[column] as number;
    if (Math.abs(at - now) < 1) {
      drawing = false;
      continue;
    }
    const x = (column + 0.5) / ratio;
    if (drawing) {
      line.lineTo(x, at);
    } else {
      line.moveTo(x, at);
      drawing = true;
    }
    if (lost(at, now)) {
      fill.rect(
        column / ratio,
        Math.min(at, now),
        1 / ratio,
        Math.abs(at - now)
      );
    }
  }
  context.globalAlpha = LOST;
  context.fill(fill);
  context.globalAlpha = 1;
  context.stroke(line);
}

/**
 * Draws on `canvas`, in its own colour, what a change changed of a sound:
 * the outline of the sound as it was over the wave of the sound as it is,
 * where the two differ, and what it took away filled in lightly. Nothing
 * where the two are the same to a pixel.
 */
export function drawChange(
  canvas: HTMLCanvasElement,
  { after, apart, before, levels: [low, high], range, rate }: ChangeView
) {
  const context = canvas.getContext("2d");
  const { clientHeight: height, clientWidth: width } = canvas;
  if (!(context && width && height)) {
    return;
  }
  const ratio = globalThis.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const { color } = getComputedStyle(canvas);
  context.fillStyle = color;
  context.strokeStyle = color;
  context.lineWidth = 1;
  context.lineJoin = "round";
  const rows = laneRows(height, apart ? before.length : 1);
  const columns = canvas.width;
  const [start, end] = range;
  const sampleAt = (column: number) =>
    (start + ((end - start) * column) / columns) * rate;
  for (const [row, [top, size]] of rows.entries()) {
    const y = (level: number) =>
      top +
      ((high - Math.max(low, Math.min(high, level))) / (high - low)) * size;
    const was = { high: [] as number[], low: [] as number[] };
    const is = { high: [] as number[], low: [] as number[] };
    const rowOf = (sound: OutlinedSound) =>
      apart ? sound.slice(row, row + 1) : sound;
    for (let column = 0; column < columns; column += 1) {
      const from = sampleAt(column);
      const to = sampleAt(column + 1);
      const [quiet, loud] = rowIn(rowOf(before), from, to);
      const [now, nowLoud] = rowIn(rowOf(after), from, to);
      was.high.push(y(loud));
      was.low.push(y(quiet));
      is.high.push(y(nowLoud));
      is.low.push(y(now));
    }
    // Up the row is louder: what went is over the wave at its top, and under it at its bottom.
    drawEdge(context, was.high, is.high, {
      lost: (at, now) => at < now,
      ratio,
    });
    drawEdge(context, was.low, is.low, { lost: (at, now) => at > now, ratio });
  }
}
