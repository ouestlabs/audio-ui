import type { AudioSource, MidiSource } from "@/models/sources";
import { renderArrangement } from "@/registry/lib/arrangement/arrangement-player";
import { createArrangementSession } from "@/registry/lib/arrangement/arrangement-session";
import { assert, check } from "./harness.ts";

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
const sessionOf = () =>
  createArrangementSession({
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
    const session = sessionOf();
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
  const session = sessionOf();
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
