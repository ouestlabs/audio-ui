import type Waveform from "gl-waveform";
import type { Options } from "gl-waveform";
import { FILL_OPTIONS } from "./fills";
import type { WaveLook } from "./look";
import { groundOf, rgbaOf } from "./page-color";
import type { StretchesOf } from "./spectral-color";
import {
  channelInks,
  drawPart,
  laneRows,
  tonesOf,
  type WaveAnalysis,
  type WaveformChannels,
  wipe,
} from "./wave";

/** A stretch of a sound drawn on a canvas of its own: which sound, which seconds of it, and where, in CSS px from the canvas's left. */
export interface WaveformStretch {
  /** The sound's samples, a channel each: kept by identity, so a sound drawn again is not read again. None for a sound drawn from its `leaves`. */
  channels: WaveformChannels;
  /** Seconds of the sound, from and to. */
  from: number;
  /** In place of its samples, those of a sound not held in memory: a channel each, the lowest and highest sample, the sum of squares and the count of every 256 frames. */
  leaves?: readonly Float32Array[];
  left: number;
  /** Samples a second. */
  rate: number;
  /** Drawn from its end to its start. */
  reversed?: boolean;
  to: number;
  width: number;
}

/** Sounds drawn on many canvases through one WebGL2 context. */
export interface SharedWaveform {
  destroy: () => void;
  /**
   * Lets go of the wave of each channel drawn but `lanes`, the samples or the
   * leaves of the sounds still there: a sound no clip can draw any more is
   * not kept in memory for it, nor on the graphics card. Drawn again, it is
   * made again.
   */
  keepOnly: (lanes: ReadonlySet<ArrayLike<number>>) => void;
  /**
   * Draws stretches of sounds on `target`, a 2D canvas whose size is set,
   * in its text colour, or `color` read already, in `look`: what was on it is
   * replaced. Before `gl-waveform` has loaded, it draws nothing and says so.
   */
  paint: (
    target: HTMLCanvasElement,
    stretches: readonly WaveformStretch[],
    look: WaveLook,
    color?: string
  ) => boolean;
}

/**
 * The waveform's painter for many small canvases at once, as the clips of an
 * arrangement are: every stretch is drawn by `gl-waveform` on one canvas no
 * page shows, with the waveform's look, then copied into its own canvas, so a
 * page has one WebGL context whatever the clips it draws. `ready` is called
 * once it can draw. `analysis` colours the wave by frequency, as the
 * waveform's paint takes it: give it the engine's `createSpectralStretches`.
 * Where WebGL 2 is missing, it draws nothing.
 */
