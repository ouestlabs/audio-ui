/**
 * What the Drum machine costs the page's thread: a pad struck (its Drum
 * Synth's hit made, the hats' choke), a tick of the pattern's player (the
 * steps of 25 ms told and struck) on a full pattern of thirty-two steps a row
 * at 120 and 999 BPM, a pad's knob turned (its Drum Synth told), and a pass
 * recorded written (sixty-four hits put on their steps). The audio itself is
 * a stand-in whose nodes cost nothing: what is measured is the script around
 * them, which a frame of 16.7 ms holds with the rest of the page. Run it when
 * the work is done, not on every change:
 * `bun --no-cache src/lab/experiments/drum-machine/speed.bench.ts`.
 *
 * That a step sounds on time at every tempo is tested, not measured: each on
 * its sample from 20 to 999 BPM, none missed nor twice (`models/player`).
 */

import {
  createKit,
  KIT,
  PADS,
  PATTERN,
  stepsRecorded,
  swungStart,
} from "@/lab/experiments/drum-machine/drum-machine.model";
import {
  createKitSound,
  followPadSounds,
} from "@/lab/experiments/drum-machine/drum-machine.sound";
import { installStandInAudio, perCall } from "@/lab/experiments/stand-in-audio";
import { createStepPlayer } from "@/lib/models/player/steps";

installStandInAudio();

const PAD_IDS = PADS.pads.map((pad) => pad.id);

const kit = createKit();
const sound = createKitSound(KIT);
const stopFollowing = followPadSounds(sound, kit.sounds);

// A strike: each pad in turn, the hats choking each other.
const strike = perCall((round) => {
  sound.strike(PAD_IDS[round % PAD_IDS.length] ?? "kit-kick", 0.8);
});

// A full pattern: thirty-two steps on every row.
kit.length.set("32");
kit.pattern.set(
  PAD_IDS.flatMap((lane) =>
    Array.from({ length: 32 }, (_, index) => ({
      id: `${lane}-${index}`,
      lane,
      length: PATTERN.step,
      start: index * PATTERN.step,
      velocity: 0.8,
    }))
  )
);
kit.swing.set(50);

/** The kit's own clock, which the player tells the steps on, moved by hand: the hits told and gone are let go as on a page. */
const clock = sound.clock() as unknown as {
  currentTime: number;
  sampleRate: number;
};

/** A tick of the player every 25 ms of the clock, moved 25 ms a tick, at `bpm`: microseconds a tick, and the hits a tick strikes. */
function ticks(bpm: number) {
  kit.transport.tempo.set(bpm);
  let hits = 0;
  const player = createStepPlayer({
    clock: () => clock,
    heardAt: (step) => swungStart(step, kit.swing.get()),
    hush: sound.hush,
    play: (step, at) => {
      hits += 1;
      sound.strike(step.lane, step.velocity ?? 0.8, at);
    },
    sequence: kit.pattern,
    transport: kit.transport,
  });
  kit.transport.play();
  hits = 0;
  const rounds = 2000;
  const tick = perCall(() => {
    clock.currentTime += 0.025;
    player.tick();
  }, rounds);
  kit.transport.stop();
  player.dispose();
  return { hits: hits / (rounds * 1.1), tick };
}
const slow = ticks(120);
const fast = ticks(999);

// A pad's knob turned: the snare's tune, its Drum Synth told.
const tune = kit.sounds.get("kit-snare")?.controls.parameter("tune");
const knob = perCall((round) => {
  tune?.set(-12 + (round % 240) / 10, { reason: "drag", source: "mouse" });
});

// A pass recorded: sixty-four hits on the pads, put on their steps.
const notes = Array.from({ length: 64 }, (_, index) => ({
  end: index * 0.125 + 0.01,
  pitch: PADS.pads[index % PADS.pads.length]?.note ?? 36,
  start: index * 0.125,
  velocity: 0.7,
}));
const written = stepsRecorded(kit.pattern);
const pass = perCall(() => {
  written({ at: 0, end: 8, notes });
});

stopFollowing();
sound.dispose();
console.table([
  {
    "strike (µs)": strike.toFixed(1),
    "tick at 120 BPM (µs)": slow.tick.toFixed(1),
    "hits a tick at 120": slow.hits.toFixed(1),
    "tick at 999 BPM (µs)": fast.tick.toFixed(1),
    "hits a tick at 999": fast.hits.toFixed(1),
    "knob step (µs)": knob.toFixed(1),
    "pass of 64 hits (µs)": pass.toFixed(1),
  },
]);
