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
its tests check is tested here: Trigger and Signal left on 2026-12-07 (with Sequence, the drum machine's), then XY,
its pad and its response being the filter's pad here, a refusal on it tested here first, then Automation, with the
Envelope over a sequence of points it alone drew (`useSequence().envelope`, `envelopeOf`, `envelopeEdits`,
`describePoint` and the web's `audio-ui-envelope` in `bindSequence`): the automation is the arrangement's lanes, the
envelope drawn this instrument's (`useEnvelope`), and last Parameter, its tests of the bindings running over this
instrument's controls (the knob SPEC's phase 9).

## Built on ui-sdk

| The instrument does | ui-sdk's behavior |
|---|---|
| A control's drag, keys, value written and typed | the parameter's ([its SPEC](../knob/SPEC.md)) |
| The octave and the velocity, typed or stepped | `NumberInput`, in the ParameterField |
| A choice among a few: a preset, an instrument | `SegmentedControl`, `Select`, `Menu` |
| Hold, on or off | `Toggle` |
| The keys said | `aria-keyshortcuts`, the letter as `ariaKeyshortcuts` writes one |
| Undo and redo | `createUndoStack`, in the app (`models/history`) |
| Said to a screen reader | `announce` |

What ui-sdk does not have, and the instrument writes: the keyboard (its keys, its glissando, its touch), the panel
drawn from a device's description, the pad and the response curve, the envelope's points, the meter, the computer's
keys as a keyboard and a MIDI device's notes. ui-sdk matches a shortcut by the letter typed (`matchesShortcut`, by
its place only for a letter outside the Latin alphabet) and on the key going down: a shortcut by a key's place
(`KeyA`) and its key let go are a request to ui-sdk, so the computer's keys could be its shortcuts.

## Phases

### 1. Played
- The keyboard across the bench, four octaves from C2, the poly synth heard from the first key (the page's audio
  starts on it), one voice per note held. A press plays a key; held and dragged across the keyboard, it plays the keys
  it goes over; let go, the note ends through its release. Done (2026-12-06) in the three views: the bench's sound
  (`instrument.sound.ts`) makes the page's audio at the first note, with an interactive latency, and plays the poly
  synth through the arrangement's keys player (eight voices, `createPolyphony`) and a master bus; the glissando and a
  key per pointer were the Piano's already.
- Velocity from where a key is pressed, louder toward its front edge, as a keyboard's touch; the computer's keys play
  at the velocity set in the bar, which C and V step. Done (2026-12-06): the touch was the Piano's; C and V step 20 of
  127.
- The computer's keys play an octave: the white keys on A S D F G H J K, the black keys on W E T Y U, read by their
  place on the keyboard (`event.code`), so an AZERTY or a QWERTZ keyboard plays the same notes; Z and X go down and up
  an octave, marked on the keyboard. A key held does not repeat its note. They play anywhere on the page but in a
  field, and leave a control its own keys. Done (2026-12-06) in the three views: `bindComputerKeys`
  (`models/trigger/computer-keys`). Each key they play shows its letter at its foot and says it in its
  `aria-keyshortcuts`, the layout's letter where the browser tells it (`navigator.keyboard`), the QWERTY one elsewhere;
  Z X and C V sit beside the octave and the velocity. A field, a menu, a list, a tree, a grid and a dialog keep their
  keys, and a key with Cmd, Ctrl or Alt is the page's. They come before the page's own shortcuts, listened to as the
  key goes down before anything else: the studio's D, the theme, switched it in place of playing E4. The keys held
  are let go when the page loses the focus, and a key held plays until it is let go, the octave moved meanwhile.
