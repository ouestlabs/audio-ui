/**
 * audio.js's own samples, a chime and a handpan, synthesized as its editor
 * makes them (audiojs/audio, `repl/samples.js`, MIT): no file to fetch and no
 * recording. Stereo at 44.1 kHz, a few seconds of sparse, distinct strikes in
 * a hall, with quiet edges, so a waveform reads each and an edit has
 * something to take.
 */

const RATE = 44_100;

/** A note's frequency, in hertz. */
const frequencyOf = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** A fixed run of numbers from -1 to 1, the same each time. */
function randomOf(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return (state / 2_147_483_647) * 2 - 1;
  };
}

const stereo = (seconds: number) => [
  new Float32Array(Math.round(seconds * RATE)),
  new Float32Array(Math.round(seconds * RATE)),
];

/** The gains of the left and right sides of a pan from -1 to 1. */
const sidesOf = (pan: number) => [
  Math.cos(((pan + 1) * Math.PI) / 4),
  Math.sin(((pan + 1) * Math.PI) / 4),
];

/** Adds `render(t)` over `seconds` from `at`, `t` the time into the note, panned from -1 (left) to 1 (right). */
function play(
  channels: Float32Array[],
  at: number,
  seconds: number,
  render: (t: number) => number,
  pan = 0
) {
  const [left = new Float32Array(), right = new Float32Array()] = channels;
  const from = Math.round(at * RATE);
  const count = Math.min(Math.round(seconds * RATE), left.length - from);
  const [toLeft = 0, toRight = 0] = sidesOf(pan);
  for (let index = 0; index < count; index += 1) {
    const value = render(index / RATE);
    left[from + index] = (left[from + index] ?? 0) + toLeft * value;
    right[from + index] = (right[from + index] ?? 0) + toRight * value;
  }
}

/** A struck mode: a sine falling 60 dB in `t60` seconds, rising over the strike's contact so it starts without a click. */
function ring(
  channels: Float32Array[],
  at: number,
  frequency: number,
  level: number,
  t60: number,
  pan = 0,
  contact = 0.001
) {
  if (frequency >= RATE / 2) {
    return;
  }
  const [left = new Float32Array(), right = new Float32Array()] = channels;
  const turn = (2 * Math.PI * frequency) / RATE;
  const fall = 10 ** (-3 / (t60 * RATE));
  const cos = fall * Math.cos(turn);
  const sin = fall * Math.sin(turn);
  const rise = Math.exp(-1 / (contact * RATE));
  const [toLeft = 0, toRight = 0] = sidesOf(pan);
  let x = level;
  let y = 0;
  let gap = 1;
  for (
    let index = Math.round(at * RATE);
    index < left.length && x * x + y * y > 1e-12;
    index += 1
  ) {
    const value = y * (1 - gap);
    left[index] = (left[index] ?? 0) + toLeft * value;
    right[index] = (right[index] ?? 0) + toRight * value;
    const next = x * cos - y * sin;
    y = x * sin + y * cos;
    x = next;
    gap *= rise;
  }
}

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const PASSES = [556, 441, 341, 225];

/** One delay line read and written in a ring. */
function lineOf(length: number) {
  const buffer = new Float32Array(length);
  let at = 0;
  return {
    read: () => buffer[at] ?? 0,
    write: (value: number) => {
      buffer[at] = value;
      at = at + 1 === length ? 0 : at + 1;
    },
  };
}

/**
 * A hall, as Freeverb makes one (Jezar at Dreampoint): eight damped combs into
 * four allpasses per side, fed the sum of both sides, the right side's delays
 * 23 samples longer so they decorrelate; `wet` of it added in place.
 */
function hall(
  channels: Float32Array[],
  { damp, room, wet }: { damp: number; room: number; wet: number }
) {
  const [left = new Float32Array(), right = new Float32Array()] = channels;
  const input = left.map(
    (value, index) => (value + (right[index] ?? 0)) * 0.015
  );
  for (const [side, out] of channels.entries()) {
    const spread = side * 23;
    const combs = COMBS.map((length) => lineOf(length + spread));
    const passes = PASSES.map((length) => lineOf(length + spread));
    const stored = new Float32Array(COMBS.length);
    for (const [index, sample] of input.entries()) {
      let y = 0;
      for (const [comb, line] of combs.entries()) {
        const value = line.read();
        stored[comb] = value * (1 - damp) + (stored[comb] ?? 0) * damp;
        line.write(sample + (stored[comb] ?? 0) * room);
        y += value;
      }
      for (const line of passes) {
        const value = line.read();
        line.write(y + value * 0.5);
        y = value - y;
      }
      out[index] = (out[index] ?? 0) + wet * y;
    }
  }
  return channels;
}

/** Scales the channels by `gain` and fades the last `seconds` before `end` to silence. */
function finish(
  channels: Float32Array[],
  gain: number,
  end: number,
  seconds: number
) {
  const to = Math.round(end * RATE);
  const from = to - Math.round(seconds * RATE);
  const faded = (index: number) => {
    if (index < from) {
      return 1;
    }
    return index >= to
      ? 0
      : 0.5 + 0.5 * Math.cos((Math.PI * (index - from)) / (to - from));
  };
  for (const samples of channels) {
    for (let index = 0; index < samples.length; index += 1) {
      samples[index] = (samples[index] ?? 0) * gain * faded(index);
    }
  }
  return channels;
}

