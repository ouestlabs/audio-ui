import { peakDb } from "@/lib/engine/analysis/level";
import {
  createLoudnessMeter,
  type LoudnessMeter,
} from "@/lib/engine/analysis/loudness";
import { holdPeaks } from "@/lib/engine/analysis/spectrum";
import type { MeterFrame } from "@/components/audio-ui/meter/levels";
import { createSource } from "@/components/audio-ui/primitive";
import { createSignal, readLevels, type Signal } from ".";

/** How fast a level falls once the signal drops, as a digital peak meter's: 20 dB in 1.7 s. */
const FALL_DB_PER_SECOND = 20 / 1.7;
/** How long the peak stays at the loudest sample before it falls as the level does. */
const PEAK_HOLD_SECONDS = 1.5;
/** How long a channel's clip stays lit after its last sample at full scale. */
const CLIP_HOLD_SECONDS = 3;
/** Under it, a level is silence. */
const SILENCE_DB = -100;
/** The frames an audio context renders at once: how far a frame's samples may reach back past the last frame. */
const QUANTUM = 128;

/** Each channel's level and peak in dBFS, and whether it clipped lately: what a meter of an output draws. */
export interface LevelsFrame extends MeterFrame {
  clipped: readonly boolean[];
  /** The loudest sample of any channel since the levels were cleared, in dBFS: over 0, the output went over full scale (MIX-011). */
  highest: number;
  levels: readonly number[];
  /** Its integrated loudness since the levels were cleared, in LUFS, for levels made with `loudness` (MIX-025). */
  loudness?: number;
  peaks: readonly number[];
}

/** An output's levels: a signal a meter draws every frame and an agent reads in dB, measured from the audio. */
export interface Levels extends Signal<LevelsFrame> {
  /** Forgets the loudest sample and the loudness so far: what a click on a channel's reading does. */
  clear: () => void;
  /** Measures `node`'s channels every animation frame, an analyser each, until the returned function runs, which leaves the levels silent. */
  listen: (node: AudioNode) => () => void;
  /** Takes each channel's latest samples, `elapsed` seconds after the last: what `listen` does every frame. */
  measure: (
    samples: readonly (Float32Array | readonly number[])[],
    elapsed: number
  ) => void;
}

/** Silence on `count` channels, keeping what was the loudest and the loudness: a meter at rest still says how loud it went. */
const silenceOf = (
  count: number,
  kept: Pick<LevelsFrame, "highest" | "loudness"> = {
    highest: Number.NEGATIVE_INFINITY,
  }
): LevelsFrame => ({
  clipped: Array.from({ length: count }, () => false),
  ...kept,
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
 * it and held 3 s, so it goes out by itself; the loudest sample since they
 * were cleared, and with `loudness` the integrated loudness since then, both
 * kept while the sound rests. They come from the audio's own
 * samples (`listen`), and are published through a source only when they
 * change, so a meter follows them without a render and silence costs nothing.
 * An agent reads them in dB; they take no action.
 */
export function createLevels(options: {
  /** The channels' names, as an agent reads them. @default ["left", "right"] */
  channels?: readonly string[];
  id: string;
  label: string;
  /** Measures the integrated loudness too, in LUFS, on the audio thread (`createLoudnessMeter`): what the main channel reads (MIX-025). */
  loudness?: boolean;
}): Levels {
  const channels = options.channels ?? ["left", "right"];
  const source = createSource<LevelsFrame>(
    silenceOf(channels.length, {
      highest: Number.NEGATIVE_INFINITY,
      ...(options.loudness ? { loudness: Number.NEGATIVE_INFINITY } : {}),
    })
  );
  const levels = new Float32Array(channels.length).fill(SILENCE_DB);
  const peaks = new Float32Array(channels.length).fill(SILENCE_DB);
  const peakHolding = new Float32Array(channels.length);
  const levelHolding = new Float32Array(channels.length);
  const clipHolding = new Float32Array(channels.length);
  const loudest = new Float32Array(channels.length);
  let highest = Number.NEGATIVE_INFINITY;
  let loudness = options.loudness ? Number.NEGATIVE_INFINITY : undefined;
  let meter: LoudnessMeter | null = null;
  const kept = () => ({
    highest,
    ...(loudness === undefined ? {} : { loudness }),
  });

  const publish = (next: LevelsFrame) => {
    const now = source.getSnapshot();
    if (
      !(
        same(now.levels, next.levels) &&
        same(now.peaks, next.peaks) &&
        same(now.clipped, next.clipped) &&
        Object.is(now.highest, next.highest) &&
        Object.is(now.loudness, next.loudness)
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
      highest = Math.max(highest, loudest[channel] ?? highest);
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
      ...kept(),
      levels: Array.from(levels, shown),
      peaks: Array.from(peaks, shown),
    });
  };

  const clear = () => {
    highest = Number.NEGATIVE_INFINITY;
    if (loudness !== undefined) {
      loudness = Number.NEGATIVE_INFINITY;
    }
    meter?.clear();
    publish({ ...source.getSnapshot(), ...kept() });
  };

  const silence = () => {
    levels.fill(SILENCE_DB);
    peaks.fill(SILENCE_DB);
    peakHolding.fill(0);
    clipHolding.fill(0);
    publish(silenceOf(channels.length, kept()));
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
    let gone = false;
    if (options.loudness) {
      createLoudnessMeter(node.context, (read) => {
        loudness = read.integrated;
      }).then((made) => {
        if (gone) {
          made?.dispose();
          return;
        }
        meter = made;
        if (made) {
          node.connect(made.input);
        }
      });
    }
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      // Only what played since the last frame, and a render quantum more: the rest was measured then.
      const fresh =
        Math.ceil(((now - last) / 1000) * node.context.sampleRate) + QUANTUM;
      const heard = buffers.map((buffer, index) => {
        analysers[index]?.getFloatTimeDomainData(buffer);
        return fresh < buffer.length
          ? buffer.subarray(buffer.length - fresh)
          : buffer;
      });
      measure(heard, (now - last) / 1000);
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      if (meter) {
        node.disconnect(meter.input);
        meter.dispose();
        meter = null;
      }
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
    clear,
    listen,
    measure,
  };
}