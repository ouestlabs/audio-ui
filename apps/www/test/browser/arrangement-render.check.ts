import type { AudioSource, MidiSource } from "@/models/sources";
import { duckerDevice } from "@/registry/bases/devices/ducker/device";
import { limiterDevice } from "@/registry/bases/devices/limiter/device";
import { renderArrangement } from "@/registry/lib/arrangement/arrangement-player";
import { createArrangementSession } from "@/registry/lib/arrangement/arrangement-session";
import { libraryDevice } from "@/registry/lib/devices/device-library";
import { assert, check, firstDifference } from "./harness.ts";

/** A session, its tracks playing the devices of the whole library. */
const sessionOf = (
  options: Parameters<typeof createArrangementSession>[0]
) => ({
  ...createArrangementSession(options),
  devices: libraryDevice,
});

const RATE = 48_000;

/** A second of a tone, counted at 120 bpm: two beats. */
const TONE: AudioSource = {
  channels: [
    Float32Array.from(
      { length: RATE },
      (_, at) => 0.5 * Math.sin((2 * Math.PI * 440 * at) / RATE)
    ),
  ],
  id: "tone",
  kind: "audio",
  name: "Tone",
  rate: RATE,
  tempo: 120,
};

const NOTE: MidiSource = {
  id: "note",
  kind: "midi",
  length: 1,
  notes: [{ id: "c", lane: "60", length: 1, start: 0, velocity: 0.9 }],
};

/** Four seconds at 120 bpm: the tone from the second second, a middle C on the fourth. */
const toneAndNote = () =>
  sessionOf({
    context: () => null,
    data: {
      bpm: 120,
      clips: [
        { id: "tone-1", lane: "drums", length: 2, source: "tone", start: 2 },
        { id: "note-1", lane: "keys", length: 1, source: "note", start: 6 },
      ],
      length: 16,
      sources: [TONE, NOTE],
      tracks: [
        { id: "drums", name: "Drums" },
        { id: "keys", kind: "midi", name: "Keys" },
      ],
    },
    input: { start: () => Promise.reject(new Error("No input here.")) },
    notes: { start: () => Promise.reject(new Error("No notes here.")) },
  });

/** The loudness of a stretch of the render, from `from` to `to` seconds, as the root of the mean square. */
const rms = (samples: Float32Array, from: number, to: number) => {
  const part = samples.subarray(Math.round(from * RATE), Math.round(to * RATE));
  return Math.sqrt(
    part.reduce((sum, value) => sum + value * value, 0) / part.length
  );
};

check(
  "EXP-006 and EXP-009: a render plays each clip where it lies once its players heard of it, faster than the song",
  async () => {
    const session = toneAndNote();
    const started = performance.now();
    const steps: number[] = [];
    const [left] = await renderArrangement(session, {
      from: 0,
      onProgress: (done) => steps.push(done),
      rate: RATE,
      to: 8,
    });
    const took = performance.now() - started;
    assert(
      left?.length === 4 * RATE,
      `the render lasts ${left?.length} frames`
    );
    assert(took < 4000, `four seconds took ${Math.round(took)} ms to render`);
    assert(rms(left, 0, 0.95) < 1e-4, "silent before the tone");
    assert(rms(left, 1.1, 1.9) > 0.05, "the tone plays from the second second");
    assert(rms(left, 2.1, 2.9) < 1e-3, "silent between the tone and the note");
    assert(rms(left, 3.02, 3.4) > 0.005, "the note plays on the fourth second");
    assert(
      steps.length > 10 && steps.at(-1) === 1,
      `the progress went ${steps.length} times to ${steps.at(-1)}`
    );
  }
);

check("EXP-008: a render stops when its signal aborts", async () => {
  const session = toneAndNote();
  const stop = new AbortController();
  const outcome = await renderArrangement(session, {
    from: 0,
    onProgress: (done) => {
      if (done > 0.25) {
        stop.abort(new Error("Canceled."));
      }
    },
    rate: RATE,
    signal: stop.signal,
    to: 8,
  }).then(
    () => "rendered",
    (error: unknown) => (error instanceof Error ? error.message : String(error))
  );
  assert(outcome === "Canceled.", `the render ended with ${outcome}`);
});

