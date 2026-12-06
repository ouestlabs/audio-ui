# The instrument: a keyboard and its synth, played and set

The spec is a software instrument as a person plays it and a plugin shows it: a keyboard that sounds at once, played
with a pointer, the computer's keys, a MIDI device and an agent; the sound's parameters on a panel, grouped as the
device describes them; the filter on a pad over its response; the envelope drawn; the output metered; presets to start
from. The models are the `Trigger` (`models/trigger`: the notes held, `playNote`, `press`, `release` and its guard), a
`Parameter` per control of the device (`models/parameter`) and a `Signal` over the output (`models/signal`); the sound
is the registry's poly synth (`devices/poly-synth`, its engine one voice, as many as there are notes held). The views
are the Piano, the Knob, the Fader, the ParameterField, the XYPad, the Plot, the Envelope and the Meter, bound to the
models in React, in Vue and on the web.

It follows the timeline's rules ([the timeline's SPEC](../timeline/SPEC.md)): every gesture has its keys and its agent
action, every state a person sees an agent reads, each piece is tested without a browser (the cores and the models)
and in the three views (`instrument.test.tsx`, over React, Vue and web), and looked at in React, Vue and web on
`/lab/instrument`, which takes the whole bench. A control's own behavior (a gesture, a typed value, a reset, the
wheel) is [the parameter's SPEC](../knob/SPEC.md): its phases go on over the panel's controls, and its phase 9, heard,
is this bench.

The instrument takes the place of benches made to prove one model each: Trigger (its keys; its pads go to the drum
machine), Parameter and XY, then Signal and Automation as the meter and the envelope come here. Each leaves once what
its tests check is tested here.

## Built on ui-sdk

| The instrument does | ui-sdk's behavior |
|---|---|
| A control's drag, keys, value written and typed | the parameter's ([its SPEC](../knob/SPEC.md)) |
| A choice among a few: the octave, the velocity, a preset, an instrument | `SegmentedControl`, `Select`, `Menu` |
| Hold, on or off | `Toggle` |
| The keys said and matched | `ariaKeyshortcuts`, `matchesShortcut` |
| Undo and redo | `createUndoStack`, in the app (`models/history`) |
| Said to a screen reader | `announce` |

What ui-sdk does not have, and the instrument writes: the keyboard (its keys, its glissando, its touch), the panel
drawn from a device's description, the pad and the response curve, the envelope's points, the meter, the computer's
keys as a keyboard and a MIDI device's notes.

## Phases

### 1. Played
- The keyboard across the bench, four octaves from C2, the poly synth heard from the first key (the page's audio
  starts on it), one voice per note held. A press plays a key; held and dragged across the keyboard, it plays the keys
  it goes over; let go, the note ends through its release.
- Velocity from where a key is pressed, louder toward its front edge, as a keyboard's touch; the computer's keys play
  at the velocity set in the bar, which C and V step.
- The computer's keys play an octave: the white keys on A S D F G H J K, the black keys on W E T Y U, read by their
  place on the keyboard (`event.code`), so an AZERTY or a QWERTZ keyboard plays the same notes; Z and X go down and up
  an octave, marked on the keyboard. A key held does not repeat its note. They play anywhere on the page but in a
  field, and leave a control its own keys.
- A MIDI device plays it (Web MIDI, the device chosen in the settings, as the arrangement's input): its notes with
  their velocity, and its sustain pedal (CC 64).
- Hold, a switch in the bar, and the sustain pedal keep the notes let go sounding until they are let go.
- The app's guard can refuse a note: it stays silent, and an agent's step says so.
- The agent plays (`playNote`: a name like `"C4"` or a pitch, a velocity, a length), presses and releases, and reads
  what is held and the octave, with the keyboard gone too; what anyone holds lights up on the keys.
- The bar: the octave, the velocity, Hold and a light when a MIDI note comes, each the agent's too.

### 2. The panel
- The poly synth's sixteen controls, a `Parameter` each from its description (its range, default and step, and what
  it writes: `250 ms`, `1.2 kHz`), drawn as knobs in its five groups (Oscillators, Filter, Envelope, Vibrato, Output),
  each group titled; the volume a fader.
- Each change heard as it moves, ramped (`setTargetAtTime`), on the voices sounding and the next.
- A control's gesture is one change and one step of undo, Undo and Redo in the bar; the agent sets, nudges and resets
  each control in its unit (`"1.2 kHz"`, `"250 ms"`) and reads the panel by group.
- The panel fits any width: its groups wrap, the keyboard keeps its height.

### 3. The filter on a pad
- An XYPad over the filter: the cutoff across on its log scale, the resonance up, both the knobs' own parameters (a
  drag is one gesture of both); with it, the filter's response on a Plot, its peak at the cutoff and as high as the
  resonance (the XY bench's `response`), moving as either does.
- The agent sets the two parameters, and the pad follows.

### 4. The envelope drawn
- An Envelope of the amplitude: the attack, the decay to the sustain's level and the release, its points bound to the
  four parameters; a point dragged sets its parameters in one gesture, the knobs follow, and a knob turned moves its
  point.
- Times on a scale that shows a 3 ms attack and a 20 s release alike.
- The agent sets the four parameters, and the drawing follows.

### 5. The output metered
- A Meter on the output: the level and the peak of each channel, the peak held and the clip lit, from the engine's
  analysis through a source (`createSource`), never React state; the volume's fader beside it.
- The agent reads the levels in dB (a `Signal`).

### 6. Presets
- The device's eight presets in a menu (`POLY_SYNTH_PRESETS`), and Init: a preset loaded is one step of undo, and a
  control changed since marks it edited.
- The agent lists, loads and reads the preset.

### 7. Every instrument
- The studio's five instruments (electric piano, organ, poly synth, string machine, tape keys), chosen in the bar,
  each with its own panel drawn from its description; the keyboard, its octave and the notes held stay.

### 8. Readable and reachable
- Tab goes through the bar, the panel group by group and the keyboard, whose keys the arrows reach; each control is
  named with its group; a chord the agent plays is said once, not key by key.
- Right to left, the panel mirrors and the keyboard does not: low notes stay on the left, as on every keyboard.

### 9. Fast
- A key sounds in the time the context allows (`baseLatency` and `outputLatency`, shown in the settings); a knob turned
  with sixteen voices sounding stays smooth; the meter keeps the display's rate. Measured in a `.bench.ts`, at the
  end.

### Not here
- MIDI learn, MPE, microtuning, an arpeggiator, a modulation drawn on the knobs (the parameter's phase 10).
