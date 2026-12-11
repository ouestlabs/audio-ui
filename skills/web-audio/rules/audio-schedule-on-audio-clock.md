---
title: Schedule on the audio clock
impact: CRITICAL
impactDescription: sample-accurate timing that survives background tabs
tags: web-audio, scheduling, sequencer, transport
---

## Schedule on the audio clock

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

A snare is band-passed noise plus a short triangle click, a hat is high-passed noise with a very short decay. The registry's `drum-synthesis` lib is this same code with `triggerKick`, `triggerSnare` and `triggerHihat`, and it has no imports: copy `https://www.audio-ui.dev/r/ui-sdk-nova/drum-synthesis.json` by hand if you do not use shadcn.
