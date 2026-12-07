# The knob, the fader and the field, as a parameter's controls

The spec is a plugin's controls as a host and a plugin format expect them (a gesture that is one change, a value read
and typed in its unit, a reset, a finer drag, a choice on detents, a modulation shown) and as the ARIA slider pattern
says. The model is the `Parameter` (`models/parameter`: a number, a choice or a toggle, its range, scale, unit and
default, `set`, `nudge`, `reset`, `begin`, `end`, `cancel` and its guard); the views are the Knob, the Fader and the
ParameterField, bound to it in React (`useParameter`), in Vue and on the web (`bindParameter`). A view never holds the
value: it says what was asked (`onValueChange`, `onValueCommit`), and the model's refusal puts it back.

It follows the timeline's rules ([the timeline's SPEC](../timeline/SPEC.md)): every gesture has its keys and its agent
action, every state a person sees an agent reads, each piece is tested without a browser (the cores and the model) and
in the three views (`instrument.test.tsx`, over React, Vue and web, on the instrument's controls: its knobs, the
organ's drawbars on faders, the bar's fields), and looked at in React, Vue and web on `/lab/instrument`.

## Built on ui-sdk

| The controls do | ui-sdk's behavior |
|---|---|
| Follow a pointer, with a threshold, Escape and a pointercancel giving it up | `bindDrag` |
| The arrows, Page Up and Page Down, Home and End, mirrored right to left | `stepFromKey` |
| A value on a scale, snapped, held to its range and written in a language | `@ui-sdk/core/number` |
| Type a value, scrub its label | `NumberInput` (the ParameterField) |
| A choice among a few, on or off | `SegmentedControl`, `Select`, `Switch`, `Toggle` |
| Reset, type, copy and paste from a menu | `ContextMenu` |
| Undo and redo | `createUndoStack`, in the app (`models/history`) |

What ui-sdk does not have, and the controls write: the rotary knob (its arcs, its angle, its circular, revolution and
vertical drags), the fader's travel and its marks, the value in the parameter's unit (`display` and `parse`, the SI
prefixes, the reader's language), a gesture by parameter (`begin`, `end`, `cancel`).

## Phases

### 1. One gesture, one change
- A drag, a run of the wheel, an arrow key held down (its repeats) and a scrub of the field are each one gesture:
  `begin` at its first change, `end` at its last, one commit and one step of undo, as a host records a parameter's
  gesture. Done (2026-12-06) in the three views: the knob's and the fader's cores hold a run of keys or of the wheel,
  committed as the key is let go, as the focus leaves, at a press, as the control goes, or 300 ms after the wheel's
  last notch, as ui-sdk's number input does; the field's scrub was one already (ui-sdk's). Before, a key and a wheel
  event each committed at once: a swipe on a trackpad wrote dozens of steps of undo.
- Escape and a pointercancel give a drag up: the value back where it began, told as a change with reason `"cancel"`,
  nothing committed, the model's gesture cancelled (`parameter.cancel()`). Done (2026-12-06) in the three views for
  the knob and the fader: `bindDrag`'s `cancelOnEscape` and `canceled`, the value the drag began on reported with
  reason `"cancel"`, which the bindings take to `parameter.cancel()` through `viewStep` (`models/gesture`). Before,
  both cores committed it. Not yet: the field's scrub keeps what it scrubbed on Escape (ui-sdk's NumberInput).
- A press while another goes on, or the view gone in the middle of a drag, ends or gives up the one going on; a step
  the guard refuses from the first leaves no gesture open. Done (2026-12-06): a press commits a run first, a second
  pointer is refused, the knob or the fader gone in the middle of a drag gives it up (`bindDrag`'s cleanup calls no
  `onEnd`), and a step refused from the first closes the gesture it opened (`dragStep`).
- What goes on is read: `data-dragging` on the control, and by an agent on the parameter. Done (2026-12-06): the
  parameter's read says `gesture` (`"drag"`, `"keyboard"`, `"wheel"`, `"scrub"`) while a gesture holds it.
- The bindings are the models', the same in the three views. Done (2026-12-06): Vue's moved from the bench into
  `models/vue.ts` (`useParameter`), beside React's (`useParameter`) and the web's (`bindParameter`).

### 2. A value typed in its unit
- The knob's and the fader's readout (`editable`: a double click, Enter or F2) and the field read what is typed as the
  parameter does (`parse`): `2k`, `2 kHz`, `1,5 kHz` in French, `-6 dB`, `50 %`. Today the cores read it with
  `parseNumber`, then `parseFloat`: `2 kHz` sets the cutoff to 2, held to 20 Hz. Done (2026-12-06) in the three
  views: the cores take a `parse`, which the bindings give from the parameter (`typedNumber`, and `typedPosition` for
  the fader's travel), held to the range; with none, a unit a core cannot read is refused, not taken as its number. A
  value read from a place keeps twelve digits, so 5 kHz typed in the fader is 5000. The field takes the letters of a
  unit, which ui-sdk's NumberInput refuses as they are typed, and writes what the parse reads as the number the
  NumberInput reads (`bindTypedValue`, `parameter-field/core`): before, `2k` typed in it gave 2, held to 20 Hz. The
  web binding no longer drops a value typed in a readout.
- Enter commits, Escape gives up, a click outside commits; text that is no value is refused with what the parameter
  takes, said beside the control and to a screen reader, the value kept. Done (2026-12-06) in the three views: text
  that is no value is refused on Enter, the readout or the field kept open on it with `aria-invalid` (a wavy
  underline in a readout, the destructive ring on the field), the range in its title and said to a screen reader;
  left with such text, the readout closes and the field goes back on the value as it was. A double click on the
  fader's readout no longer resets it and Backspace in its field is text, in React too: React hands each part the
  native event, so the readout's `stopPropagation` did not keep it from the control (`readoutEvents`). A readout's
  field is eight characters wide at least, where the fader's had no width and hid what was typed. Not yet: the range
  is in the title, not written beside the control; `2k5`, a prefix as the point, is not read.
- Enter or F2 is pressed on the knob or the fader, not on its readout: the readout is out of the tab order, so a
  control is one stop, and the focus comes back to the control once the value is typed or left (`aria-keyshortcuts`
  `Enter F2` on it, `dir="auto"` on the readout). Done (2026-12-06), the Instrument's phase 8.

### 3. Reset and finer, the same on the three
- Reset by a double click, Alt and a press, Delete or Backspace, and the menu (phase 6), on the knob, the fader and
  the field alike, each one step of undo. Today the field has none of them. Done (2026-12-06) in the three views: the
  knob (a double tap, Alt and a press, Delete or Backspace) and the fader (a double click, Alt and a press, Delete or
  Backspace) return to the parameter's default, the bindings giving it (`defaultValue`, its place along the travel
  for the fader); before, they returned to the middle of their travel, 632 Hz on the log cutoff whose default is
  1 kHz. The field returns to it on a double click on its name or its unit, ui-sdk's scrub areas (`bindReset`,
  `parameter-field/core`), its scrub left as it is; Alt and a press there is ui-sdk's finer scrub, and Delete and
  Backspace are text in a field.
