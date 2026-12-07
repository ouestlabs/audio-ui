# Primitives are models, spaces and gestures

Status: accepted, 2026-12-01; the five models are proven on the bench (`apps/studio/src/models`, one folder each with its test), in React and custom elements. Builds on [0001](0001-primitives-on-the-ui-sdk-kernel.md), which keeps the kernel and changes what a primitive is.

## Context

The twelve primitives are cut by look. The studio (`apps/studio`) showed what that costs: Knob, Fader and Parameter field are three copies of one value; Pad and Piano two copies of one gate; an agent sees internals (`toggleCell({row, step})`), actions that are declared and missing (Waveform, Timeline), and nothing at all on the readouts. A value an agent should set lives in a view, so it can't be set while the view is closed.

## Decision

Three layers. A widget (Knob, Fader, Piano, PianoRoll, Meter) is only a model, a space and a gesture put together.

1. **Models**: plain TypeScript, no framework, no DOM. Each has `get()`, `subscribe(listener)` and verbs in the domain's units. Every verb takes `{ source, reason }`, reports `{ value, previous, source, reason }` to its listeners, can be refused by a guard (`cancel()`), and is recorded for undo by source.
2. **Spaces**: `Axis` (a value to a position along one dimension: range, scale, orientation, ticks) and `Plane` (two axes: time by pitch, step by row, x by y).
3. **Gestures**: ui-sdk primitives (`definePrimitive` in the core, one adapter per framework): press, slide, rotate, 2D drag, paint, scrub. They bring keyboard, focus and ARIA, and change a model only through its verbs.

### The five models

| Model     | State                                                                                  | Verbs                                                       |
| --------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Parameter | value, default; kind number, choice or boolean; range, step, scale lin, log or dB, unit | `set(value)`, `reset()`, `nudge(steps)`                     |
| Trigger   | what is held (notes or pads), with velocity                                            | `press(id, velocity)`, `release(id)`, `playNote(pitch, velocity, duration)` |
| Transport | playing, position, loop (start, end, on), tempo, meter                                 | `play()`, `stop()`, `seek(position)`, `loop(range)`, `tempo(bpm)` |
| Sequence  | dated items `{ id, start, length, lane, content }`, a selection; content is a note, a step, an automation point or a clip | `add`, `move`, `resize`, `remove`, `set`, `select`          |
| Signal    | a reading (level, spectrum, pitch, peaks) with its unit and time; read only            | none                                                        |

A Parameter follows what plugin hosts and the audio.js contract already agree on, so one description serves a plugin, a panel and an agent: a stable id; number, choice or boolean; a unit; a normalized place from 0 to 1 (`position`, `setPosition`); text to value and value to text (`parse`, `display`); a gesture (`begin`, `end`) whose changes make one commit. A set takes the domain's units (`2000`, or `"2 kHz"`, `"1,5 kHz"` in French), clamps and snaps like `apply` does, and says so (`adjusted`); a value of the wrong type is refused with what the parameter takes, never replaced by the default. A device is a named group of Parameters: `defineDevice` and `apply` now run on the Parameter's functions, and the registry's 52 device tests pass on them.

A model builds on ui-sdk's own core, never beside it: `@ui-sdk/core/number` for the grid, the scales, `Intl` formatting and locale parsing (`scrubTo`, `fractionOf`, `valueAt`, `numberFormatter`, `parseNumber`), `ChangeSource` for who made a change, `createUndoStack` for undo. It adds only what audio needs and `Intl` lacks: the dB scale, `Hz` and `dB` with their SI prefix, `ms` read from `"1.5 s"`.

### What an agent sees

Each model as data, by id and label: a Parameter's value, its display (`"2.00 kHz"`), range, unit, scale, default and options; a Trigger's held notes; the Transport's state; a Sequence's items (paged past 100) and selection; a Signal's last reading, read on demand, never streamed. The verbs are the actions, with argument schemas. It is the same whether a view is on screen, closed or never rendered.

### Old to new

