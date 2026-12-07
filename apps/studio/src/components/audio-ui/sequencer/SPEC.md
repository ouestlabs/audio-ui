# The drum machine: a kit, its pattern and its pads, played and recorded

The spec is a drum machine as a person plays it and a plugin shows it: a kit of pads that sound at once, struck with
a pointer, the computer's keys, a MIDI device and an agent; a pattern of steps, a row per pad, played in time from the
transport; the chosen pad's sound on a panel under the pads; the pads struck during playback written to the pattern.
The models are the `Trigger` (`models/trigger`, its pads), the `Sequence` of kind `"steps"` (`models/sequence`), the
`Transport` (`models/transport`), a `Parameter` per control of the chosen pad (`models/parameter`) and a `Signal`
over the output (`models/signal`); the sound is the registry's synthesized kit (`lib/drum-kit`: a Drum Synth per pad,
`devices/drum-synth`, the snare and the clap in a small room, the hats in a choke group). The views are the Pad, the
Sequencer, the transport's bar, the Knob and the Meter, bound to the models in React, in Vue and on the web.

It follows the timeline's rules ([the timeline's SPEC](../timeline/SPEC.md)): every gesture has its keys and its agent
action, every state a person sees an agent reads, each piece is tested without a browser (the cores and the models)
and in the three views (`drum-machine.test.tsx`, over React, Vue and web), and looked at in React, Vue and web on
`/lab/drum-machine`, which takes the whole bench.

The drum machine takes the place of the benches made to prove one model each: Trigger (its pads; its keys went to
the instrument) and Sequence. Each leaves once what its tests check is tested here: both left on 2026-12-07, with
Signal (the instrument's meter), the drum machine taking their place in the web's parity test.

## Built on ui-sdk

| The drum machine does | ui-sdk's behavior |
|---|---|
| A control's drag, keys, value written and typed | the parameter's ([its SPEC](../knob/SPEC.md)) |
| The velocity, the tempo and the swing, typed or stepped | `NumberInput`, in the ParameterField |
| The pattern's length, 16 or 32 steps | `SegmentedControl` |
| Play, stop and record | `Toggle`, `Button` |
| The keys said | `aria-keyshortcuts`, the letter as `ariaKeyshortcuts` writes one |
| Undo and redo | `createUndoStack`, in the app (`models/history`) |
| Said to a screen reader | `announce` |

What ui-sdk does not have, and the drum machine writes: the pads (a strike per pointer, the touch, a choke group),
the grid of steps and its velocities, the playhead on the audio clock, the computer's keys as pads and a MIDI
device's notes.

## Phases

### 1. Played
- The kit's nine pads, three to a row, each a Drum Synth of `DRUM_KIT_PADS` heard from the first strike (the page's
  audio starts on it): a press sounds a pad, which rings for its decay however long it is held; harder toward the
  pad's top edge. Each pad sits where the kit puts it (`pan`), the snare and the clap in the room, and the hats cut
  each other short.
- The computer's keys strike the pads, three rows of three from Q, by their place on the keyboard (`event.code`), so
  every layout strikes the same pads, each pad showing its letter, at the velocity set in the bar. A MIDI device
  strikes them by their General MIDI notes (36 the kick, 38 the snare, 42 the closed hat).
- The agent strikes a pad by its name or its note (`playNote`, `press`, `release`), reads what is held, and a pad it
  holds lights up.
