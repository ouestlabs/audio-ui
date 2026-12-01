# Primitives are models, spaces and gestures

Status: proposed, 2026-12-01. Builds on [0001](0001-primitives-on-the-ui-sdk-kernel.md), which keeps the kernel and changes what a primitive is.

## Context

The twelve primitives are cut by look. The bench (`apps/bench`) showed what that costs: Knob, Fader and Parameter field are three copies of one value; Pad and Piano two copies of one gate; an agent sees internals (`toggleCell({row, step})`), actions that are declared and missing (Waveform, Timeline), and nothing at all on the readouts. A value an agent should set lives in a view, so it can't be set while the view is closed.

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

A set takes the domain's units (`2000` Hz, or `"2 kHz"`), clamps and snaps like `apply` does today, and says so (`adjusted`); a value of the wrong type is refused with a reason, never replaced by the default. A device is a named group of Parameters.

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

A model has no framework, so nothing in it is written twice. A view binds to it once, inside its primitive: the model is an option of kind `"value"`, the primitive subscribes to it in `api` and calls its verbs from the gesture. React, Vue, Svelte, Solid and custom elements then pass `model` like any prop (a property on a custom element), with no glue per framework. The bench proves each model in React and in custom elements first, then Vue, Svelte and Solid with the shared suite of 0001.

### How an agent reaches a model: the probe

`apps/bench/test/model-reach.probe.test.tsx`, on ui-sdk `0.1.0-beta.23`, a Parameter model and a view whose value the model owns:

- Through a mounted view, it works: `setValue` reaches the model with source `agent`, and the view follows.
- Unmounted, the model is out of reach. A view that never changed is forgotten; one that changed stays `offPage` with no action and its last value, stale once the model moves.
- A model never rendered doesn't exist for the bridge, and the bridge has no public way to register something without an element.
- Three views of one model (Knob, Fader, Field) are three components with one label: a step by label fails as ambiguous.
- A change the model makes itself (the engine, an automation, our own tool) reaches neither `agent.subscribe` nor `createHistory`; `undoSource("agent")` then restores the wrong value.
- Our own tool reaches the model off screen, keeps `agent` as the source, and costs a few lines.

So: **the models serve their own tools**, `describe`, `read` and `act` over model ids, beside `agentTools`, with the same `allow` function passed to both, and a model may carry a `confirm` sentence as `data-agent-confirm` does. A view bound to a model stays out of the bridge's snapshot (`agent.shown`), so the agent sees one Cutoff, the model. Undo and the journal of changes live in the models, by source.

What ui-sdk lacks, worth asking its authors for: a way to register a component that has no element (state, label, actions, a set function) so `snapshot`, `act`, `allow`, `subscribe` and `createHistory` cover it; one identity for several views of the same state; an off-page entry read from a live source; and a way for an owner to report a change it made, so `observe` hears it.

## Consequences

- Two agent surfaces on a page, the bridge for ui-sdk's controls and the models' tools for audio; an assistant is given both.
- Undo of a model is ours, not `createHistory`'s, until ui-sdk can register a model.
- Each widget gets smaller, and the agent surface is the same in every framework, since it is not in the views.

## Open

- Whether `"2 kHz"` strings are parsed by the model or only numbers in the unit are taken.
- The Sequence's content types and their verbs' arguments, proven on the step sequencer, then notes, then clips.
- Whether a Signal is sampled by the model or by the engine's source (`createSource`).
