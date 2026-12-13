/**
 * audio.js's generators as sounds a context plays: a drum's membrane, its
 * noise and its metal (`@audio/synth-drum`), a metronome's click
 * (`@audio/synth-rhythm`) and a plucked string (`@audio/synth-pluck`), each
 * rendered once for a sample rate and its settings, then kept.
 */

import { membrane, metal, noiseDrum } from "@audio/synth-drum";
import pluck from "@audio/synth-pluck";
import rhythm from "@audio/synth-rhythm";

/** What a sound is made of, by audio.js's generators: its kind and settings, frequencies in hertz and lengths in seconds. */
export type SynthVoice =
  /** A membrane struck: a sine whose pitch falls from `freq × (1 + drop)` to `freq`, a kick or a tom. */
  | {
      amp?: number;
      drop?: number;
      duration: number;
      freq: number;
      kind: "membrane";
    }
  /** A burst of noise dying away, a snare's or a hat's body; `seed` picks another run of it. */
  | { amp?: number; duration: number; kind: "noise"; seed?: number }
  /** Inharmonic squares dying away, a cymbal. */
  | { amp?: number; duration: number; freq: number; kind: "metal" }
  /** A metronome's click, a tone burst of a few milliseconds. */
  | { amp?: number; freq: number; kind: "click" }
  /** A string plucked, `damp` how long it rings, from 0 to 1. */
  | {
      amp?: number;
      damp?: number;
      duration: number;
      freq: number;
      kind: "pluck";
    };

/** The most sounds kept, the least lately used let go first: a knob turned makes a sound for each of its values. */
const KEPT = 256;

const kept = new Map<string, Float32Array>();

/** Where a click's burst has died away: its samples to the last one heard. */
function heardPart(samples: Float32Array) {
  let end = samples.length;
  while (end > 0 && Math.abs(samples[end - 1] ?? 0) < 1e-6) {
    end -= 1;
  }
  return samples.slice(0, end);
}

/** The samples of `voice` as audio.js's generator makes them at `fs`. */
function render(voice: SynthVoice, fs: number): Float32Array {
  switch (voice.kind) {
    case "membrane":
      return membrane(voice.freq, {
        amp: voice.amp,
        drop: voice.drop,
        duration: voice.duration,
        fs,
      });
    case "noise":
      return noiseDrum({
        amp: voice.amp,
        duration: voice.duration,
        fs,
        seed: voice.seed,
      });
    case "metal":
      return metal(voice.freq, {
        amp: voice.amp,
        duration: voice.duration,
        fs,
      });
    case "click":
      // One beat at 60 a minute, accented on its own: one burst.
      return heardPart(
        rhythm({
          accentFreq: voice.freq,
          amp: voice.amp,
          bars: 1,
          beats: 1,
          bpm: 60,
          freq: voice.freq,
          fs,
        })
      );
    default:
      return pluck(voice.freq, {
        amp: voice.amp,
        damp: voice.damp,
        duration: voice.duration,
        fs,
      });
  }
}

/** The samples of `voice` at `sampleRate`, as audio.js's generator makes them, rendered once and kept: read them, never write into them. */
export function synthSamples(
  voice: SynthVoice,
  sampleRate: number
): Float32Array {
  const key = `${sampleRate} ${JSON.stringify(voice)}`;
  const found = kept.get(key);
  if (found) {
    // Lately used: last to go.
    kept.delete(key);
    kept.set(key, found);
    return found;
  }
  const made = render(voice, sampleRate);
  kept.set(key, made);
  for (const old of kept.keys()) {
    if (kept.size <= KEPT) {
      break;
    }
    kept.delete(old);
  }
  return made;
}

/** `voice` as one channel of `context`, at its sample rate, to play from an `AudioBufferSourceNode`. */
export function synthBuffer(
  context: BaseAudioContext,
  voice: SynthVoice
): AudioBuffer {
  const samples = synthSamples(voice, context.sampleRate);
  const buffer = context.createBuffer(
    1,
    Math.max(1, samples.length),
    context.sampleRate
  );
  buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
  return buffer;
}