- Finer with Shift held through a drag. Today the knob has it (a quarter of the speed), the fader none. The keys keep
  ui-sdk's: Shift with an arrow and the Page keys are larger. Done (2026-12-06) for the fader: Shift held, the cap
  goes a quarter as far as the pointer and stays behind it once Shift is let go, as the knob turns.
- Decided (2026-12-06): the field keeps ui-sdk's NumberInput and its scrub (Shift larger, Alt finer, endless behind
  the locked pointer), as a part of ui-sdk rather than a scrub of our own; a scrub of our own was written (Shift
  finer, Escape giving it up, a hundredth of the travel a step) and taken back. What ui-sdk's scrub does not have is
  asked of ui-sdk, not written here: a scale (a step is 1 Hz on the log cutoff) and Escape giving a scrub up.

### 4. The wheel and the trackpad
- A mouse wheel's notch moves one step; a trackpad's pixels add up to steps, so a slow swipe moves slowly and a fling
  does not throw the value to its end. Today every wheel event is a step, whatever its `deltaY`.
- Shift for finer, reading `deltaX` where the system turns Shift and the wheel sideways; a horizontal fader takes a
  sideways swipe; Ctrl or Cmd and the wheel stay the page's zoom, as now.

### 5. Choices and switches
- A choice (a filter's type, a wave) on a stepped knob: a detent at each option, its label as the readout, the options'
  names on its marks; on a segmented control or a select when they are few. A toggle on a switch or a toggle button
  (`useToggle`). Today `useParameter` throws on a choice ("bind it to a Select").
- The bench shows a choice and a toggle beside the cutoff, each read and set by an agent by its option's name.

### 6. The menu
- A right click, Shift and F10, or the menu key on a control opens its menu: Reset, Type a value, Copy, Paste (a value
  copied from one parameter pasted on another, in its unit), the same on the three views. The agent has the same
  actions.

### 7. Bipolar, detents and marks
- A bipolar parameter (a pan, a gain from -12 to +12 dB) fills from its centre (`anchor`, as now), with a detent there:
  a drag holds at the centre for a few pixels before it goes on, as a fader does at 0 dB.
- The marks are a value axis' graduations (`createValueAxis`), on the knob's sweep and along the fader: 0, -6, -12,
  -24, -48 dB and -∞ on a gain, the round frequencies on a log cutoff.
- The fader's cap is taken where it is pressed, with no jump. To decide: a press on the track moves the cap there, or a
  page toward the pointer.

### 8. Readable and reachable
- Each control is a slider to a screen reader, its value said in its unit (`aria-valuetext`: "2 kHz", "-6 dB",
  "Lowpass"), the fader's `aria-orientation`; the focus ring drawn and seen in forced colours; a target at least 24 by
  24 px; right to left mirrors a horizontal fader and its keys.

### 9. Heard (the bench)
- Heard on the instrument ([its SPEC](../piano/SPEC.md), phase 2): each control a parameter of the poly synth, each
  change ramped (`setTargetAtTime`) so a drag sounds smooth, a typed value and a reset too. The Parameter bench
  leaves once its tests run over the instrument's controls. Done (2026-12-07): what it checked of the bindings runs
  over the instrument's in the three views, a key held and a run of the wheel one step of undo, a drag given up on
  Escape and one let go, Shift's fine drag, the resets, a value typed in a readout and in a field and text that is no
  value refused; what the controls do alone is the cores' own tests; the bench left, the web bindings' test keeping
  its knob, fader and field of a cutoff in Hz.

### 10. Modulation shown
- A second value drawn over the one set: a ring on the knob, a bar beside the fader's cap, from a source the engine
  publishes to (`createSource`, never React state), as an LFO or the automation playing moves what is heard; read by an
  agent as `modulated`, in the unit.
- Automation playing moves the control and says so (`data-automated`); a person's gesture takes over until it ends.

### Not here
- MIDI learn, the host's automation modes (read, write, touch, latch), parameters linked in a group, an endless drag
  behind a hidden cursor (the browser's pointer lock shows a banner).