| Today                                             | Model                          | Space                 | Gesture                  |
| ------------------------------------------------- | ------------------------------ | --------------------- | ------------------------ |
| Knob, Fader, Parameter field                      | Parameter                      | Axis                  | rotate, slide, text      |
| Rocker switch, filter type select                 | Parameter (boolean, choice)    | none                  | ui-sdk Switch, Select    |
| XYPad, Plot handle                                | two Parameters                 | Plane                 | 2D drag                  |
| Pad, Piano                                        | Trigger                        | Axis (pitch) for keys | press                    |
| Sequencer                                         | Sequence (steps)               | Plane (step, row)     | paint                    |
| PianoRoll                                         | Sequence (notes) and Transport | Plane (time, pitch)   | 2D drag, paint, resize   |
| Envelope                                          | Sequence (points)              | Plane                 | 2D drag                  |
| Timeline                                          | Sequence (clips) and Transport | Plane (time, track)   | 2D drag, resize, scrub   |
| Waveform                                          | Signal (peaks) and Transport   | Axis (time)           | scrub to `seek`          |
| Meter, Needle meter, LED, LCD, Value display, Tuner, Spectrum analyzer | Signal          | Axis for a meter      | none                     |
| BPM control                                       | Transport (`tempo`)            | Axis                  | slide, text              |
| `defineDevice` and its `apply`                    | a group of Parameters          |                       |                          |
| `arrangement-state` `apply`                       | Sequence (clips) and Transport commands |              |                          |
| `createPianoRollTools`, drum-machine tools, `deviceTools` | the models' tools      |                       |                          |

Current components stay documented until their model is proven on the bench; a model enters the registry and the docs only then.

### What stays with ui-sdk

Switch, Toggle, SegmentedControl, Select, the linear Slider, Number input and Button; the kernel for every gesture; the bridge (`createAgent`: `snapshot`, `act`, `query`, `allow`, `data-agent-confirm`, `data-agent-hidden`) for the page's own controls; `observe` and `createHistory` for them. audio/ui ships what ui-sdk lacks: log and dB scales, rotary and 2D travel, triggers, time, and readouts.

### Every framework

A model has no framework, so nothing in it is written twice. A view binds to it with a few lines per framework and no change to its gesture: `useParameter(model)` in React gives the props of a Knob (`control`, the value on its scale), a Fader (`travel`, the place from 0 to 1, as a host drives a control with no scale of its own) and a field (`field`); `bindParameter(element, model)` does the same for any custom element, audio/ui's or ui-sdk's, in any page. Every bound view shows the model whoever changes it, reports its gesture to it, cancels its change when the model's guard refuses, and stays out of the page agent's sight (`data-agent-hidden`). Both are proven on the bench, React and custom elements; Vue, Svelte and Solid bind the same way and come next, on the shared suite of 0001.

### How an agent reaches a model: the probe

`apps/studio/test/model-reach.probe.test.tsx`, on ui-sdk `0.1.0-beta.23`, a Parameter model and a view whose value the model owns:

- Through a mounted view, it works: `setValue` reaches the model with source `agent`, and the view follows.
- Unmounted, the model is out of reach. A view that never changed is forgotten; one that changed stays `offPage` with no action and its last value, stale once the model moves.
- A model never rendered doesn't exist for the bridge, and the bridge has no public way to register something without an element.
- Three views of one model (Knob, Fader, Field) are three components with one label: a step by label fails as ambiguous.
- A change the model makes itself (the engine, an automation, our own tool) reaches neither `agent.subscribe` nor `createHistory`; `undoSource("agent")` then restores the wrong value.
- Our own tool reaches the model off screen, keeps `agent` as the source, and costs a few lines.

So: **one agent for the models and the page**. `createModelAgent({ page: createAgent() })` speaks ui-sdk's grammar, the same `snapshot`, `act`, `query`, `subscribe` and tools, with one `allow`: a step that names a model runs on it, any other goes to the page's bridge, in order, in one turn. A model carries a `confirm` sentence as `data-agent-confirm` does. The agent sees one Cutoff, the model, with its value, its display, its range and `set`, `reset`, `nudge`, whether a view shows it or not. Undo and the journal of changes live in the models, by source, on `createUndoStack`.

What ui-sdk lacks, worth asking its authors for:

