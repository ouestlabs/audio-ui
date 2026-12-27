import { describe, expect, test } from "bun:test";
import { analyzeBeat } from "./recording";

describe("CLP-018: the beat a recording comes in with", () => {
  const RATE = 48_000;

  /** A seeded noise generator: the same hits every run. */
  function noiseFrom(seed: number) {
    let state = seed;
    return () => {
      state = (state * 1_103_515_245 + 12_345) & 0x7f_ff_ff_ff;
      return (state / 0x7f_ff_ff_ff) * 2 - 1;
    };
  }

  /** `seconds` of a kick on each odd beat and a snare on each even one at `bpm`, from `start`. */
  function groove(bpm: number, seconds: number, start: number) {
    const data = new Float32Array(seconds * RATE);
    const noise = noiseFrom(1);
    const beat = 60 / bpm;
    for (let index = 0; start + index * beat < seconds; index += 1) {
      const from = Math.round((start + index * beat) * RATE);
      for (
        let frame = 0;
        frame < 0.25 * RATE && from + frame < data.length;
        frame += 1
      ) {
        const time = frame / RATE;
        const sound =
          index % 2 === 0
            ? 0.9 * Math.sin(2 * Math.PI * 55 * time)
            : 0.5 * noise();
        data[from + frame] =
          (data[from + frame] as number) + sound * Math.exp(-time * 20);
      }
    }
    return data;
  }

  test("a tempo between whole BPM is read to a hundredth, with its first beat", () => {
    const { estimate, transients } = analyzeBeat(
      [groove(127.3, 60, 0.4)],
      RATE
    );
    expect(estimate?.bpm).toBeCloseTo(127.3, 2);
    expect(estimate?.firstBeat).toBeCloseTo(0.4, 3);
    expect(transients.length).toBeGreaterThan(100);
  });

  test("a stereo recording is read from its mix", () => {
    const left = groove(93.7, 40, 0.25);
    const { estimate } = analyzeBeat(
      [left, left.map((sample) => sample * 0.5)],
      RATE
    );
    expect(estimate?.bpm).toBeCloseTo(93.7, 2);
  });

  test("silence and noise have no tempo", () => {
    const noise = noiseFrom(9);
    expect(analyzeBeat([new Float32Array(4 * RATE)], RATE)).toEqual({
      estimate: null,
      transients: [],
    });
    expect(
      analyzeBeat(
        [Float32Array.from({ length: 10 * RATE }, () => 0.2 * noise())],
        RATE
      ).estimate
    ).toBeNull();
  });

  /** `seconds` of a sound at `rate`, from what it is at each time. */
  const soundOf = (
    seconds: number,
    rate: number,
    at: (time: number) => number
  ) =>
    Float32Array.from({ length: seconds * rate }, (_, index) =>
      at(index / rate)
    );

  /** Three sines held together, `ratio` higher. */
  const chord = (time: number, ratio = 1) =>
    [220, 277.18, 329.63].reduce(
      (sum, hz) => sum + 0.1 * Math.sin(2 * Math.PI * hz * ratio * time),
      0
    );

  for (const rate of [44_100, 48_000]) {
    for (const seconds of [2, 4, 16]) {
      test(`held sounds of ${seconds} s have no tempo, at ${rate} Hz`, () => {
        const held: Record<string, (time: number) => number> = {
          chord,
          "chord faded in and out": (time) =>
            chord(time) * Math.min(1, time, seconds - time),
          "chord left to ring": (time) => 3 * chord(time) * Math.exp(-time / 3),
          "chord with a tremolo": (time) =>
            chord(time) * (1 + 0.3 * Math.sin(2 * Math.PI * 5 * time)),
          "note with a vibrato": (time) =>
            0.3 *
            Math.sin(
              2 * Math.PI * 220 * time + 3 * Math.sin(2 * Math.PI * 5 * time)
            ),
          sine: (time) => 0.3 * Math.sin(2 * Math.PI * 220 * time),
          "two chords": (time) => chord(time, time < seconds / 2 ? 1 : 1.335),
        };
        const warped = Object.keys(held).filter(
          (name) =>
            analyzeBeat(
              [soundOf(seconds, rate, held[name] as (time: number) => number)],
              rate
            ).estimate
        );
        expect(warped).toEqual([]);
      });
    }
  }

  test("a groove under a held chord, its level even, keeps its tempo", () => {
    const drums = groove(100, 16, 0);
    const mix = drums.map((sample, index) =>
      Math.tanh(sample + 5 * chord(index / RATE))
    );
    expect(analyzeBeat([mix], RATE).estimate?.bpm).toBeCloseTo(100, 0);
  });

  test("chords that change in time have a tempo, with no attack between them", () => {
    const ratios = [1, 1.335, 1.498, 1.189];
    const mix = soundOf(16, RATE, (time) =>
      chord(time, ratios[Math.floor(time / 1.2) % 4])
    );
    expect(analyzeBeat([mix], RATE).estimate?.bpm).toBeCloseTo(100, 0);
  });

  test("a loop of one bar keeps its tempo", () => {
    expect(analyzeBeat([groove(120, 2, 0)], RATE).estimate).not.toBeNull();
  });
});
