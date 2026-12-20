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

import { INSTRUMENT_IDS } from "@/lab/experiments/instrument/instrument.model";
import { installStandInAudio, perCall } from "@/lab/experiments/stand-in-audio";
import { createSynth } from "@/lib/instrument-controls";
import { createInstrumentSound } from "@/lib/instrument-sound";
import { createLevels } from "@/lib/models/signal/levels";

const NOTES = 16;
const FRAME_SAMPLES = 2048;

installStandInAudio();
const context = new AudioContext();

const rows: Record<string, string>[] = [];
for (const id of INSTRUMENT_IDS) {
  const levels = createLevels({ id: "output", label: "Output level" });
  const sound = createInstrumentSound(levels, () => context);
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
