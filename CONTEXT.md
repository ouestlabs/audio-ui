# Audio UI

Accessible, composable audio UI components for React: headless primitives, one adapter per framework, and a copy-paste registry of styled components built on them.

## Language

**Parameter**:
A bounded, stepped, continuously controllable value (gain, pan, playback position) that a control manipulates. Fader, Knob, and Transport each bind one parameter; XYPad binds two.
_Avoid_: value control, setting, param

**Device**:
An effect or an instrument as a set of named Parameters, with no interface and no audio in it (`defineDevice` in `@/lib/engine/device`). Its **state** is a plain object keyed by parameter id (numbers and booleans), a value a host stores and saves. One description feeds a panel, an engine adapter and an agent, so none of them redefines a range. Its id is stable and reverse-DNS (`audioui.compressor`): a project stores that, not the panel that draws it.
_Avoid_: plugin (a Device is a description, not a package), module, processor

**Parameter Descriptor**:
What a Device says about one Parameter: id, label, range, step, Taper, unit, default. A toggle is a parameter with a boolean value.
_Avoid_: schema, config

**Taper**:
The curve mapping a parameter's normalized position to its value. All tapers are linear today; log/dB tapers (as on hardware faders) are anticipated but not implemented.
_Avoid_: curve, scale, easing

**Commit**:
The moment a gesture ends and the parameter's pending value becomes final. Distinct from the continuous updates streamed while the gesture is in flight.
_Avoid_: change (for gesture-end), submit

**Primitive**:
A headless, unstyled, accessible control written once on the UI SDK kernel and installed from the registry for each framework (Envelope, Fader, Knob, Meter, Pad, Piano, PianoRoll, Plot, Sequencer, Timeline, Transport, Waveform, XYPad).
_Avoid_: component (when the headless building block is meant), widget

**Model**:
What a person, a host and an agent act on, with no view: a Parameter, a Trigger, a Transport, a Sequence, the arrangement's tracks and clips. Each has an id and a label, reports each change and each Commit as a `ModelChange` that says who made it, and shows an agent the actions it takes. A binding for each framework (`@/lib/models/react`, `vue`, `svelte`, `web`) gives a Primitive the props of a model; any number of views can show one model, and an agent reaches it shown or not. Installed from the registry as `models-<module>`, beside the engine.
_Avoid_: store, state (a model holds state and its rules), view model

**State machine**:
What something is doing, as one value, when only some combinations of its facts make sense: a union told apart by `kind`, each state holding only what it has (`TransportRun`, `ClipDrag`), or of plain names when none holds anything. Its owner keeps it in one variable and reads from it every flag it shows (`state().playing`). A move that only decides the next state is a pure function beside the type, tested on its own (`runOnPlay`); one that plays, draws or waits is its owner's.
_Avoid_: a boolean for each fact, status, mode

**Element**:
A styled registry wrapper over a primitive, copied into user projects via the registry. Adds appearance only, never behavior.
_Avoid_: styled component, wrapper

**TransportClock**:
The seam between musical time (tempo, steps, loop region, seek) and Web Audio scheduling. A drift-free look-ahead clock: it advances a stepping cursor against `AudioContext.currentTime` and emits `(step, audioTime)` boundaries so a caller schedules synthesis sample-accurately, and it exposes a continuous playhead position, but it knows nothing about *what* is played (drum hits, note-pairs). It owns start, stop and seek, plays inside the loop region it is given, and fires a reset on every re-anchor so the caller can flush its scheduled-ahead sound. Its pure, framework-agnostic core is in `@/lib/engine/time`; over the models, `createStepPlayer` of `@/lib/models/player` plays a sequence's steps this way as a Transport goes.
_Avoid_: scheduler (bare: say the core or the clock), timer, metronome; step player for the timer that counts a preview's steps, which is the preview clock (`createPreviewClock` of `lib/step-player`)

**Voice**:
One note an instrument sounds at a time. The engine of an instrument Device is one voice; a host plays chords by giving each note an engine of its own (`createPolyphony`), and a note past the last voice takes the one held longest.
_Avoid_: channel (a mixer's), oscillator (one part of a voice)

**Arrangement**:
Everything laid out in time, as one document a host stores and saves: the tracks with their mixes and automation, the clips on them, the tempo, the time signatures, the locators, the loop and its own length. What is selected or copied is not part of it.
_Avoid_: project (the host's whole saved file), song

**Recording**:
The audio a clip plays, decoded once and kept by id: an audio clip names its recording, and every piece cut from the clip plays the same one. Its own sample rate travels with it.
_Avoid_: sample (the file, or one value of it), buffer, source (a live source is something else)

**Reach**:
How far a clip can be stretched on the timeline: without end when it loops, as far as its warp stretches its source when it is warped, otherwise the length of its source. It belongs to the clip, so laying another clip over it never changes it.
_Avoid_: extent, span, source length (the recording alone)

**Category**:
A curated, editorial grouping of catalog items (label, description, SEO, its own page). Declared in `categories.ts`; counts are derived, never hand-written.
_Avoid_: tag (for a curated grouping), section

**Tag**:
A free-form search label carried by a catalog item (e.g. `ui`, `grid`). Not a category: no page, no count, no SEO.
_Avoid_: category (for a free-form label)
