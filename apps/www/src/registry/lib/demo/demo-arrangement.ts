import type { Item } from "@/models/sequence";
import type { ClipSource } from "@/models/sources";

/** What the sounds are made at: a sample rate light enough to make at load, and the song's tempo. */
const RATE = 22_050;
const TEMPO = 120;
const SECONDS_PER_BEAT = 60 / TEMPO;

/** The same noise at every load, so a picture and a test see the same sound. */
function noise(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 2_147_483_648 - 1;
  };
}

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

/** The drums' beat, eight bars: a kick on every beat, a snare on two and four, a hat on every eighth. */
function beat(beats: number) {
  const { hit, samples } = sound(beats);
  const random = noise(7);
  for (let at = 0; at < beats; at += 0.5) {
    const onBeat = at % 1 === 0;
    if (onBeat) {
      hit(at, 0.35, (t) => {
        const phase =
          2 * Math.PI * (45 * t + (105 / 18) * (1 - Math.exp(-18 * t)));
        return 0.9 * Math.sin(phase) * Math.exp(-9 * t);
      });
    }
    if (at % 2 === 1) {
      hit(
        at,
        0.25,
        (t) =>
          (0.45 * random() + 0.2 * Math.sin(2 * Math.PI * 185 * t)) *
          Math.exp(-16 * t)
      );
    }
    // An offbeat hat louder than one on the beat.
    const loud = onBeat ? 0.12 : 0.22;
    let last = 0;
    hit(at, 0.06, (t) => {
      const next = random();
      const high = next - last;
      last = next;
      return loud * high * Math.exp(-70 * t);
    });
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