/** Two seconds of a stereo sound: a tone on the left, silence on the right. */
const LEFT_ONLY: AudioSource = {
  channels: [TONE.channels?.[0] as Float32Array, new Float32Array(RATE)],
  id: "left",
  kind: "audio",
  name: "Left",
  rate: RATE,
  tempo: 120,
};

/** One audio track playing `LEFT_ONLY` from the start, its pan at `pan`. */
const pannedOf = (pan: number) =>
  sessionOf({
    context: () => null,
    parameters: [
      {
        anchor: 0,
        default: 0,
        id: "pan",
        label: "Pan",
        max: 50,
        min: -50,
        step: 1,
      },
    ],
    data: {
      bpm: 120,
      clips: [
        { id: "left-1", lane: "one", length: 2, source: "left", start: 0 },
      ],
      length: 4,
      sources: [LEFT_ONLY],
      tracks: [{ id: "one", name: "One", values: { pan } }],
    },
    input: { start: () => Promise.reject(new Error("No input here.")) },
    notes: { start: () => Promise.reject(new Error("No notes here.")) },
  });

check(
  "MIX-009, MIX-010 and EXP-007: at 0 dB and centred, the render is the clip's recording, sample for sample",
  async () => {
    const [left, right] = await renderArrangement(pannedOf(0), {
      from: 0,
      rate: RATE,
      to: 2,
    });
    const recorded = LEFT_ONLY.channels?.[0] as Float32Array;
    const at = firstDifference(left ?? [], recorded);
    assert(at === -1, `the left channel differs at sample ${at}`);
    assert(
      right?.every((value) => value === 0),
      "the right channel stays silent"
    );
  }
);

check(
  "MIX-003: a pan sets each channel by its own gain, nothing of one moving into the other",
  async () => {
    const [toRight, leftOfRight] = await renderArrangement(pannedOf(50), {
      from: 0,
      rate: RATE,
      to: 2,
    }).then((sides) => sides.map((side) => rms(side, 0.1, 0.9)));
    assert(
      toRight < 1e-6 && leftOfRight < 1e-6,
      `turned right, a sound on the left is gone: ${toRight}, ${leftOfRight}`
    );
    const [left] = await renderArrangement(pannedOf(-50), {
      from: 0,
      rate: RATE,
      to: 2,
    });
    const louder =
      rms(left, 0.1, 0.9) / rms(TONE.channels?.[0] as Float32Array, 0.1, 0.9);
    assert(
      Math.abs(20 * Math.log10(louder) - 3.01) < 0.05,
      `turned left, the left side is ${20 * Math.log10(louder)} dB up`
    );
  }
);

/** A tick on a sample of its own, a quarter of a second in, in a second of silence. */
const TICK: AudioSource = {
  channels: [
    Float32Array.from({ length: RATE }, (_, at) => (at === RATE / 4 ? 0.1 : 0)),
  ],
  id: "tick",
  kind: "audio",
  name: "Tick",
  rate: RATE,
  tempo: 120,
};

/** Where the tick comes out, in frames, from the track `heard` of two: one through a limiter that looks ahead, one with no device. */
async function tickOf(heard: "fast" | "slow") {
  const [left] = await renderArrangement(
    sessionOf({
      context: () => null,
      data: {
        bpm: 120,
        clips: ["fast", "slow"].map((lane) => ({
          id: `${lane}-tick`,
          lane,
          length: 2,
          source: "tick",
          start: 0,
        })),
        length: 4,
        sources: [TICK],
        tracks: [
          { id: "fast", muted: heard !== "fast", name: "Fast" },
          {
            devices: [
              {
                device: "audioui.limiter",
                id: "limiter",
                state: { ...limiterDevice.defaults(), enabled: true },
              },
            ],
            id: "slow",
            muted: heard !== "slow",
            name: "Slow",
          },
        ],
      },
      input: { start: () => Promise.reject(new Error("No input here.")) },
      notes: { start: () => Promise.reject(new Error("No notes here.")) },
    }),
    { from: 0, rate: RATE, to: 2 }
  );
  let loudest = 0;
  if (!left) {
    return loudest;
  }
  for (const [at, value] of left.entries()) {
    if (Math.abs(value) > Math.abs(left[loudest] ?? 0)) {
      loudest = at;
    }
  }
  return loudest;
}