export function createSharedWaveform(
  ready: () => void,
  analysis: Pick<WaveAnalysis, "stretches"> = {}
): SharedWaveform {
  let gone = false;
  let Lane: typeof Waveform | undefined;
  let canvas: HTMLCanvasElement | undefined;
  let gl: WebGL2RenderingContext | undefined;
  /** A wave for each channel drawn, by its samples. */
  const waves = new Map<ArrayLike<number>, Waveform>();
  const tints = new WeakMap<WaveformChannels, StretchesOf | undefined>();

  import("gl-waveform")
    .then(({ default: loaded }) => {
      if (!gone) {
        Lane = loaded;
        ready();
      }
    })
    .catch(() => undefined);

  /** A channel's wave, made from its samples, or from its leaves with `leaves`. */
  const waveOf = (channel: ArrayLike<number>, leaves = false) => {
    const made = waves.get(channel);
    if (made) {
      return made;
    }
    if (!Lane) {
      return;
    }
    const data = leaves ? {} : { data: channel };
    let wave: Waveform;
    if (gl) {
      wave = new Lane(gl, data);
    } else {
      canvas ??= document.createElement("canvas");
      wave = new Lane(canvas, data);
      ({ gl } = wave);
    }
    if (leaves) {
      wave.peaks(channel);
    }
    waves.set(channel, wave);
    return wave;
  };
  /** What a stretch is drawn from, a channel each: its samples, or its leaves. */
  const lanesOf = (stretch: WaveformStretch) =>
    stretch.leaves ?? stretch.channels;
  const tintsOf = (stretch: WaveformStretch) => {
    // Coloured by frequency from its samples only.
    if (stretch.leaves) {
      return;
    }
    if (tints.has(stretch.channels)) {
      return tints.get(stretch.channels);
    }
    const next = analysis.stretches?.(stretch.channels, stretch.rate);
    tints.set(stretch.channels, next);
    return next;
  };

  /** Draws a stretch's channels on the shared canvas, from its top left, `height` px tall, in `text` or the look's colours. */
  const render = (
    target: HTMLCanvasElement,
    stretch: WaveformStretch,
    look: WaveLook,
    text: string,
    [height, ratio]: readonly [number, number]
  ) => {
    const lanes = lanesOf(stretch);
    const count = lanes.length;
    const merged = look.lanes === "one" && count > 1;
    const rows = laneRows(height, merged ? 1 : count);
    const inks = merged ? channelInks(target, count, rgbaOf(text)) : [];
    lanes.forEach((channel, index) => {
      const wave = waveOf(channel, Boolean(stretch.leaves));
      const row = rows[merged ? 0 : index];
      if (!(wave && row)) {
        return;
      }
      wave.update({
        ...FILL_OPTIONS[look.fill],
        pixelRatio: ratio,
        viewport: [0, row[0], stretch.width, row[1]],
      } satisfies Options);
      drawPart(
        [wave, undefined],
        index,
        {
          amplitude: [-1, 1],
          left: 0,
          range: [stretch.from * stretch.rate, stretch.to * stretch.rate],
          row,
          width: stretch.width,
        },
        inks[index] ?? text,
        {
          look,
          stretches: tintsOf(stretch),
          tones: () =>
            tonesOf(look.map, rgbaOf(text), rgbaOf(groundOf(target))),
        }
      );
    });
  };

  /** Copies what the shared canvas holds, `size` device px from its top left, into `context` where the stretch goes, turned around when it is reversed. */
  const copy = (
    context: CanvasRenderingContext2D,
    stretch: WaveformStretch,
    [width, tall]: readonly [number, number],
    ratio: number
  ) => {
    if (!canvas) {
      return;
    }
    context.save();
    if (stretch.reversed) {
      context.translate((stretch.left + stretch.width) * ratio, 0);
      context.scale(-1, 1);
    } else {
      context.translate(stretch.left * ratio, 0);
    }
    context.drawImage(canvas, 0, 0, width, tall, 0, 0, width, tall);
    context.restore();
  };

  return {
    destroy: () => {
      gone = true;
      for (const wave of waves.values()) {
        wave.destroy();
      }
      waves.clear();
    },
    keepOnly: (lanes) => {
      for (const [lane, wave] of waves) {
        if (!lanes.has(lane)) {
          wave.destroy();
          waves.delete(lane);
        }
      }
    },
    paint: (target, stretches, look, color) => {
      const context = target.getContext("2d");
      if (!(Lane && context)) {
        return false;
      }
      const text = color ?? getComputedStyle(target).color;
      context.clearRect(0, 0, target.width, target.height);
      const ratio = window.devicePixelRatio || 1;
      const height = target.height / ratio;
      for (const stretch of stretches) {
        const [lane] = lanesOf(stretch);
        const first = lane && waveOf(lane, Boolean(stretch.leaves));
        if (!(first && canvas && gl) || stretch.width * ratio < 1) {
          continue;
        }
        const size = [
          Math.ceil(stretch.width * ratio),
          Math.ceil(height * ratio),
        ] as const;
        if (canvas.width < size[0] || canvas.height < size[1]) {
          canvas.width = Math.max(canvas.width, size[0]);
          canvas.height = Math.max(canvas.height, size[1]);
        }
        wipe(gl);
        render(target, stretch, look, text, [height, ratio]);
        copy(context, stretch, size, ratio);
      }
      return true;
    },
  };
}