/** A struck tick of noise, falling over `seconds`: a mallet's or a finger's. */
function tick(level: number, seconds: number, noise: () => number) {
  let last = 0;
  return (t: number) => {
    const value = noise();
    const step = value - last;
    last = value;
    return level * step * Math.exp(-t / seconds);
  };
}

/** An airport chime pair, C4 E4 G4 C5 rising, a pause, then falling, on vibraphone bars: modes tuned to 1, 4 and 10 times the note and a few untuned ones above, a mallet's click, in a hall. */
function chime() {
  const out = stereo(8);
  const noise = randomOf(1);
  for (const [index, note] of [60, 64, 67, 72, 72, 67, 64, 60].entries()) {
    const at = 0.5 + index * 0.6 + (index > 3 ? 0.9 : 0);
    const frequency = frequencyOf(note);
    ring(out, at, frequency, 0.5, 2.6);
    ring(out, at, frequency * 1.0015, 0.12, 2.6);
    ring(out, at, frequency * 3.98, 0.2, 0.9);
    ring(out, at, frequency * 9.9, 0.11, 0.3);
    ring(out, at, frequency * 5.52, 0.03, 0.12);
    ring(out, at, frequency * 19.5, 0.045, 0.1);
    play(out, at, 0.006, tick(0.09, 0.0015, noise));
  }
  return finish(
    hall(out, { damp: 0.15, room: 0.86, wet: 0.35 }),
    0.72,
    7.7,
    1.2
  );
}

/** Each note field's modes: its ratio to the note, its level, how long it rings and how far its pair is split, in hertz. */
const HANDPAN_MODES = [
  [1, 1, 2.8, 0.4],
  [2, 0.45, 1.8, 0.7],
  [3, 0.24, 1, 1.1],
  [4.03, 0.1, 0.6, 1.5],
  [5.07, 0.065, 0.45, 1.9],
  [6.12, 0.05, 0.35, 2.3],
  [8.2, 0.03, 0.22, 3],
] as const;
const SHIMMERS = [
  [2870, 0.025],
  [4130, 0.02],
  [5710, 0.014],
] as const;
/** The phrase: when, which note, how hard and where. */
const PHRASE = [
  [0.3, 50, 0.5, 0],
  [0.85, 57, 0.32, -0.35],
  [1.3, 62, 0.3, 0.35],
  [1.75, 65, 0.3, -0.3],
  [2.3, 64, 0.3, 0.3],
  [2.75, 60, 0.28, -0.25],
  [3.25, 62, 0.3, 0.3],
  [3.9, 50, 0.4, 0],
  [3.9, 69, 0.28, -0.35],
] as const;

/**
 * A handpan in D Kurd, a slow phrase under the fingers. Each note field is
 * tuned in three, the note, its octave and the fifth above that, each ringing
 * as a slightly split pair that shimmers, with the steel's untuned modes above
 * them; a finger's quick strike and its tick, the shell's low hum, and the
 * center ding ringing along with the notes that share its pitch.
 */
function handpan() {
  const out = stereo(6.4);
  const noise = randomOf(4);
  for (const [at, note, level, pan] of PHRASE) {
    const frequency = frequencyOf(note);
    for (const [ratio, gain, t60, split] of HANDPAN_MODES) {
      ring(out, at, frequency * ratio, level * gain, t60, pan, 0.0025);
      ring(
        out,
        at,
        frequency * ratio + split,
        level * gain * 0.6,
        t60,
        pan,
        0.0025
      );
    }
    for (const [shimmer, gain] of SHIMMERS) {
      ring(
        out,
        at,
        shimmer * (1 + 0.03 * (note % 5)),
        level * gain,
        0.18,
        -pan
      );
    }
    ring(out, at, 145, level * 0.12, 0.35, 0, 0.003);
    if (note % 12 === 2) {
      ring(out, at, frequencyOf(50) * 2, level * 0.06, 3, -pan, 0.02);
    }
    play(out, at, 0.012, tick(level * 0.12, 0.002, noise), pan);
  }
  return finish(hall(out, { damp: 0.3, room: 0.8, wet: 0.2 }), 0.7, 6.1, 1.4);
}

const MAKERS = { chime, handpan };

/** A sample of audio.js by name. */
export type DemoSampleName = keyof typeof MAKERS;

/** The samples there are, by the file name a script opens them by. */
export const DEMO_SAMPLE_FILES: Record<DemoSampleName, string> = {
  chime: "chime.wav",
  handpan: "handpan.wav",
};

const made = new Map<DemoSampleName, Float32Array[]>();

/** A sample's channels and rate, synthesized the first time it is asked, then the same ones. */
export function demoSample(name: DemoSampleName) {
  const known = made.get(name) ?? MAKERS[name]();
  made.set(name, known);
  return { channels: known as readonly Float32Array[], sampleRate: RATE };
}