check(
  "MIX-012: a track with no device waits for one whose limiter looks ahead, and the render starts that much ahead, so both come out on time to the frame",
  async () => {
    const fast = await tickOf("fast");
    const slow = await tickOf("slow");
    assert(
      fast === RATE / 4 && slow === RATE / 4,
      `the plain track's tick at ${fast}, the limited one's at ${slow}, due at ${RATE / 4}`
    );
  }
);

/** How loud the return plays a track sending it the tone at 0 dB, the track muted and its fader at its bottom, with the return taking its sends before the fader or after it. */
async function returnHears(preFader: boolean) {
  const [left] = await renderArrangement(
    sessionOf({
      context: () => null,
      data: {
        bpm: 120,
        clips: [
          { id: "tone-1", lane: "one", length: 2, source: "tone", start: 0 },
        ],
        length: 4,
        sources: [TONE],
        tracks: [
          {
            id: "one",
            muted: true,
            name: "One",
            values: { "send:verb": 0, volume: -70 },
          },
          { id: "verb", kind: "return", name: "A Reverb", preFader },
        ],
      },
      input: { start: () => Promise.reject(new Error("No input here.")) },
      notes: { start: () => Promise.reject(new Error("No notes here.")) },
      parameters: [
        {
          default: 0,
          id: "volume",
          label: "Volume",
          max: 6,
          min: -70,
          step: 0.1,
          unit: "dB",
        },
      ],
    }),
    { from: 0, rate: RATE, to: 2 }
  );
  return rms(left, 0.1, 0.9);
}

check(
  "MIX-001, MIX-004 and MIX-007: a send before the fader feeds its return from a track muted and faded out, one after it does not",
  async () => {
    const before = await returnHears(true);
    const after = await returnHears(false);
    const tone = rms(TONE.channels?.[0] as Float32Array, 0.1, 0.9);
    assert(
      Math.abs(before / tone - 1) < 1e-3,
      `before the fader, the return plays ${before}, the tone is ${tone}`
    );
    assert(after < 1e-6, `after the fader, the return plays ${after}`);
  }
);

/** How loud a pad plays the tone through a ducker, before a muted kick comes in and while it plays, with the ducker keyed from the kick or from its own sound. */
async function duckedBy(key: string | undefined) {
  const [left] = await renderArrangement(
    sessionOf({
      context: () => null,
      data: {
        bpm: 120,
        clips: [
          { id: "pad-1", lane: "pad", length: 2, source: "tone", start: 0 },
          { id: "kick-1", lane: "kick", length: 1, source: "tone", start: 1 },
        ],
        length: 4,
        sources: [TONE],
        tracks: [
          {
            devices: [
              {
                device: "audioui.ducker",
                id: "ducker",
                ...(key ? { key } : {}),
                state: {
                  ...duckerDevice.defaults(),
                  enabled: true,
                  thresholdDb: -30,
                },
              },
            ],
            id: "pad",
            name: "Pad",
          },
          { id: "kick", muted: true, name: "Kick" },
        ],
      },
      input: { start: () => Promise.reject(new Error("No input here.")) },
      notes: { start: () => Promise.reject(new Error("No notes here.")) },
    }),
    { from: 0, rate: RATE, to: 2 }
  );
  return { alone: rms(left, 0.2, 0.45), keyed: rms(left, 0.75, 0.95) };
}

check(
  "MIX-026: a ducker keyed from a muted kick turns its pad down while the kick plays, and follows its own sound with no key",
  async () => {
    const keyed = await duckedBy("kick");
    const own = await duckedBy(undefined);
    assert(
      keyed.keyed < keyed.alone * 0.6,
      `keyed from the kick, the pad plays ${keyed.alone} before it and ${keyed.keyed} under it`
    );
    assert(
      Math.abs(own.keyed / own.alone - 1) < 0.05,
      `with no key, the pad plays ${own.alone} then ${own.keyed}`
    );
  }
);
