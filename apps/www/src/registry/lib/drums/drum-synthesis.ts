/**
 * A drum kit and a metronome's click on audio.js's generators
 * (`@/engine/synth`): each hit is audio.js's membrane, noise or click,
 * rendered once and kept, then shaped and placed on the audio clock here, a
 * snare's noise band-passed and a hat's high-passed.
 */

import { type SynthVoice, synthBuffer } from "@/engine/synth";

/** A kick's membrane falls to here, in hertz, from `1 + KICK_DROP` times it. */
const KICK_FREQ = 40;
const KICK_DROP = 2.75;
const KICK_DECAY = 0.2;

const SNARE_NOISE_FREQ = 1800;
const SNARE_DECAY = 0.15;
const SNARE_TONE_FREQ = 180;
const SNARE_TONE_DECAY = 0.05;

const HIHAT_HIGHPASS_FREQ = 7000;
const HIHAT_DECAY = 0.05;

const CLICK_FREQ = 1000;
const CLICK_ACCENT_FREQ = 1500;
const CLICK_LEVEL = 0.4;

/** Shapes one hit: `tune` in semitones from the voice's own pitch, `decay` in seconds. */
export interface DrumOptions {
  decay?: number;
  tune?: number;
}

const ratio = (tune = 0) => 2 ** (tune / 12);

/** Plays `voice` at `time` into `destination` at `level`, through `through` where it is given: its source, to stop. */
function hit(
  ctx: BaseAudioContext,
  destination: AudioNode,
  time: number,
  voice: SynthVoice,
  { level = 1, through }: { level?: number; through?: AudioNode } = {}
) {
  const source = ctx.createBufferSource();
  source.buffer = synthBuffer(ctx, voice);
  const gain = ctx.createGain();
  gain.gain.value = level;
  if (through) {
    source.connect(through).connect(gain);
  } else {
    source.connect(gain);
  }
  gain.connect(destination);
  source.start(time);
  return source;
}

/** A filter of `type` at `frequency`, for one hit. */
function filterOf(
  ctx: BaseAudioContext,
  type: BiquadFilterType,
  frequency: number
) {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  return filter;
}

/**
 * A metronome's click at `time` on the audio clock, audio.js's click, higher
 * on the first beat of a bar. Returns its source: stop it to take back a click
 * that has not sounded yet.
 */
export function triggerClick(
  destination: AudioNode,
  time: number,
  accent: boolean
): AudioBufferSourceNode {
  return hit(destination.context, destination, time, {
    amp: CLICK_LEVEL,
    freq: accent ? CLICK_ACCENT_FREQ : CLICK_FREQ,
    kind: "click",
  });
}

/** audio.js's membrane: a sine whose pitch falls from 150 Hz to 40 Hz as it dies, a classic 808-style kick. */
export function triggerKick(
  ctx: BaseAudioContext,
  destination: AudioNode,
  time: number,
  { decay = KICK_DECAY, tune }: DrumOptions = {}
): void {
  hit(ctx, destination, time, {
    amp: 1,
    drop: KICK_DROP,
    duration: decay,
    freq: KICK_FREQ * ratio(tune),
    kind: "membrane",
  });
}

/** audio.js's noise, band-passed, for the body, and a short membrane for the attack. */
export function triggerSnare(
  ctx: BaseAudioContext,
  destination: AudioNode,
  time: number,
  { decay = SNARE_DECAY, tune }: DrumOptions = {}
): void {
  hit(
    ctx,
    destination,
    time,
    { amp: 1, duration: decay, kind: "noise" },
    { through: filterOf(ctx, "bandpass", SNARE_NOISE_FREQ * ratio(tune)) }
  );
  hit(ctx, destination, time, {
    amp: 0.5,
    drop: 0.5,
    duration: SNARE_TONE_DECAY,
    freq: SNARE_TONE_FREQ * ratio(tune),
    kind: "membrane",
  });
}

/** audio.js's noise, high-passed: a closed-hihat-style tick by default; a longer `decay`, such as 0.5 seconds, rings like an open hihat. */
export function triggerHihat(
  ctx: BaseAudioContext,
  destination: AudioNode,
  time: number,
  { decay = HIHAT_DECAY, tune }: DrumOptions = {}
): void {
  hit(
    ctx,
    destination,
    time,
    { amp: 1, duration: decay, kind: "noise", seed: 17 },
    {
      level: 0.6,
      through: filterOf(ctx, "highpass", HIHAT_HIGHPASS_FREQ * ratio(tune)),
    }
  );
}
