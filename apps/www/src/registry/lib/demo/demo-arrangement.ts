import { synthSamples } from "@/engine/synth";
import type { Item } from "@/models/sequence";
import type { ClipSource } from "@/models/sources";

/** What the sounds are made at: a sample rate light enough to make at load, and the song's tempo. */
const RATE = 22_050;
const TEMPO = 120;
const SECONDS_PER_BEAT = 60 / TEMPO;

/** A sound `beats` long, into which each hit is mixed from its beat. */
function sound(beats: number) {
  const samples = new Float32Array(Math.round(beats * SECONDS_PER_BEAT * RATE));
  /** Mixes `voice(t)` in from the beat `at` for `seconds`, `t` its seconds from there. */
  const hit = (at: number, seconds: number, voice: (t: number) => number) => {
    const from = Math.round(at * SECONDS_PER_BEAT * RATE);
    const to = Math.min(samples.length, from + Math.round(seconds * RATE));
    for (let index = from; index < to; index += 1) {
      samples[index] = (samples[index] ?? 0) + voice((index - from) / RATE);
    }
  };
  return { hit, samples };
}

/** Mixes `samples` into `into` from the beat `at`, `level` times as loud; a hat's first difference, high-passed, where `high`. */
function mixIn(
  into: Float32Array,
  at: number,
  samples: Float32Array,
  { high = false, level = 1 } = {}
) {
  const from = Math.round(at * SECONDS_PER_BEAT * RATE);
  const to = Math.min(into.length, from + samples.length);
  for (let index = from; index < to; index += 1) {
    const sample = samples[index - from] ?? 0;
    const value = high ? sample - (samples[index - from - 1] ?? 0) : sample;
    into[index] = (into[index] ?? 0) + level * value;
  }
}

/** The drums' beat, eight bars, on audio.js's generators, each long enough to die away as a struck drum does: a kick on every beat, a snare on two and four, a hat on every eighth. */
function beat(beats: number) {
  const { samples } = sound(beats);
  const kick = synthSamples(
    { amp: 0.9, drop: 2.3, duration: 0.6, freq: 45, kind: "membrane" },
    RATE
  );
  const snare = synthSamples(
    { amp: 0.45, duration: 0.44, kind: "noise", seed: 7 },
    RATE
  );
  const snareTone = synthSamples(
    { amp: 0.2, drop: 0.2, duration: 0.37, freq: 185, kind: "membrane" },
    RATE
  );
  const hat = synthSamples(
    { amp: 1, duration: 0.1, kind: "noise", seed: 11 },
    RATE
  );
  for (let at = 0; at < beats; at += 0.5) {
    const onBeat = at % 1 === 0;
    if (onBeat) {
      mixIn(samples, at, kick);
    }
    if (at % 2 === 1) {
      mixIn(samples, at, snare);
      mixIn(samples, at, snareTone);
    }
    // An offbeat hat louder than one on the beat.
    mixIn(samples, at, hat, { high: true, level: onBeat ? 0.12 : 0.22 });
  }
  return samples;
}

/** The bass's groove: eighths on the chords' roots, the octave on the offbeats. */
function groove(beats: number) {
  const { hit, samples } = sound(beats);
  const roots = [55, 43.65, 65.41, 49];
  for (let at = 0; at < beats; at += 0.5) {
    const root = roots[Math.floor(at / 4) % roots.length] ?? 55;
    const pitch = at % 1 === 0 ? root : root * 2;
    hit(at, 0.45, (t) => {
      const phase = 2 * Math.PI * pitch * t;
      return (
        (0.55 * Math.sin(phase) + 0.25 * Math.sin(2 * phase)) *
        Math.exp(-6 * t) *
        Math.min(1, t * 400)
      );
    });
  }
  return samples;
}

/** The chords, four to a pass: A minor, F, C and G, as MIDI pitches. */
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [55, 60, 64],
  [55, 59, 62],
] as const;

/** A pass at the chords, from the chord `first`, each played as `rhythm` says: where in its bar, how long, how hard. */
function pass(
  name: string,
  first: number,
  rhythm: readonly (readonly [number, number, number])[]
): Item[] {
  return CHORDS.slice(first).flatMap((chord, bar) =>
    rhythm.flatMap(([at, length, velocity], hitIndex) =>
      chord.map((pitch, voice) => ({
        id: `${name}-${bar}-${hitIndex}-${voice}`,
        lane: String(pitch),
        length,
        start: bar * 4 + at,
        velocity,
      }))
    )
  );
}

/** The beat and the groove, made once a page: each call hands out copies, so no arrangement changes another's. */
let sounds: { beat: Float32Array; groove: Float32Array } | undefined;

/**
 * What the arrangement's demo clips play, eight bars at 120 BPM: the drums'
 * beat and the bass's groove, sounds made here rather than decoded, and the
 * keys' three passes at the chords as notes. The second pass is the one the
 * keys' lane plays; the third began a bar late.
 */
export function demoArrangementSources(): ClipSource[] {
  sounds ??= { beat: beat(32), groove: groove(24) };
  return [
    {
      channels: [sounds.beat.slice()],
      id: "beat",
      kind: "audio",
      name: "Beat",
      rate: RATE,
      tempo: TEMPO,
    },
    {
      channels: [sounds.groove.slice()],
      id: "groove",
      kind: "audio",
      name: "Groove",
      rate: RATE,
      tempo: TEMPO,
    },
    {
      id: "chords-1",
      kind: "midi",
      length: 16,
      name: "Chords 1",
      notes: pass("one", 0, [[0, 4, 0.7]]),
    },
    {
      id: "chords-2",
      kind: "midi",
      length: 16,
      name: "Chords 2",
      notes: pass("two", 0, [
        [0, 1.5, 0.9],
        [1.5, 1, 0.6],
        [2.5, 1.5, 0.75],
      ]),
    },
    {
      id: "chords-3",
      kind: "midi",
      length: 12,
      name: "Chords 3",
      notes: pass("three", 1, [
        [0, 2, 0.8],
        [2, 2, 0.65],
      ]),
    },
  ];
}