- A MIDI device plays it (Web MIDI, the device chosen in the settings, as the arrangement's input): its notes with
  their velocity, and its sustain pedal (CC 64). Done (2026-12-06) in the three views: `bindMidiKeys`
  (`models/trigger/midi-keys`) over `createMidiInput`. The "MIDI device" setting chooses every device the page
  reaches, or one alone by its name: `bindMidiKeys` given a `device` switches the others off (`setInputEnabled`),
  those plugged later too, and on again as it stops. The names come once the browser lets the page reach them: the
  lab's choices take the options a bench learns as it runs (`onOptionsChange`), and the one chosen stays listed,
  "not connected", while it is not; a name's commas are escaped (`settingValueOf`), the link keeping the settings
  apart with them.
- Hold, a switch in the bar, and the sustain pedal keep the notes let go sounding until they are let go. Done
  (2026-12-06) in the three views: `bindSustain` (`models/trigger/sustain`) keeps them, a note struck again ending
  first; Hold is a toggle `Parameter` in ui-sdk's `Toggle`, through `useToggle` in React and in Vue (new) and
  `bindToggle` on the web (new).
- The app's guard can refuse a note: it stays silent, and an agent's step says so. Done (2026-12-06), from every
  source: a key refused lights nothing, and its release lets go of nothing.
- The agent plays (`playNote`: a name like `"C4"` or a pitch, a velocity, a length), presses and releases, and reads
  what is held and the octave, with the keyboard gone too; what anyone holds lights up on the keys. Done (2026-12-06):
  the agent sees Keys, Octave, Velocity and Hold, with the keyboard gone too.
- The bar: the octave, the velocity, Hold and a light when a MIDI note comes, each the agent's too. Done (2026-12-06)
  but the light: the octave and the velocity are ParameterFields (ui-sdk's number input, which the parameter's SPEC
  tests), four octaves and 127 velocities being values rather than a few choices. The keys light up as a device plays
  them; a light of its own needs to know where a note held comes from, which the trigger's read state does not say
  (`Held` has no source).

### 2. The panel
- The poly synth's seventeen controls, a `Parameter` each from its description (its range, default and step, and what
  it writes: `250 ms`, `1.2 kHz`), drawn as knobs in its five groups (Oscillators, Filter, Envelope, Vibrato, Output),
  each group titled with its glyph; the chorus a knob of three detents (Off, I, II) with a tick at each, at the head of
  Output; the volume a knob, its fader coming with the meter (phase 5). Done (2026-12-06) in the three views:
  `createDeviceControls` (`models/device`) builds the parameters, their groups and the panel's model from the
  description; a choice binds a knob by its travel (`useChoice` in React and in Vue, `bindParameter(knob, choice,
  "travel")` on the web), a detent (`detentOf`) and a tick (`marksOf`) per option, a name typed read as the option. The
  Vue knob takes `marks` as the React one does, and the web knob draws them from its `marks` attribute (JSON, as the
  meter's), again when it changes. A glyph of `@audio-ui/icons` titles each group, and none names a control: the names
  say it.
- Each change heard as it moves, ramped (`setTargetAtTime`), on the voices sounding and the next. Done (2026-12-06).
- A control's gesture is one change and one step of undo, Undo and Redo in the bar; the agent sets, nudges and resets
  each control in its unit (`"1.2 kHz"`, `"250 ms"`), a value in another unit refused with the one it takes, and reads
  the panel by group (`query: { kind: "device" }`). Done (2026-12-06), with the views gone too.
- The panel fits any width: its groups wrap. Done (2026-12-06): the panel is served first, flat to the bench's edges, and
  the keyboard takes what it leaves, from 5rem to 14rem; on a laptop's screen with the console open, the panel's two
  rows and the keys fit with no scroll.

### 3. The filter on a pad
- An XYPad over the filter: the cutoff across on its log scale, the resonance up, both the knobs' own parameters (a
  drag is one gesture of both); with it, the filter's response on a Plot, its peak at the cutoff and as high as the
  resonance (as the XY bench's `response` drew it, before the bench left), moving as either does. Done (2026-12-06) in the three views: the pad takes the
  place of the cutoff's and the resonance's knobs, since beside the four the Filter would wrap to a third row and the
  panel would scroll on a laptop with the console open. The Plot draws the response the synth plays at middle C,
  before its envelope opens it (the engine's `biquadResponse`, a low-pass whose Q is the resonance in dB), from 40 Hz
  to 12 kHz, the cutoff's own range, so the cutoff's place on the pad is its place on the plot, and from -7 to 14 dB;
  the pad covers the part above 0 dB, so its thumb sits on the curve's peak. A drag of both is one step of undo
  (`useXY`, now in Vue too, and `bindXY` take the history that tracks them), an arrow moves one step of either
  (`travelStepOf`: a parameter's own step along its travel, where a thousandth of it left a 0.1 step unmoved; a Fader
  bound by its travel takes it too, the volume's in phase 5), and the values are written under the pad, as a knob's
  are. The pad's ring and the browser's outline gave way to one focus ring on the frame, which is ringed and lifted
  as a knob is.
- The agent sets the two parameters, and the pad follows. Done (2026-12-06): its thumb, the curve and the values move.
- Not yet: a press on the plot under 0 dB moves nothing, the pad being above it.

### 4. The envelope drawn
- An Envelope of the amplitude: the attack, the decay to the sustain's level and the release, its points bound to the
  four parameters; a point dragged sets its parameters in one gesture, the knobs follow, and a knob turned moves its
  point. Done (2026-12-06) in the three views: the Envelope sits before the four knobs, which stay, the panel keeping
  its two rows on a laptop with the console open. Five points (`createDeviceEnvelope`, models/device/envelope): the
  start and the end fixed, a handle at the attack's peak (the attack), one at the decay's end (the decay and the
  sustain), one at the release's start (the release and the sustain), each read by its stages ("Decay 173 ms, sustain
  70%"). A drag is one gesture and one step of undo (`useEnvelope` in React and in Vue, `bindEnvelope` on the web, with
  the history); the attack's peak takes the points after it along, and each point lands on its parameters' steps. The
  arrows move a point, Home, End and the pages go from one handle to another. The curves are the engine's: its
  `setTargetAtTime` time constants (a quarter of the attack and of the release, a third of the decay) drawn as the
  Envelope's curves, which a person does not bend. The Envelope gained what this asked of it: `movePoint`, the app
  placing the points a move gives, and a `fixed` point, hidden, out of the tab order, never moved or removed; a point's
  name and value text by its index (`getPointLabel`, `formatValue`) in the three adapters. The label over a point is
  hidden: the knobs beside show the values as they move.
- Times on a scale that shows a 3 ms attack and a 20 s release alike. Done (2026-12-06): one log scale from the
  shortest time a stage takes to the longest, the synth's 3 ms to 5 s, each stage at most three tenths of the width, so
  the sustain keeps a tenth; the release ends at the right edge. A pixel of a 160 px envelope is about a sixth of a
  time; Shift drags a quarter as fast, and the knobs move one step.
- The agent sets the four parameters, and the drawing follows. Done (2026-12-06): the points and what they read move,
  the envelope itself hidden from the agent, which sets the parameters by name.

### 5. The output metered
- A Meter on the output: the level and the peak of each channel, the peak held and the clip lit, from the engine's
  analysis through a source (`createSource`), never React state; the volume's fader beside it. Done (2026-12-06) in the
  three views: the volume stays a knob, the meter beside its dial, from its top to the foot of its value, after the
  chorus, and the panel keeps its two rows on a laptop with the console open. A fader came first: at a knob's height its
  travel was 44 px for its hundred steps and its cap overhung the strip, and a knob reads as the panel's other controls
  (the user's call, 2026-12-06); the two side by side were 12 px too wide for the second row, the meter beside the dial
  is not. The levels (`createLevels`, models/signal/levels) are measured
  from the synth's own samples, a channel splitter and an analyser per channel read every animation frame, before the
  page's limiter: what the instrument puts out. A channel's level is its loudest sample (the engine's `peakDb`), rising
  at once and falling 20 dB in 1.7 s; its peak is held 1.5 s, then falls as the level does (`holdPeaks`); its clip is
  lit by a sample at full scale or over it and held 3 s; under -100 dB it reads -∞. A frame is published only when it
  changes, so silence costs nothing. The Meter gained what this asked of it: a frame's `clipped`, shown in place of the
  clip the meter latches itself, which a click no longer clears; its `aria-valuenow` kept in its range on a source, its
  text saying -∞ for silence; no peak drawn at the floor.
- The agent reads the levels in dB (a `Signal`). Done (2026-12-06), with the views gone too: "Output level" reads each
  channel's level and peak in dBFS (`"-6 dB"`, `"-∞ dB"`) and the channels that clipped, and a step on it is refused,
  since it is a reading. The volume stays a parameter it sets (`"-20 dB"`).
- Not yet: a click on the meter does not clear the clip, which goes out by itself after 3 s; no dB scale beside the
  meter.

### 6. Presets
Done (2026-12-06), before phases 3 to 5: the settings hold the MIDI device and the preset.
- Init and the device's eight presets (`POLY_SYNTH_PRESETS`), a choice of the settings: one loaded sets every control
  to its sound, the defaults where it names none, in one step of undo, which puts its name back with the controls
  (`createDevicePresets` in `models/device/presets`, over the controls' `load` and `matches`). A control moved since
  stars it under the synth's name in the bar, read "edited" by a screen reader, and no more once it is back. The
  link's preset is the sound the bench starts at (`createDeviceControls`'s `state`), with nothing to undo; one the
  agent loads, or an undo puts back, is chosen in the settings in turn.
- The agent lists, loads (in any case) and reads the preset, edited or not; a name it has not is refused with the
  names there are, and a load a guard refuses moves nothing.
- Not yet: loading the preset chosen again to drop its edits (the settings' menu changes nothing on the value it
  has, undo does), a preset a person saves.

### 7. Every instrument
- The studio's five instruments (electric piano, organ, poly synth, string machine, tape keys), chosen in the bar,
  each with its own panel drawn from its description; the keyboard, its octave and the notes held stay. Done
  (2026-12-06) in the three views: the instrument's name in the bar is a menu of the five (the ui-sdk Menu, its radio
  items checked by the one playing, focus back on the trigger once one is chosen), the preset under it. The panel is
  drawn from the instrument's description (`sectionsOf`): its groups, each title with its glyph; a toggle on a button
  with the power glyph (the organ's percussion), a choice on a knob with a detent per option; the controls in no group
  at the head of the output (the poly synth's chorus, the organ's rotary) or where the instrument's face puts them (the
  tape keys' track at the head of its tape); the organ's nine drawbars on faders, a section of their own before its
  groups, since they are the organ's own face. The poly synth keeps its filter pad and its envelope drawn; the others
  have neither.
- Each instrument keeps its controls, its presets and its history: one chosen again sounds as it was left, and Undo
  takes back what was done on the one playing. Choosing is not a step of undo. The link keeps the instrument
  (`instrument.organ`) and its preset, the preset's options in the settings listing the instrument playing's.
- The notes sounding go on the instrument chosen at once (the old one fading out in 30 ms), held by a key, by Hold or
  by the pedal. The keys, the octave, the velocity and Hold are the bench's, not an instrument's.
- The agent sets the Instrument by its name (`"Organ"`), and the next step of the same call reaches its controls: the
  instrument followed (`followInstrument`) registers its panel, its presets and its controls as it is chosen, before
  anything else runs, and the sound follows the same way. A name it has not is refused with the five there are.
- The code sample follows the instrument the settings choose: its device and presets, its controls by kind, the
  drawbars on faders, the filter pad and the envelope for the poly synth alone.
- Not yet: the organ's output alone on the panel's second row, its rotary and volume far apart; one instrument's
  settings carried to the next (the octave of a bass, say).

### 8. Readable and reachable
- Tab goes through the bar, the panel group by group and the keyboard, whose keys the arrows reach; each control is
  named with its group; a chord the agent plays is said once, not key by key.
- Right to left, the panel mirrors and the keyboard does not: low notes stay on the left, as on every keyboard.
- Done (2026-12-06) in the three views. Tab goes through the bar (the instrument's menu, the octave, the velocity, Hold,
  Undo, Redo), the panel group by group, one stop a control, then the keyboard's one stop, whose keys the arrows
  reach. A knob or a fader is one stop: its readout left the tab order, and Enter or F2 on the control types its
  value in the readout, the focus back on the control once it is typed or left (the knob's and the fader's cores,
  the user's call). The double click still opens it.
- Each control's name is unique and in a labeled group, its section's; the envelope's handles are points named by
  their stages (`Attack point`, `Decay and Sustain point`), the meter's channels `Output level, left` and `right`
  (`channelLabel`, one channel taking the meter's own name).
- What the agent plays is said to a screen reader in one sentence (`sayNotes`, models/trigger/said): the notes of
  50 ms gathered, `Held C4, E4 and G4.`, `Let go of C4. Played D4.`; a note played for a length is not said again
  as it ends, and what a person plays, by the keys, the keyboard or MIDI, is not said, the keys saying it.
- Right to left, the panel mirrors and the keyboard does not, nor the envelope and the plot, whose time and
  frequency run left to right; the values read in their own direction (`dir="auto"` on the readouts: `-14.1 dB`).
- The bar keeps to one row at every width: the octave, the velocity and Hold fold, from the last, into a ⋯ popover
  while the row has no room for them beside the instrument's name, and come back once it has (`bindFold`,
  models/view/fold: each measured in the row, kept at that width while folded). The popover holds the same
  controls, the focus on its first, Escape back on ⋯. Undo, Redo and the agent's revert are as tall as the bar's
  fields, in every bench.
- Not yet: the agent's change of instrument or of a control is not said; the keys of the computer are hidden
  before Hold folds, which keeps Hold in the row a little longer.

### 9. Fast
- A key sounds in the time the context allows (`baseLatency` and `outputLatency`, shown in the settings); a knob turned
  with sixteen voices sounding stays smooth; the meter keeps the display's rate. Measured in a `.bench.ts`, at the
  end.
- Done (2026-12-06), measured in Chrome on a laptop. A key's note starts about 1 ms after its keydown, at the
  context's time, then the context's own latency (interactive: 5.3 ms base, 32 ms out); the latency is not shown in
  the settings, the user's call of the settings' phase.
- Sixteen voices (`createKeysPlayer` takes how many, the arrangement keeping eight): sixteen notes held, none is
  let go, and a seventeenth takes the oldest's voice.
- A knob dragged on sixteen notes held, with pauses: every frame under 18 ms (the 95th percentile 17.6 ms), no long
  frame. Before, the lab rendered the whole bench each time it read the agent's snapshot or wrote its journal, 83 to
  97 ms at once in a drag: the bench's element is now the same while its props are, and the lab's own views follow
  the snapshot and the journal in a transition, read once for a burst of changes.
- The audio, rendered offline: sixteen voices of the heaviest instruments (the poly synth, the organ) take 0.31 ms of
  each 2.67 ms quantum, the electric piano 0.12 ms. The meter changes on 111 frames of 121 while the notes sound.
- `speed.bench.ts` (`bun --no-cache src/lab/experiments/instrument/speed.bench.ts`) measures the script around the
  audio, per instrument: a key 2 to 7 µs, a knob's step heard on sixteen notes 60 µs at most, a meter's frame
  about 30 µs, against a frame's 16.7 ms.
- Not yet: each voice runs its own vibrato and chorus, sixteen of them while silent, where one after the voices
  would do; the Plot's curve ids (`fnId`) count from the server's process, so a page hydrated from it warns; the
  lab's journal still renders every view that reads the lab, in a transition.

### Not here
- MIDI learn, MPE, microtuning, an arpeggiator, a modulation drawn on the knobs (the parameter's phase 10).
