/**
 * What the Instrument costs the page's thread, per instrument: a key struck
 * (the note on its sixteen voices), a knob's step heard on sixteen notes
 * sounding (the control set, its history, every voice ramped), and a frame of
 * the output's meter (two channels of 2048 samples measured). The audio
 * itself is a stand-in whose nodes cost nothing: what is measured is the
 * script around them, which a frame of 16.7 ms holds with the rest of the
 * page. Run it when the work is done, not on every change:
 * `bun --no-cache src/lab/experiments/instrument/speed.bench.ts`.
 *
 * Measured in the browser beside it (2026-12-06, a laptop, Chrome): a key's
 * note starts about 1 ms after its keydown, then the context's own latency
 * (5.3 ms base, 32 ms out); a knob dragged on sixteen notes kept every frame
 * under 18 ms; rendered offline, sixteen voices of the heaviest instruments
 * take 0.31 ms of each 2.67 ms quantum; the meter changes on 111 frames of 121.
 */

import {
  createSynth,
  INSTRUMENT_IDS,
} from "@/lab/experiments/instrument/instrument.model";
import { createInstrumentSound } from "@/lab/experiments/instrument/instrument.sound";
import { createLevels } from "@/models/signal/levels";

const ROUNDS = 2000;
const NOTES = 16;
const FRAME_SAMPLES = 2048;

const noop = () => undefined;

/** A param that takes every call and does nothing with it. */
function param() {
  const own: Record<string, unknown> = { value: 0 };
  for (const method of [
    "cancelAndHoldAtTime",
    "cancelScheduledValues",
    "exponentialRampToValueAtTime",
    "linearRampToValueAtTime",
    "setTargetAtTime",
    "setValueAtTime",
  ]) {
    own[method] = () => own;
  }
  return own;
}

/** The page's audio, with no audio: each node's methods do nothing, each of its params is one. */
class StandInContext {
  currentTime = 0;
  sampleRate = 48_000;
  destination = this.node();
  close = async () => undefined;
  resume = async () => undefined;
  node() {
    const params = new Map<string, unknown>();
    const own: Record<string, unknown> = {
      connect: (to: unknown) => to,
      context: this,
      disconnect: noop,
      getFloatTimeDomainData: noop,
      setPeriodicWave: noop,
      start: noop,
      stop: noop,
    };
    return new Proxy(own, {
      get: (target, key) => {
        if (key in target || typeof key !== "string") {
          return Reflect.get(target, key);
        }
        if (!params.has(key)) {
          params.set(key, param());
        }
        return params.get(key);
      },
    });
  }
  createPeriodicWave() {
    return {};
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = Array.from(
      { length: channels },
      () => new Float32Array(length)
    );
    return {
      duration: length / sampleRate,
      getChannelData: (index: number) => data[index],
      length,
      numberOfChannels: channels,
      sampleRate,
    };
  }
}
for (const kind of [
  "Analyser",
  "BiquadFilter",
  "BufferSource",
  "ChannelMerger",
  "ChannelSplitter",
  "ConstantSource",
  "Delay",
  "DynamicsCompressor",
  "Gain",
  "Oscillator",
  "WaveShaper",
]) {
  Object.defineProperty(StandInContext.prototype, `create${kind}`, {
    value(this: StandInContext) {
      return this.node();
    },
  });
}
globalThis.AudioContext = StandInContext as unknown as typeof AudioContext;
// The meter's own frames do not run here: `measure` is called by the bench.
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = noop;

/** Microseconds per call of `run`, over `ROUNDS` calls after a warm-up. */
function perCall(run: (round: number) => void) {
  for (let round = 0; round < ROUNDS / 10; round += 1) {
    run(round);
  }
  const start = Bun.nanoseconds();
  for (let round = 0; round < ROUNDS; round += 1) {
    run(round);
  }
  return (Bun.nanoseconds() - start) / ROUNDS / 1000;
}

const rows: Record<string, string>[] = [];
for (const id of INSTRUMENT_IDS) {
  const levels = createLevels({ id: "output", label: "Output level" });
  const sound = createInstrumentSound(levels);
  const synth = createSynth(undefined, undefined, id);
  sound.use(synth.id, synth.controls.state());
  const stop = synth.controls.subscribe(sound.update);

  // A key: a note on, then off, on a player whose voices are free.
  const key = perCall((round) => {
    const target = 48 + (round % NOTES);
    sound.play({ on: true, target, velocity: 0.8 });
    sound.play({ on: false, target, velocity: 0 });
  });

  // Sixteen notes sounding, then a knob's steps, each heard on every voice.
  for (let note = 0; note < NOTES; note += 1) {
    sound.play({ on: true, target: 48 + note, velocity: 0.8 });
  }
  // The first control on a range, a number's: Saw, Bark, a drawbar.
  const knob = synth.controls.parameters.find(
    (each) => "max" in each.descriptor
  );
  if (!(knob && "max" in knob.descriptor)) {
    throw new Error(`${id} has no control on a range.`);
  }
  const { max, min } = knob.descriptor;
  let heard = 0;
  const counting = synth.controls.subscribe(() => {
    heard += 1;
  });
  const step = perCall((round) => {
    knob.set(min + ((round % 100) / 100) * (max - min), {
      reason: "drag",
      source: "mouse",
    });
  });

  // A frame of the meter: two channels of a sine at -6 dB.
  const samples = [0, 1].map(() =>
    Float32Array.from(
      { length: FRAME_SAMPLES },
      (_, index) => 0.5 * Math.sin(index / 10)
    )
  );
  const frame = perCall(() => levels.measure(samples, 1 / 60));

  counting();
  if (heard === 0) {
    throw new Error(`${knob.label} was never heard.`);
  }
  stop();
  sound.dispose();
  rows.push({
    instrument: id,
    knob: knob.label,
    "key (µs)": key.toFixed(1),
    [`knob step on ${NOTES} notes (µs)`]: step.toFixed(1),
    "meter frame (µs)": frame.toFixed(1),
  });
}
console.table(rows);