- a way to register a component that has no element (state, label, actions, a set function), so `snapshot`, `act`, `allow`, `subscribe` and `createHistory` cover it, and `createModelAgent` shrinks to a registration;
- one identity for several views of the same state; an off-page entry read from a live source; a way for an owner to report a change it made, so `observe` hears it;
- a `format` and a `parse` of one's own on Number Input, for units `Intl` doesn't know (`"2 kHz"`, `"-6 dB"`): today the field shows the number and its unit apart;
- in custom elements, an option of kind `"value"` that also reads an attribute holds objects but writes a function out as text.

What is ours to fix when a primitive moves to the registry: the Fader takes no scale (the bench binds it by `travel`); a primitive's `format` takes a function as ui-sdk's `formatNumber` does (done on the bench's Knob and Fader); a field's change reports its source and can be refused (done on the bench's field, now ui-sdk's Number Input with no InputGroup).

## Consequences

- Two agent surfaces on a page, the bridge for ui-sdk's controls and the models' tools for audio; an assistant is given both.
- Undo of a model is ours, not `createHistory`'s, until ui-sdk can register a model.
- Each widget gets smaller, and the agent surface is the same in every framework, since it is not in the views.

## Proven on the bench

| Model     | Views bound                                  | What an agent does                                               |
| --------- | -------------------------------------------- | ---------------------------------------------------------------- |
| Parameter | Knob, Fader (`travel`), field                | `set("2 kHz")`, `reset`, `nudge`                                 |
| Trigger   | Piano, Pad                                   | `playNote("E4", 0.8, 0.5)`, `press`, `release`; notes named by audio.js's `@audio/note` |
| Transport | play button, loop toggle, position, tempo field | `play`, `stop`, `seek("5.1")`, `loop("1.1", "5.1")`, `tempo("128 BPM")`; the position read per frame by `watchPosition` |
| Sequence  | Sequencer                                    | `add`, `move`, `resize`, `remove`, `set`, `select`, in bars, note values and lane names, each a batch of edits |
| Signal    | Meter, from its source                       | reads levels, a pitch or a spectrum in its units; no action      |

The first space is proven too: the time axis (`apps/studio/src/models/axis`), with no framework and no DOM. Its zoom is bounded as a workstation bounds it, from the whole duration fitting beside the track headers to a 1/64 note keeping 24 px; its grid and its ruler's numbers follow the zoom (bars, groups of bars, then `bar.beat`); a drag snaps to the drawn grid, never finer than the model's step. `useTimeAxis` and `bindTimeAxis` bind a Timeline to it; the Arrangement and the Melody's roll read one each. An arrangement plays one clip a track at a time: a clip placed over others trims or splits them, on drop. The Plane is proven next (`apps/studio/src/models/plane`): time across, and up either a pitch axis (a row per pitch, the highest on top, a row's height zoomed between 6 and 32 px, a view opened on its notes) or a value axis (on its parameter's scale, its graduations the round ones that fit: on a log cutoff 160 px tall, 20 Hz, 100 Hz, 1 kHz, 10 kHz). It reads the point under a place and places a point, in the units the models hold. The Melody's roll spans five octaves on it, the Automation's envelope is graduated by it. The XY plane is proven too: an XYPad bound to two Parameters (a cutoff across, a resonance up, each on its own scale and in its own unit) by `useXY` and `bindXY`, a drag one gesture of both. A Meter's marks are a value axis' graduations over its dB range, and a Timeline's clip title stays in view as its start scrolls out. Views are built from ui-sdk's parts (Button, Toggle, NumberInput, ContextMenu): the bench's Timeline keeps only those, with no Bare components and no built-in track controls, a track's mute and solo being parameters.

`createModelHistory` undoes the models by commit (a whole drag, a batch of steps) and takes back one source (`undoSource("agent")`), on `createUndoStack`.

## Open

- The value axis on a knob's travel, as the meter's marks and the automation's graduations use it; and the XY pad's own grid, still five even steps, which on a log axis should come from the axis.
- Vue, Svelte and Solid bindings, and the bench's custom elements styled like the React views.
- Whether a Signal is sampled by the model or by the engine's source (`createSource`).
