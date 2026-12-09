# audio/ui web-audio

**Version 1.2.1**  
audio/ui  
October 2026

> **Note:**  
> This document is for agents and LLMs building audio interfaces with audio/ui. It is generated from `rules/` by `bun run skill:build` in `apps/www`: edit the rules, not this file.

---

## Abstract

How to get sound out of audio/ui controls and show it live, for AI agents and LLMs: the audio context, click-free parameter ramps, gain, scheduling, and meters, spectra, waveforms and playheads that never re-render React per frame. Each rule shows the incorrect code an agent tends to write and the correct code with the real audio/ui API.

---

## Table of Contents

1. [Web Audio](#1-web-audio): **CRITICAL**
   - 1.1 [Create the AudioContext lazily, resume it in a gesture](#11-create-the-audiocontext-lazily-resume-it-in-a-gesture)
   - 1.2 [Ramp parameters, never assign them](#12-ramp-parameters-never-assign-them)
   - 1.3 [Schedule on the audio clock](#13-schedule-on-the-audio-clock)
   - 1.4 [Chords from an instrument that plays one voice](#14-chords-from-an-instrument-that-plays-one-voice)
   - 1.5 [dB on the control, linear gain on the node](#15-db-on-the-control-linear-gain-on-the-node)
   - 1.6 [Leave headroom below full scale](#16-leave-headroom-below-full-scale)
   - 1.7 [Play the notes the way the roll shows them](#17-play-the-notes-the-way-the-roll-shows-them)
   - 1.8 [Clean up what you create](#18-clean-up-what-you-create)
2. [Live Data](#2-live-data): **CRITICAL**
   - 2.1 [Signals go through a source, not state](#21-signals-go-through-a-source-not-state)
   - 2.2 [Detect pitch with a period search, not the loudest FFT bin](#22-detect-pitch-with-a-period-search-not-the-loudest-fft-bin)
   - 2.3 [Meter a microphone as it delivers the signal](#23-meter-a-microphone-as-it-delivers-the-signal)
   - 2.4 [Meter levels from an AnalyserNode](#24-meter-levels-from-an-analysernode)
   - 2.5 [One MIDI input for the page, connected from a click](#25-one-midi-input-for-the-page-connected-from-a-click)
   - 2.6 [Playheads and playback position](#26-playheads-and-playback-position)
   - 2.7 [Waveform samples: decode once](#27-waveform-samples-decode-once)
   - 2.8 [Showing a live value as text](#28-showing-a-live-value-as-text)
   - 2.9 [Spectrum on a Plot](#29-spectrum-on-a-plot)

---

## 1. Web Audio

**Impact: CRITICAL**

Getting sound out at all, without clicks, at the right level and in time: the audio context, parameter ramps, gain, scheduling and cleanup.

### 1.1 Create the AudioContext lazily, resume it in a gesture

**Impact: CRITICAL (sound starts at all, and SSR doesn't crash)**

A context created at module load runs on the server in Next.js and starts `suspended` in every browser. `resume()` only works inside a user gesture.

**Incorrect:**

```tsx
const ctx = new AudioContext(); // module scope: crashes on the server

useEffect(() => {
  ctx.resume(); // not a gesture: stays suspended
}, []);
```

**Correct (the page's one context, from the registry lib):**

```bash
npx shadcn@latest add @audio-ui/web-audio
```

```tsx
"use client";

import { webAudio } from "@/lib/web-audio";

<Button
  onClick={() => {
    webAudio.resume(); // made on first use, resumed unless it runs; null on the server
    start();
  }}
>
  Play
</Button>
```

A note that starts on a press (a pad, a key) must not wait for the resume: on the first press the promise can stay pending until the pointer is released, and the voice arrives after the key is up. `webAudio.resume()` does not wait; schedule the voice at `ctx.currentTime` now, and add a one-time `pointerup` listener that resumes as well.

Use one context per page; every connected node must come from it. An engine or a lib takes it as a parameter, so it also runs on an `OfflineAudioContext`; a hook given a node uses that node's context.

On touch, `pointerdown` does not count as a user activation: a pad that starts the context on strike can stay silent for its first tap. Resume the context on `pointerup` or `click` as well (`touchend` on older iOS), and keep playing from `pointerdown` once it runs.

Track "playing" yourself: a context created inside the click can already be `running`, so a play/pause toggle that reads `ctx.state` right after `new AudioContext()` suspends it on the first click.

### 1.2 Ramp parameters, never assign them

**Impact: CRITICAL (removes clicks and zipper noise while dragging)**

Setting `.value` jumps the parameter instantly. At audio rate that jump is a click, and a drag is a burst of clicks ("zipper noise").

**Incorrect:**

```ts
onValueChange={(v) => { gain.gain.value = v; }}
```

**Correct:**

```ts
onValueChange={(v) => {
  gain.gain.setTargetAtTime(v, ctx.currentTime, 0.01); // ~10 ms glide
}}
```

### 1.3 Schedule on the audio clock

**Impact: CRITICAL (sample-accurate timing that survives background tabs)**

`setInterval` and `setTimeout` drift, and browsers throttle them in background tabs. A sequencer that plays a note when its own timer fires swings and stalls.

**Incorrect:**

```ts
setInterval(() => {
  step = (step + 1) % 16;
  if (pattern[row][step]) playKick(); // starts "now", whenever now happens to be
}, (60 / bpm / 4) * 1000);
```

**Correct:**

```ts
// npx shadcn@latest add @audio-ui/models-player @audio-ui/models-transport @audio-ui/models-sequence
import { createStepPlayer } from "@/lib/models/player/steps";

const stop = createStepPlayer({
  clock: () => ctx,
  hush: () => releaseAll(), // a stop or a seek: silence what was told ahead
  play: (step, time) => playKick(time), // osc.start(time), envelope at time
  sequence: pattern, // a sequence of steps: a lane per row
  transport, // play, stop, seek, the loop and the tempo
}).dispose;
```

The player looks ahead and hands you the exact `AudioContext` time of each step. Start every node at that `time`. `stepSourceOf(transport, 0.25)` gives the step playing for the UI, through a source; `@audio-ui/musical-time` converts tempo to seconds. `transport.play()` does not resume a suspended context: call `ctx.resume()` in the same click first (rule `audio-resume-in-gesture`).

Without the registry, the same clock is a timer that only looks ahead: every 25 ms it schedules the steps that fall in the next 120 ms at their exact audio time. The timer decides when to look, the audio clock decides when a note sounds:

```ts
let next = ctx.currentTime;
let step = 0;
const timer = setInterval(() => {
  while (next < ctx.currentTime + 0.12) {
    for (const row of pattern) {
      if (row[step]) playAt(next); // osc.start(next)
    }
    next += 60 / bpm / 4;
    step = (step + 1) % 16;
  }
}, 25);
```

Read `bpm` from a ref so a tempo change applies on the next step, publish `step` through a source (`-1` on stop), and `clearInterval(timer)` on cleanup.

Drum voices need no library: a kick is a sine whose pitch falls from 150 to 40 Hz while its gain decays, started at `time`:

```ts
function kick(ctx: AudioContext, out: AudioNode, time: number, decay = 0.4) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(40, time + 0.12);
  gain.gain.setValueAtTime(1, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);
  osc.connect(gain).connect(out);
  osc.start(time);
  osc.stop(time + decay);
}
```

A snare is band-passed noise plus a short triangle click, a hat is high-passed noise with a very short decay. The registry's `drum-synthesis` lib is this same code with `triggerKick`, `triggerSnare` and `triggerHihat`, and it has no imports: copy `https://www.audio-ui.dev/r/base-nova/drum-synthesis.json` by hand if you do not use shadcn.

### 1.4 Chords from an instrument that plays one voice

**Impact: HIGH (every held note sounds, and a note past the last voice cuts the oldest one cleanly)**

The engine of an instrument device plays one note at a time: a second `noteOn` moves the held note to the new pitch. One engine played by a keyboard turns every chord into its last note. Making an engine per note on demand leaks nodes and starts each one late, and a pool written by hand tends to cut the newest note instead of the oldest, or never lets the cut note go, so it sticks when its key comes up.

**Incorrect (one engine for every note, or a voice made per key):**

```tsx
const engine = createPolySynthEngine(ctx, state);
engine.output.connect(output);

const midi = useMidiInput({
  onNoteOff: () => engine.noteOff(), // one key up silences the whole chord
  onNoteOn: (pitch, velocity) =>
    engine.noteOn({ frequency: midiToHz(pitch), velocity }), // the chord glides to its last note
});
```

**Correct (`use-polyphony`: one engine per voice, a note per voice by its id):**

```bash
npx shadcn@latest add @audio-ui/use-polyphony @audio-ui/poly-synth
```

```tsx
import { midiToHz } from "@/lib/engine/pitch";
import { createPolySynthEngine } from "@/components/audio-ui/devices/poly-synth/engine";
import { useMasterBus } from "@/hooks/use-master-bus";
import { useMidiInput } from "@/hooks/use-midi-input";
import { usePolyphony } from "@/hooks/use-polyphony";

const output = useMasterBus(1);
const { noteOff, noteOn } = usePolyphony({
  create: createPolySynthEngine,
  destination: output,
  state, // every voice follows it
  voices: 8, // a ninth note takes the voice held longest
});

const midi = useMidiInput({
  onNoteOff: (pitch) => noteOff(`midi-${pitch}`),
  onNoteOn: (pitch, velocity) =>
    noteOn({ frequency: midiToHz(pitch), velocity }, `midi-${pitch}`),
});
```

A note is named by an id its note off gives again, so a key up releases its own note and nothing else. The voices are made once the destination is there and disposed on unmount. To schedule notes ahead on the audio clock, `createPolyphony(engines)` from `@/lib/polyphony` takes engines you made and connected: `noteOn(note, id, at)`, `noteOff(id, at)`, and `release(at)` on a stop.

### 1.5 dB on the control, linear gain on the node

**Impact: HIGH (correct and safe output levels)**

People think in dB; `GainNode.gain` is a linear multiplier.

**Incorrect:**

```ts
gain.gain.setTargetAtTime(db, ctx.currentTime, 0.01); // -6 becomes a gain of -6: inverted and loud
```

**Correct:**

```ts
const SILENCE_DB = -60;
const toGain = (db: number) => (db <= SILENCE_DB ? 0 : 10 ** (db / 20));

gain.gain.setTargetAtTime(toGain(db), ctx.currentTime, 0.01);
```

### 1.6 Leave headroom below full scale

**Impact: HIGH (no clipping, no sudden loud output)**

Everything adds up: each voice, every resonant filter and the master volume. A full-scale oscillator already peaks at 1.0, and a lowpass at Q = 12 dB boosts the harmonics at its cutoff by 12 dB, about ×4. Past 1.0 the output clips: harsh distortion, and on a loud system a sudden jump in volume. The registry Fader defaults to -60 to +6 dB, so a master volume left at its defaults can push the output above unity.

**Incorrect (no headroom, resonance unbounded, a fader that goes past 0 dB):**

```tsx
voice.gain.value = 1; // a sawtooth peaks at about 1 before the filter
<Knob aria-label="Resonance" max={40} min={0} /> // up to ×100 at the cutoff
<Fader aria-label="Volume" /> // -60 to +6 dB: +6 dB is above unity
```

**Correct (the loudest case stays under 1.0):**

```tsx
const VOICE_GAIN = 0.2; // room for a resonant peak and for more than one voice

voice.gain.setTargetAtTime(VOICE_GAIN, ctx.currentTime, 0.01);
<Knob aria-label="Resonance (dB)" max={12} min={0} /> // at most ×4 at the cutoff
<Fader aria-label="Volume (dB)" max={0} min={-60} />  // never above unity
```

Work the worst case out: voices × voice gain × resonance boost × master gain should stay below 1. A `DynamicsCompressorNode` before `ctx.destination` is a safety net for what you didn't foresee, not a replacement for sizing the gains.

### 1.7 Play the notes the way the roll shows them

**Impact: HIGH (muted notes stay silent, chance and deviation are heard)**

The piano roll draws a note's `muted`, `chance` and `deviation`, but it plays nothing: the sequencer you write does. One that reads only `pitch`, `start`, `length` and `velocity` plays a deactivated note, plays a 25% note every time and never varies a velocity the user gave room to stray. A note can also start between steps, after a humanize or a stretch, so it starts at its own time inside the step.

**Incorrect (only the basic fields, only notes on a step):**

```tsx
onStep: (step, time) => {
  for (const note of notes) {
    if (note.start === step) {
      playNote(note.pitch, note.velocity ?? 1, time, note.length * secondsPerStep);
    }
  }
},
```

**Correct (every field the roll edits):**

```tsx
onStep: (step, time) => {
  for (const note of notes) {
    if (note.start < step || note.start >= step + 1) continue; // its step, even off the grid
    if (note.muted) continue; // deactivated: on the roll, silent
    if (Math.random() >= (note.chance ?? 1)) continue; // rolled each time round
    const velocity = Math.min(
      1,
      Math.max(0, (note.velocity ?? 1) + Math.random() * (note.deviation ?? 0))
    );
    const at = time + (note.start - step) * secondsPerStep;
    playNote(note.pitch, velocity, at, note.length * secondsPerStep);
  }
},
```

`deviation` is signed: positive strays up from the velocity, negative down. Leave muted notes out of a MIDI export too. `block-piano-roll` plays notes this way.

### 1.8 Clean up what you create

**Impact: MEDIUM (no orphan oscillators or loops after unmount)**

Nodes and loops outlive an unmounted component: oscillators keep running, analysers keep sampling.

**Incorrect:**

```tsx
useEffect(() => {
  const osc = ctx.createOscillator();
  osc.connect(ctx.destination);
  osc.start();
}, [ctx]);
```

**Correct:**

```tsx
useEffect(() => {
  const osc = ctx.createOscillator();
  osc.connect(ctx.destination);
  osc.start();
  return () => {
    osc.stop();
    osc.disconnect();
  };
}, [ctx]);
```

Don't `close()` a context other components share.

---

## 2. Live Data

**Impact: CRITICAL**

Meters, spectra, waveforms and playheads follow signals that change every frame, so they read from sources instead of React state.

### 2.1 Signals go through a source, not state

**Impact: CRITICAL (no React render per frame)**

A level, a playhead or a spectrum changes 60 times a second. Through `setState`, that is 60 React renders a second of everything under the state owner. Meter, Plot traces and dots, Waveform and Timeline take a **`source`** instead and write each frame straight to the DOM.

A source is any `{ getSnapshot, subscribe }` object. `createSource` from `@/components/audio-ui/primitive` (the `primitive` item) makes one you push to with `set`.

**Incorrect:**

```tsx
const [levels, setLevels] = useState([-100, -100]);

useEffect(() => {
  const tick = () => {
    setLevels(readLevels()); // re-renders the whole mixer every frame
    frame = requestAnimationFrame(tick);
  };
  let frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}, []);

<Meter aria-label="Master" value={levels} />
```

**Correct:**

```tsx
import { createSource } from "@/components/audio-ui/primitive";
import type { MeterFrame } from "@/components/audio-ui/meter/levels";
import { Meter } from "@/components/audio-ui/meter";

const [levels] = useState(() =>
  createSource<MeterFrame>({ levels: [] })
);

useEffect(() => {
  const tick = () => {
    levels.set({ levels: readLevels() });
    frame = requestAnimationFrame(tick);
  };
  let frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}, [levels]);

<Meter aria-label="Master" source={levels} />
```

`value` is right for levels that change rarely (a static mock, a settings preview).

### 2.2 Detect pitch with a period search, not the loudest FFT bin

**Impact: HIGH (a tuner that names the right note and its cents, down to the low strings)**

The loudest bin of an FFT is the loudest harmonic, not the pitch: a plucked string often has a stronger second harmonic, so the tuner reads an octave high. And bins are linear, 11 Hz apart at 2048 samples: at 82 Hz (low E) one bin is 13% of the pitch, far from the single cents a tuner needs. Pitch is the repeating period of the waveform, found in the time domain.

**Incorrect (the loudest frequency bin):**

```ts
const bins = new Float32Array(analyser.frequencyBinCount);
analyser.getFloatFrequencyData(bins);
const loudest = bins.indexOf(Math.max(...bins));
const hz = (loudest * ctx.sampleRate) / analyser.fftSize; // a harmonic, 11 Hz coarse
```

**Correct (the registry's YIN period search on the time-domain samples):**

```bash
npx shadcn@latest add @audio-ui/tuner
```

```tsx
import { Tuner } from "@/components/audio-ui/tuner";

<Tuner />; // its own start button, the display and the pitch of A4
```

For a tuner of another shape, the pieces it installs:

```tsx
import { TunerDisplay } from "@/components/audio-ui/tuner";
import { useMicrophone } from "@/hooks/use-microphone";
import { usePitch } from "@/hooks/use-pitch";

const microphone = useMicrophone(); // raw signal, never played back
const pitch = usePitch(microphone.analyser); // a source: no render per reading

<button onClick={microphone.start}>Listen</button>; // from a click
<TunerDisplay source={pitch} />;
```

For a frequency from samples you already have, `detectPitch` from `@/lib/engine/analysis` and `cents(frequency)` from `@/lib/engine/pitch` are pure functions, with no React and no Web Audio: they work in any framework. The analyser's `fftSize` must hold two periods of the lowest pitch: 4096 at 48 kHz reaches about 40 Hz.

Without the registry, `detectPitch(samples, sampleRate, { minHz, maxHz, minLevel, threshold })` returns `{ frequency, confidence }`, or `null` when the signal is quieter than `minLevel` (an RMS level) or has no clear pitch (noise, a chord); it is YIN, from `@audio/pitch-yin`. `cents(frequency)` returns `{ midi, name, hz, cents }` (`name` carries the octave, `"A#4"`, and positive `cents` means sharp), so guard a frequency that is not positive and finite. Feed an `AnalyserNode` that is never connected to the speakers, read it in a `requestAnimationFrame` loop, and publish the reading through a source:

```ts
import { detectPitch } from "@/lib/engine/analysis";
import { cents } from "@/lib/engine/pitch";
import { createSource } from "@/components/audio-ui/primitive";

const reading = createSource<{ name: string; cents: number } | null>(null);
const samples = new Float32Array(analyser.fftSize);

function tick() {
  analyser.getFloatTimeDomainData(samples);
  const pitch = detectPitch(samples, ctx.sampleRate, { maxHz: 2000, minHz: 40, minLevel: 0.01, threshold: 0.1 });
  const note = pitch && pitch.confidence > 0.8 ? cents(pitch.frequency) : null;
  reading.set(note);
  frame = requestAnimationFrame(tick);
}
```

A tuner is a display, not a control: it needs none of the knob, fader or meter kit, only the tokens of a skin. Test it without a microphone by feeding an `OscillatorNode` into the same analyser.

### 2.3 Meter a microphone as it delivers the signal

**Impact: HIGH (a meter that reads true on both bars, with no feedback)**

A meter exists to show the signal as it is. By default the browser processes a microphone for calls: echo cancellation, noise suppression and automatic gain flatten the very levels the meter is there to show. Most laptop microphones are mono, so a splitter's second output stays silent and the right bar never moves. And an analyser connected to `ctx.destination` plays the microphone out of the speakers, which feeds back into itself.

**Incorrect (processed audio, a dead right bar, a feedback loop):**

```ts
const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
const input = ctx.createMediaStreamSource(stream);
const splitter = ctx.createChannelSplitter(2);
input.connect(splitter); // a mono microphone: output 1 is silent
const right = ctx.createAnalyser();
splitter.connect(right, 1);
right.connect(ctx.destination); // the microphone plays out of the speakers
```

**Correct (the raw signal, up-mixed to two channels, analysers left unconnected):**

```ts
// from a click: the person decides when the browser asks for the microphone
const stream = await navigator.mediaDevices.getUserMedia({
  audio: {
    autoGainControl: false,
    channelCount: { ideal: 2 },
    echoCancellation: false,
    noiseSuppression: false,
  },
});
const input = ctx.createMediaStreamSource(stream);

// Two channels whatever the microphone delivers: a mono one feeds both bars.
const stereo = ctx.createGain();
stereo.channelCount = 2;
stereo.channelCountMode = "explicit";
stereo.channelInterpretation = "speakers";
const splitter = ctx.createChannelSplitter(2);
input.connect(stereo);
stereo.connect(splitter);

// One AnalyserNode per output, never connected to ctx.destination.
const analysers = [0, 1].map((output) => {
  const analyser = ctx.createAnalyser();
  splitter.connect(analyser, output);
  return analyser;
});

// Release the microphone when the meter stops or unmounts.
const release = () => {
  for (const track of stream.getTracks()) {
    track.stop();
  }
};
```

Feed `analysers` to the `useAudioLevels` hook of the rule `live-meter-levels`, or the registry's `useMicrophone` hook does all of this and gives the analyser. The up-mix copies a mono signal to both channels (left and right both read the full level), and passes a real stereo signal through unchanged.

### 2.4 Meter levels from an AnalyserNode

**Impact: HIGH (the meter shows real dB levels)**

A Meter takes dB per channel. `getByteFrequencyData` gives frequency magnitudes from 0 to 255, not a level: averaging them reads quiet bass as silence and pins at the top for no reason. Measure RMS on the time-domain samples and convert to dB.

**Incorrect (averaged frequency bytes, re-rendered every frame):**

```tsx
const data = new Uint8Array(analyser.frequencyBinCount);
analyser.getByteFrequencyData(data);
const level = data.reduce((sum, v) => sum + v, 0) / data.length; // 0..255, not dB
setLevels([level, level]);
```

**Correct (the registry hook: RMS in dB per channel, the loudest sample held as the peak, a source):**

```bash
npx shadcn@latest add @audio-ui/use-audio-levels
```

```tsx
import { Meter } from "@/components/audio-ui/meter";
import { useAudioLevels } from "@/hooks/use-audio-levels";

// One analyser per channel, memoized: a new array restarts the sampling.
const levels = useAudioLevels(analysers);

<Meter aria-label="Master" source={levels} />;
```

For stereo, split the signal with a `ChannelSplitterNode` and connect each output to its own `AnalyserNode`. The hook's source also carries each channel's peak, the loudest sample held a moment, so the bar says how loud the signal sounds and the mark how near it comes to clipping, and it publishes nothing while the signal is silent.

A mono source through a `ChannelSplitterNode` leaves the second analyser at zero. Up-mix first: give the node feeding the splitter `channelCount: 2` with `channelCountMode: "explicit"`, so both bars move.

Without the registry, the same loop is a few lines per channel:

```ts
import { peakDb, rmsDb } from "@/lib/engine/analysis";
import { createSource } from "@/components/audio-ui/primitive";

const buffer = new Float32Array(analyser.fftSize);
const source = createSource({ levels: [-60, -60], peaks: [-60, -60] });
const peaks = [-60, -60];

function read(analyser: AnalyserNode, channel: number) {
  analyser.getFloatTimeDomainData(buffer);
  // The bar is the RMS, how loud it sounds; the mark the loudest sample, how near it comes to clipping.
  const loudest = Math.max(-60, peakDb(buffer));
  peaks[channel] = Math.max(loudest, peaks[channel] - 0.4); // a slow fall holds the peak
  return Math.max(-60, rmsDb(buffer));
}
// In one requestAnimationFrame loop: source.set({ levels: [read(left, 0), read(right, 1)], peaks: [...peaks] });
```

## Loudness (LUFS) from samples, not from an analyser

A loudness readout is not RMS. It filters the signal first (K-weighting: a high shelf of +4 dB above about 1.7 kHz, then a high-pass at 38 Hz), averages the squared result over 400 ms (momentary) or 3 s (short-term), and gates the integrated value (-70 LUFS, then 10 LU under the loudness of the rest). A plain `rmsDb` is fine for a meter, and wrong to print as LUFS. An `AnalyserNode` cannot give it either: its block is about 43 ms at 48 kHz, read when the page paints, with gaps between. It takes every sample, on the audio thread:

```bash
npx shadcn@latest add @audio-ui/use-loudness
```

```tsx
import { useLoudness } from "@/hooks/use-loudness";

// The node whose sound to measure, in stereo. It is only listened to, never heard.
const { clear, source } = useLoudness(output);
// source: { momentary, shortTerm, integrated } in LUFS, every 100 ms, -Infinity until there is enough to read.
// clear() starts the integrated loudness over.
```

Outside React, `createLoudnessMeter(ctx, onLoudness)` from the `loudness` lib does the same: connect what to measure to its `input`. Its filter is designed for the context's own rate, through `@audio/weighting-k`: the coefficients printed in BS.1770 are for 48 kHz only.

### 2.5 One MIDI input for the page, connected from a click

**Impact: HIGH (a MIDI keyboard that plays every instrument, with no stuck notes)**

`navigator.requestMIDIAccess()` may prompt for permission, so asking on mount either shows a prompt nobody asked for or is refused. Each component that opens its own access replaces the others' `onmidimessage` handler, so only the last one hears the keyboard. And raw messages hide traps: many keyboards send a note-on with velocity 0 to release a key, so a parser that only reads note-off leaves notes stuck.

**Incorrect (access on mount, one handler per component, raw bytes):**

```tsx
useEffect(() => {
  navigator.requestMIDIAccess().then((access) => {
    for (const input of access.inputs.values()) {
      input.onmidimessage = ({ data }) => {
        if (data?.[0] === 0x90) voices.triggerNote(data[1], envelope); // velocity 0 never releases
        if (data?.[0] === 0x80) voices.releaseNote(data[1], envelope);
      };
    }
  });
}, []);
```

**Correct (the registry hook, and a connect button anywhere on the page):**

```bash
npx shadcn@latest add @audio-ui/use-midi-input @audio-ui/midi-connect-control
```

```tsx
import { MidiConnectControl } from "@/components/audio-ui/midi-connect-control";
import { Piano } from "@/components/audio-ui/piano";
import { useMidiInput } from "@/hooks/use-midi-input";

const midi = useMidiInput({
  onNoteOff: (note) => voices.releaseNote(note, envelope),
  // velocity from 0 to 1; notes arrive outside a click, so resume a suspended context
  onNoteOn: (note, velocity) => {
    if (ctx.state === "suspended") ctx.resume();
    voices.triggerNote(note, envelope, velocity);
  },
});

<MidiConnectControl /> {/* asks for access on click; renders nothing without Web MIDI */}
<Piano activeNotes={midi.activeNotes} aria-label="Piano" />
```

Every component that calls `useMidiInput` hears the same devices, and one `MidiConnectControl` (or `midi.requestAccess` from a click) connects them all. Held keys are released when the device goes away. Without React, `createMidiInput()` from `@/lib/engine/midi` is the same input as a source, and `parseMidiMessage` reads a raw message (channel, velocity from 0 to 1, pitch bend from -1 to 1).

### 2.6 Playheads and playback position

**Impact: HIGH (a smooth playhead instead of 4 jumps a second)**

A seekable Waveform and every Timeline playhead follow a `source` of the position, in the same unit as their `duration`.

**Incorrect:**

```tsx
const [time, setTime] = useState(0);
<audio onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} /> // ~4 updates/s: the playhead stutters
```

**Correct:**

```tsx
const [position] = useState(() => createSource(0));

useEffect(() => {
  let frame = 0;
  const tick = () => {
    position.set(audio.currentTime); // or clock.getPosition() for a sequencer
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}, [audio, position]);
```

Commit seeks (the user dropping the playhead) through the waveform's `onValueCommit` or the timeline's `onPositionCommitted`, then set `audio.currentTime`.

### 2.7 Waveform samples: decode once

**Impact: HIGH (no audio decoding on render)**

Decoding an audio file is expensive. Do it once per file and pass the channels as a plain prop: the waveform reads its samples once, and a zoom or a scroll only moves what its painter shows.

**Incorrect:**

```tsx
function Track({ file }: { file: ArrayBuffer }) {
  const channels = decode(file); // on every render
  return <Waveform.Root channels={channels} paint={paint} />;
}
```

**Correct:**

```ts
// npx shadcn@latest add @audio-ui/engine-files, then: import { decodeAudioChannels } from "@/lib/engine/files"
const channels = await decodeAudioChannels(ctx, await file.arrayBuffer()); // once, at load
```

Keep the same array until the sound changes: a new array is new samples, sent to the GPU again.

The primitive takes the result as `channels` on `Waveform.Root`, and its `paint` draws it on `Waveform.Wave`: `createWaveformPaint()` from `@/lib/webgl/editor`, with the engine's `createSpectralStretches` and `weighedLeaves` to colour and weigh it. The wave takes the part's CSS `color`. Markup and CSS: the design skill's `directions.md`.

### 2.8 Showing a live value as text

**Impact: MEDIUM (only the readout re-renders, not the mixer around it)**

A number readout of a live level has to re-render to change. Subscribe to the source in the smallest component that shows it, never in a parent that also renders the controls.

**Incorrect (the whole channel strip re-renders every frame):**

```tsx
function ChannelStrip({ levels }: { levels: Levels }) {
  const frame = useSyncExternalStore(levels.subscribe, levels.getSnapshot);
  return (
    <div>
      <Fader aria-label="Volume" />
      <Knob anchor={0} aria-label="Pan" largeStep={0.1} max={1} min={-1} step={0.01} />
      <Meter aria-label="Level" source={levels} />
      <span>{Math.round(frame.peaks?.[0] ?? -100)} dB</span>
    </div>
  );
}
```

**Correct (a leaf owns the subscription):**

```tsx
import type { Source } from "@/components/audio-ui/primitive";
import type { MeterFrame } from "@/components/audio-ui/meter/levels";
import { useSyncExternalStore } from "react";
import { Fader } from "@/components/audio-ui/fader";
import { Knob } from "@/components/audio-ui/knob";
import { Meter } from "@/components/audio-ui/meter";

type Levels = Source<MeterFrame>;

function PeakReadout({ levels }: { levels: Levels }) {
  const frame = useSyncExternalStore(levels.subscribe, levels.getSnapshot);
  return <span className="tabular-nums">{Math.round(frame.peaks?.[0] ?? -100)} dB</span>;
}

function ChannelStrip({ levels }: { levels: Levels }) {
  return (
    <div>
      <Fader aria-label="Volume" />
      <Knob anchor={0} aria-label="Pan" largeStep={0.1} max={1} min={-1} step={0.01} />
      <Meter aria-label="Level" source={levels} />
      <PeakReadout levels={levels} />
    </div>
  );
}
```

### 2.9 Spectrum on a Plot

**Impact: MEDIUM (a readable spectrum on a log axis, without a render per frame)**

FFT bins are spaced linearly: drawn as they come, everything below 1 kHz is squeezed into the first few pixels. The spectrum behind an equalizer has to be resampled onto the plot's logarithmic frequency axis, and it changes every frame.

**Incorrect (linear bins through state):**

```tsx
const [bins, setBins] = useState<number[]>([]);

useEffect(() => {
  const data = new Float32Array(analyser.frequencyBinCount);
  const tick = () => {
    analyser.getFloatFrequencyData(data);
    setBins(Array.from(data)); // linear axis, React render per frame
    frame = requestAnimationFrame(tick);
  };
  let frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}, [analyser]);
```

**Correct (the registry hook: log axis, a source):**

```bash
npx shadcn@latest add @audio-ui/use-spectrum
```

```tsx
import { PlotTraceArea } from "@/components/audio-ui/plot";
import { useSpectrum } from "@/hooks/use-spectrum";

const spectrum = useSpectrum(analyser); // Source<Float32Array>, dB per point on a log axis

<PlotTraceArea fillTo={-100} max={-10} min={-100} source={spectrum} />
```

Without the registry, the same loop uses `logSpectrum` and `holdPeaks` from `@/lib/engine/analysis`, and a `Plot.Trace` on the source. Set the analyser's `minDecibels` and `maxDecibels` first, or `getFloatFrequencyData` reads a different range than the plot shows:

```ts
import { createSource } from "@/components/audio-ui/primitive";
import { holdPeaks, logSpectrum } from "@/lib/engine/analysis";

analyser.fftSize = 4096;
analyser.minDecibels = -96;
analyser.maxDecibels = 0;
const bins = new Float32Array(analyser.frequencyBinCount);
const points = new Float32Array(256); // dB per point, log axis 20 Hz to 20 kHz
const peaks = new Float32Array(256).fill(-96);
const holding = new Float32Array(256);
const live = createSource<ArrayLike<number>>(points);
const held = createSource<ArrayLike<number>>(peaks);

let last = performance.now();
function tick(now: number) {
  analyser.getFloatFrequencyData(bins);
  logSpectrum(bins, ctx.sampleRate, points);
  holdPeaks(points, peaks, holding, (now - last) / 1000);
  last = now;
  live.set(points); // the same arrays, published again
  held.set(peaks);
  frame = requestAnimationFrame(tick);
}
let frame = requestAnimationFrame(tick);
```

On the plot: `<Plot.Root minX={20} maxX={20000} minY={-96} maxY={0} scaleX="log">` with `<Plot.Trace fillTo={-96} source={live} />` and `<Plot.Trace source={held} />` inside `Plot.Graph`. `Plot.Root` is a positioned `div` that needs a height. Markup and CSS: the design skill's `directions.md`.

---

## References

1. https://www.audio-ui.dev/docs
2. https://www.audio-ui.dev/llms.txt
3. https://developer.mozilla.org/docs/Web/API/Web_Audio_API
4. https://web.dev/articles/audio-scheduling
