/** Several sounds side by side in time, a row each, one of them edited: pure. */

import type { Stretch } from "./cues";
import type { WaveformGainPoint } from "./gain-line";
import { ROW_GAP, type WaveformChannels } from "./paint-gl";

/** A sound among others, in a row of its own. */
export interface WaveformTrack {
  /** Its samples, a channel each, all at the rate of the other tracks: its row draws them averaged. */
  channels: WaveformChannels;
  /** The times the engine found in it, in place of the waveform's. */
  cues?: readonly number[];
  /** The gain line its samples were made with, in place of the waveform's. */
  gainLine?: readonly WaveformGainPoint[];
  /** What it is called, which no other is. */
  name: string;
  /** The silences the engine found in it, in place of the waveform's. */
  pauses?: readonly Stretch[];
}

/** The pixels over a track's row, where its name is. */
export const TRACK_HEAD = 22;

const mixes = new WeakMap<WaveformChannels, ArrayLike<number>>();

/** `channels` averaged into one, made once for the samples given. */
export function mixed(channels: WaveformChannels): ArrayLike<number> {
  const [first] = channels;
  if (!first || channels.length === 1) {
    return first ?? [];
  }
  const known = mixes.get(channels);
  if (known) {
    return known;
  }
  const mix = new Float32Array(
    Math.max(...channels.map(({ length }) => length))
  );
  for (const channel of channels) {
    for (let index = 0; index < channel.length; index += 1) {
      mix[index] = (mix[index] ?? 0) + (channel[index] ?? 0) / channels.length;
    }
  }
  mixes.set(channels, mix);
  return mix;
}

/** The track whose band, its name and its row, `y` is in: the nearest one between two. */
export function trackAt(
  y: number,
  rows: readonly (readonly [number, number])[]
) {
  const found = rows.findLastIndex(([top]) => y >= top - TRACK_HEAD);
  return Math.max(found, 0);
}

/** Where track `index` of `count` is down the surface, in CSS, as `laneRows` cuts it: its name's top, its row's, and what is left under it. */
export function trackPlace(index: number, count: number) {
  const fixed = ROW_GAP * (count - 1) + TRACK_HEAD * count;
  const place = (rows: number, pixels: number) =>
    `calc((100% - ${fixed}px) * ${rows / count} + ${pixels}px)`;
  const before = index * (ROW_GAP + TRACK_HEAD);
  const after = count - 1 - index;
  return {
    bottom: place(after, after * (ROW_GAP + TRACK_HEAD)),
    head: place(index, before),
    top: place(index, before + TRACK_HEAD),
  };
}