- Done (2026-12-06) in the three views. The bench's sound (`drum-machine.sound.ts`) reads the registry's kit as a
  rack (`drumKit`): per pad its Drum Synth, a gain its choke group closes in 10 ms, its pan, and for the snare and the
  clap the room (the registry's reverb engine, installed), into a master bus. The choke is the kit's, both ways: the
  open hat cuts the closed one too, whoever strikes it, the pads staying lit while held.
- A pad's note is the trigger's (`PadTriggerSpec` pads take a `note`): the agent and a MIDI device strike `38` as the
  snare, a refusal names the pads and how to name them, and the agent reads each pad with its note. `bindMidiKeys`
  takes no Hold for pads, and `bindPadKeys` (`models/trigger/computer-keys`, beside `bindComputerKeys`, sharing its
  listener) strikes the pads from the keys `padKeysOf` lays out, with no move on C or V, which strikes the crash.
- The page's limiter starts fully reduced (a compressor lets go at its release): a kick struck as the context was
  made came out 12 dB under its level. The bus releases at once for its first 30 ms and says when it has settled
  (`settledAt`), and the first strike waits for it, 36 ms after the gesture (the limiter's lookahead with it); the
  instrument's first note does too.
- Not yet: the pads' light does not follow the choke (a held open hat stays lit when the closed hat cuts it); the
  limiter's fix is the studio's copy of `lib/master-bus`, for the registry when the benches are done.

### 2. The pattern
- A row of steps per pad, sixteen steps, beside the pads; a step on or off by a pointer, the keys and the agent, its
  velocity (an accent) set per step. Each change one step of undo.
- Done (2026-12-06) in the three views. The pattern is a sequence of steps, a lane per pad, starting from a beat (the
  kick on one and three, the snare on two and four, the closed hat on every eighth, its offbeats softer), tracked by
  the bench's history; each step is fainter the softer it plays (`shadeByVelocity`).
- A stroke is one step of undo: `stepChange` (`models/sequence`) holds a press, the cells it paints and a velocity
  drag in one gesture (`dragStep`), which the grid's commit ends (`sequence.end`, now given as `onValueCommit` and
  `onVelocityCommitted` by `useSequence` and its Vue twin, and on `velocitycommit` by `bindSequence`); a key, a
  paste or a reset is one at once. Before, every cell painted was a step of undo of its own.
- The velocities sit under one row (`velocityRow` on the Sequencer, `velocity-row` on `audio-ui-sequencer`): the pad
  chosen, a choice the agent sets (Chosen pad) and that a pad struck on the pads by a person chooses (a press, or
  Enter or Space on it); the computer's keys, a MIDI device and the agent play the pads and choose none. Choosing is
  no step of undo, and the chosen pad is edged.
- The web Sequencer caught up with the others: `bindSequence` never bound a velocity change (it does now, refused
  as a cell is), its bars stacked in a column (they sit in a row of their own under the cells), and it reads
  `beat-every`, `shade-by-velocity` and `velocity-row`, drawn again when they change.
- Not yet: the chosen pad is told by its edge alone (no `aria-current`), and a row's name chooses nothing; the web
  cells keep their names when `row-labels` changes; `stepGridOf` reads the spec's length, for phase 5's 32 steps.

### 3. Played in time
- The transport plays the pattern in a loop on the audio clock, the playhead over the steps, the tempo in the bar; a
  step sounds its pad at its velocity.
- Done (2026-12-07) in the three views. The bench's transport (over a meter as long as the pattern) loops its bar, in
  the bar after the velocity (moved over the grid in phase 6): back to the start, play, the position and the tempo, the loop in its ⋯ while the row has
  no room. The kit's name left the bar so the tempo shows; the kits come back as a menu in phase 7. Space plays and
  stops, L switches the loop; the agent plays, stops, seeks and sets the tempo (Transport).
- `createStepPlayer` (`models/player/steps`) tells each step to `play(step, at)` 0.12 s ahead on the audio clock, a
  tick every 25 ms, at the time the speakers sound it (the output's latency taken off), as the arrangement's player
  does; a change of the tempo or the loop goes on from what is told, so no step is told twice, and a stop or a seek
  calls `hush`. `playPattern` (`drum-machine.sound`) strikes each step's pad at its velocity (`strike(pad, velocity,
  at)`); `hush` takes back every pad's hits not heard yet (its gain's ramps cancelled, closed at the next hit told), a
  drum ringing now ringing on.
- The playhead: `stepSourceOf(transport, step)` (`models/transport`) is the step playing, -1 while stopped, given to
  the Sequencer as its `source`, which marks the step's cells `data-current`.
- The step a play begins on was skipped, found in the browser: the transport had moved past it by the time the player
  read it, and making the page's audio on the first play takes about 14 ms. The player starts from the beat read
  before the audio is made, 5 ms early, and the kit plays a hit already due at once.
- Not yet: the pads do not light as the pattern plays them; a play within a hushed hit's decay finds its tail; the
  arrangement's player reads the beat the same way and may skip its first note too.

### 4. The pad's panel
- The chosen pad's Drum Synth controls under the pads (its voice, tune, decay, tone, snap, volume) and its pan, each
  change heard on the next hit and one step of undo; the output metered.
- Done (2026-12-07) in the three views. Each pad keeps its own sound: its Drum Synth's controls (`createDeviceControls`,
  which takes an `id` and a `label` now, so nine of the same device never share an id: `kit-snare.tune`, "Snare, Drum
  Synth") and a pan (-1 to 1, `formatPan`: `L50`, `C`), every one tracked by the kit's history, a drag or an arrow one
  step of undo. The panel of the pad chosen sits under the pads, a knob a control, the voice a detent per drum, the
  pan before the volume, the pad's meter beside the volume, read after its pan (`createLevels`, "Pad level").
- `followPadSounds` keeps the kit's sound on the controls (`update` heard from the next hit, the volume at once, `pan`
  moving what rings in 20 ms), before the audio is made too; `followChoice` (`models/parameter`, what
  `followInstrument` is now built on) registers the chosen pad's panel and controls with the agent as it is chosen,
  so a call that chooses the snare and tunes it reaches the snare's, and moves the meter to it.
- The Instrument's knob, choice and volume controls moved to `lab/experiments/panel-controls` (React, Vue and web) with
  their look (`panel-look`), shared by both benches.
- Found in the browser at 1440x750 with the console open: the panel and square pads left 8 px of the meter hidden, and
  pads short enough to fit put "Closed Hat" on its key's letter. The column is 16 px wider and the pads shrink to what
  the panel leaves (rows of a third each, down to 32 px), square again once the console closes.
- Not yet: Undo of a pad not chosen changes it out of sight (the panel does not follow it); the pads still do not light
  as the pattern plays them.

### 5. Length and swing
- The pattern 16 or 32 steps; swing on the off steps.
- Done (2026-12-07) in the three views. Asked (AskUserQuestion): the thirty-two steps on one row, narrower (10 px
  a step at 1440x750 with the inspector open), and the length and the swing in a head over the grid. The length is a
  choice (Length, "16 steps" or "32 steps") on a SegmentedControl (`useChoice().segmented` in React and Vue,
  `bindChoice` on `ui-segmented-control` on the web, new); the swing a number (Swing, 0 to 100 %) in a ParameterField.
  Both are tracked by the kit's history.
- The length is the meter's: the pattern takes the meter as its places, so its length, what the agent may add and
  what the grid draws (`stepGridOf` reads `sequence.length()` now) follow it, and a sequence given `lengthChanges`
  (the meter's `subscribe`) tells its listeners when its length changes, the items as they are; React's
  `useSequence` reads the length too. Subscribing every sequence over a meter instead slowed the arrangement's clip
  view to minutes a test: its notes take the meter's places with the clip's length. The transport loops the pattern's bars. Shortening takes the second bar's steps away in the same step
  of undo (`history.join` on the length's commit), and a playhead past the new end comes back into the first bar
  (the transport, its loop shortened under it, played on past it).
- The swing is the clip's (`swungTime` of `lib/arrangement`): an off-beat sixteenth late by up to a third of a step,
  as in a triplet, the others where they are; `createStepPlayer` takes `heardAt`, where a step sounds, and the
  pattern's player gives it the swung start (`swungStart`). Measured in the browser at 60 % and 120 BPM: the off-beat
  hats at 0.150 s and 0.400 s, the rest on the grid. The beat it starts from has no off-beat sixteenth, so the swing
  is heard once some are added (the example Swing the hats).
- Not yet: the bar line between the two bars is drawn as any beat's; the head makes the grid scroll by a row with the
  console open at 1440x750; the steps of a shortened bar are not kept to come back with a lengthening, only with an
  undo.

### 6. Recorded
- Record on, the pads struck during playback (pointer, keys, MIDI, agent) written to the nearest step at their
  velocity, a pass one step of undo.
- Done (2026-12-07) in the three views. The kit's recording is `createNoteRecording` over the pattern, its input the
  pads (`padInputOf`: each pad by its General MIDI note, from a pointer, the computer's keys, a MIDI device or the
  agent; what the pattern plays strikes the sound, not the pads, so it is not recorded). It takes two new options:
  `editsOf`, the edits a pass makes (`stepsRecorded`: each hit on the step nearest it in its pad's row, at its
  velocity, a step already on given the hit's velocity, two hits on one step the last, one rounding up to the end
  coming round to the start), and `hits`, each press taken alone (`createNotePasses` keeps a hit as long as nothing,
  its let go not waited for): a pointer's press and let go in the same instant, as a MIDI pad may send them, was no
  note before. Each pass, a turn of the loop or the stop, is one edit, one step of undo.
- Record in the bar (the transport's record button, `recording` on the TransportBar), F9 (`bindTransportKeys`) and the
  agent (Pattern recording: record, stop). The hits of the pass going on are marked on their steps as they come, in
  the recording colour (`bindRecordingSteps`, `models/sequence/recording-steps`, the same in every view, as
  `bindRecordingNotes` marks a roll's).
- Asked (AskUserQuestion): the record button folded the tempo into the transport's ⋯ at 1440x750 with the inspector
  open, so the velocity moved to the pattern's head, beside the swing; the transport shows its loop, record and tempo.
- Not yet: the pass is written when the loop turns, not hit by hit; no count-in switch in the bar (the transport's
  count-in, off, is not shown); recording a pad does not choose it apart from a person's strike, which does.

### 7. Presets
- Kits and patterns to start from, the link keeping the one playing.
- Done (2026-12-07), quickly, in the three views. Four kits (Studio, the registry's, then Tight, Deep and Lo-fi, each
  pad's Drum Synth moved the same way from it, its pan the registry's) and five beats (Backbeat, Four on the floor,
  Breakbeat, Half time, Two bars, each with its length), chosen in the settings (Kit, Beat) and by the agent (two
  choices of the kit, tracked by its history). One chosen is one step of undo with what it loads (`history.join` on
  its commit: every pad's controls and pan, or the length and the steps); undo and redo load nothing. The link keeps
  both both ways: the bench opens on them with nothing to undo (`createKit(confirm, { beat, kit })`), and one the
  agent chooses, or an undo, is written there. `followPadSounds` now gives the sound each pad's controls as they
  start, so a kit from the link is heard from the first hit.
- Not yet: no menu in the bench for them (the bar has no room left at 1440x750 with the inspector open: a menu folds
  the transport's loop and record again); no mark once a pad's sound or a step moves away from what was loaded; no
  presets of the user's own.

### 8. Readable and reachable
- Tab through the bar, the pads, the grid and the panel; the grid's steps reached by the arrows; right to left the
  grid's time still runs left to right.
- Done (2026-12-07) in the three views. Tab goes through the bar, the pads (one stop), the pad's panel (a stop a
  knob), the pattern's head (the length, the swing, the velocity), the grid (one stop) and the chosen pad's
  velocities, which were a stop each, sixteen or thirty-two: the Sequencer's core makes a row of bars one stop, on
  the step the grid's stop is on, a bar focused moving it there, the arrows across moving along the row (they changed
  the velocity before, as up and down still do). The web and Vue bars were named "Step 1": now "Kick, step 1
  velocity", as in React.
- Right to left, the grid keeps its time left to right and the pads the computer's keys' places (`dir="ltr"` on
  both); the panel, the bar and the head mirror, the length's names read in their own direction (`dir="auto"`: "16
  steps" read "steps 16").
- What the agent strikes is said (`sayNotes` on the pads): "Played Kick and Closed Hat.". A note the agent played for
  a length was said held, then let go: the agent's reason overrode the trigger's "play" (`playNote`), the
  Instrument's notes too.
- Not yet: a velocity bar of a step that is off changes nothing (it has no velocity); the pads' choke and light are
  not said.

### 9. Fast
- A step sounds on time at every tempo, a strike in the time the context allows, measured in a `.bench.ts`.
- Done (2026-12-07). On time: a test plays a bar of sixteen steps round its loop at 20, 60, 120, 174, 300 and 999
  BPM, the player's tick driven every 25 ms (`tick` is returned for it): every step told once, on its sample.
- `speed.bench.ts` (`bun --no-cache src/lab/experiments/drum-machine/speed.bench.ts`, the audio a stand-in shared with
  the Instrument's, `lab/experiments/stand-in-audio`): a strike 3.9 µs; a tick of the player on a full pattern of
  thirty-two steps a row, 26 µs at 120 BPM (1.8 hits) and 57 µs at 999 BPM (15 hits), of the 25 ms between ticks; a
  pad's knob step 14 µs; a pass of sixty-four hits written 52 µs. The kit's own clock must move in such a measure:
  on one that stood still, the hits to come piled up and a tick seemed to cost 399 µs.
- Measured in the browser (a laptop, Chrome, the dev server): a strike starts its sound 0.2 to 0.4 ms after its
  pointerdown, at the clock's present, then the context's latency (5.3 ms base, 32 ms out); a full pattern at 999
  BPM plays at the display's rate, no long frame. A press on a step of a full pattern took 98 ms of script in React
  (none over 50 ms in Vue or on the web): the React Sequencer drew every step again for any change, and every step
  and row carried `data-painting`, which a press turns on and off. Each row is drawn again only when what it shows
  changes (`RowSteps`), and a paint shows on the root alone: a press now takes about 19 ms then 11 ms, no long frame,
  as in Vue (10 and 3) and on the web (15 and 5).
- Not yet: an undo of a full pattern takes a frame of about 51 ms in React and on the web; the lab's agent scans
  the page after each change (about 7 ms a press), the lab's own cost.

### Not here
- Pattern chaining, a song mode, more than one kit at once, samples of the user's own, per-step parameter locks.
