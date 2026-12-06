import type { MeterFrame } from "@/components/audio-ui/meter/core";
import { createSource } from "@/components/audio-ui/source";
import { holdPeaks, peakDb } from "@/lib/engine/analysis";
import { createSignal, readLevels, type Signal } from "@/models/signal";

/** How fast a level falls once the signal drops, as a digital peak meter's: 20 dB in 1.7 s. */
const FALL_DB_PER_SECOND = 20 / 1.7;
/** How long the peak stays at the loudest sample before it falls as the level does. */
const PEAK_HOLD_SECONDS = 1.5;
/** How long a channel's clip stays lit after its last sample at full scale. */
const CLIP_HOLD_SECONDS = 3;
/** Under it, a level is silence. */
const SILENCE_DB = -100;

/** Each channel's level and peak in dBFS, and whether it clipped lately: what a meter of an output draws. */
export interface LevelsFrame extends MeterFrame {
  clipped: readonly boolean[];
  levels: readonly number[];
  peaks: readonly number[];
}

/** An output's levels: a signal a meter draws every frame and an agent reads in dB, measured from the audio. */
export interface Levels extends Signal<LevelsFrame> {
  /** Measures `node`'s channels every animation frame, an analyser each, until the returned function runs, which leaves the levels silent. */
  listen: (node: AudioNode) => () => void;
  /** Takes each channel's latest samples, `elapsed` seconds after the last: what `listen` does every frame. */
  measure: (
    samples: readonly (Float32Array | readonly number[])[],
    elapsed: number
  ) => void;
}

const silenceOf = (count: number): LevelsFrame => ({
  clipped: Array.from({ length: count }, () => false),
  levels: Array.from({ length: count }, () => Number.NEGATIVE_INFINITY),
  peaks: Array.from({ length: count }, () => Number.NEGATIVE_INFINITY),
});

/** A level as a meter shows it: silence under the floor. */
const shown = (level: number) =>
  level < SILENCE_DB ? Number.NEGATIVE_INFINITY : level;

const same = <Value>(a: readonly Value[], b: readonly Value[]) =>
  a.length === b.length &&
  a.every((value, index) => Object.is(value, b[index]));

/**
 * The levels of an output, channel by channel, with no framework: each
 * channel's loudest sample, rising with it at once and falling 20 dB in 1.7
 * s, as a digital peak meter's; its peak, held 1.5 s at the loudest, then
 * falling as the level does; its clip, lit by a sample at full scale or over
 * it and held 3 s, so it goes out by itself. They come from the audio's own
 * samples (`listen`), and are published through a source only when they
 * change, so a meter follows them without a render and silence costs nothing.
 * An agent reads them in dB; they take no action.
 */
export function createLevels(options: {
  /** The channels' names, as an agent reads them. @default ["left", "right"] */
  channels?: readonly string[];
  id: string;
  label: string;
}): Levels {
  const channels = options.channels ?? ["left", "right"];
  const source = createSource<LevelsFrame>(silenceOf(channels.length));
  const levels = new Float32Array(channels.length).fill(SILENCE_DB);
  const peaks = new Float32Array(channels.length).fill(SILENCE_DB);
  const peakHolding = new Float32Array(channels.length);
  const levelHolding = new Float32Array(channels.length);
  const clipHolding = new Float32Array(channels.length);
  const loudest = new Float32Array(channels.length);

  const publish = (next: LevelsFrame) => {
    const now = source.getSnapshot();
    if (
      !(
        same(now.levels, next.levels) &&
        same(now.peaks, next.peaks) &&
        same(now.clipped, next.clipped)
      )
    ) {
      source.set(next);
    }
  };

  const measure: Levels["measure"] = (samples, elapsed) => {
    const seconds = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
    for (let channel = 0; channel < channels.length; channel += 1) {
      const sound = samples[channel];
      loudest[channel] = sound ? peakDb(sound) : Number.NEGATIVE_INFINITY;
      clipHolding[channel] =
        (loudest[channel] ?? Number.NEGATIVE_INFINITY) >= 0
          ? CLIP_HOLD_SECONDS
          : Math.max(0, (clipHolding[channel] ?? 0) - seconds);
    }
    holdPeaks(loudest, levels, levelHolding, seconds, {
      fall: FALL_DB_PER_SECOND,
      hold: 0,
    });
    holdPeaks(loudest, peaks, peakHolding, seconds, {
      fall: FALL_DB_PER_SECOND,
      hold: PEAK_HOLD_SECONDS,
    });
    publish({
      clipped: Array.from(clipHolding, (left) => left > 0),
      levels: Array.from(levels, shown),
      peaks: Array.from(peaks, shown),
    });
  };

  const silence = () => {
    levels.fill(SILENCE_DB);
    peaks.fill(SILENCE_DB);
    peakHolding.fill(0);
    clipHolding.fill(0);
    publish(silenceOf(channels.length));
  };

  const listen = (node: AudioNode) => {
    const splitter = node.context.createChannelSplitter(channels.length);
    node.connect(splitter);
    const analysers = channels.map((_, index) => {
      const analyser = node.context.createAnalyser();
      splitter.connect(analyser, index);
      return analyser;
    });
    const buffers = analysers.map(
      (analyser) => new Float32Array(analyser.fftSize)
    );
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      for (const [index, analyser] of analysers.entries()) {
        const buffer = buffers[index];
        if (buffer) {
          analyser.getFloatTimeDomainData(buffer);
        }
      }
      measure(buffers, (now - last) / 1000);
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      node.disconnect(splitter);
      splitter.disconnect();
      silence();
    };
  };

  return {
    ...createSignal({
      id: options.id,
      kind: "levels",
      label: options.label,
      read: readLevels(channels),
      source,
    }),
    listen,
    measure,
  };
}
