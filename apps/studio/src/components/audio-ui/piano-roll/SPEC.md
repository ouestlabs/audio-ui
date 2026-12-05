# The piano roll, as a MIDI editor

The spec is a DAW's MIDI note editor, as its manual describes it (the editor's navigation, its grid, drawing and
editing notes, velocities and chance, the editing commands, a clip's loop and its start and end, what is heard): what a
piano roll does when a clip's notes are written and edited. The primitive is the interface (the keys, the rows, the
notes, the lanes, the gestures, the keys of the keyboard, the ARIA) in React, Vue and as custom elements; the studio's
models hold the notes (`clipView.notes`, a `Sequence`), the undo and what an agent reads and does. The roll never
changes a song: it says what was asked (`onValueChange`, `onValueCommit`).

It follows the timeline's rules ([the timeline's SPEC](../timeline/SPEC.md)): every gesture has its keys and its agent
action, every state a person sees an agent reads, each piece is tested without a browser (the core and the models) and
in the three views (`arrangement.test.tsx`, over React, Vue and web), and looked at in React, Vue and web on
`/lab/arrangement`, in the clip view under the arrangement.

## Built on ui-sdk

| The roll does | ui-sdk's behavior |
|---|---|
| Follow a pointer, with a threshold, Escape and a pointercancel giving it up | `bindDrag` |
| Scroll while a drag is near an edge | `createAutoScroll` |
| Resize the velocity and chance lanes, by a drag or a key | `createResize` |
| Zoom under the pointer, pinch, `+` `-` | the timeline's viewport, held to the time axis (`models/axis`) |
| Undo and redo | `createUndoStack`, in the app (`models/history`) |
| The keys, named once and said by `aria-keyshortcuts` | `matchesShortcut` |

What ui-sdk does not have, and the roll writes: the rows by pitch, folded and in a scale (`rows.ts`), the grid and its
snapping (`grid.ts`), the edits (`edits.ts`: move, resize, duplicate, quantize, paste, legato, reverse, invert, split,
chop, join, stretch, fit to a scale, humanize, a velocity ramp, mute, chance, time deleted, inserted or duplicated,
find), the scales beside the lanes (`scale.ts`). Pure functions, tested without a browser.

## Phases

### 1. The notes as they are
- The roll draws and reports the notes it is given as they are: the shortest length (`minLength`) floors what an edit makes, never a note it is given; a note is only held inside the roll (its pitch range and its length in time). Done (2026-12-05): `holdNote` (`edits.ts`) for the notes given and an agent's `setValue`; a resize or a stretch never lengthens a note already shorter than the floor; a note drawn takes a grid cell, at least the floor. Before, every note was held to `minLength`, which follows the grid when none is given: in React, zoomed out, a sixteenth was drawn a beat long, and the first edit wrote every note of the clip back a beat long.
- In the clip view the shortest note is the notes' step, a sixteenth, at every zoom, in the three views. Done (2026-12-05): the sequence's bindings give the roll `minLength: step` (`useSequence` in React and Vue, `bindSequence` on the web).

### 2. Gestures
- One gesture at a time, one state: idle, or notes moved, copied or resized, a note drawn, notes painted, a marquee, a velocity, a deviation or a chance dragged, levels painted, the selection stretched (`RollGesture`, its steps pure). Done (2026-12-05): one slot, `gesture`, each gesture with what it began from (`before`: the notes and the selection), in place of five slots apart that a second press left set.
- Escape and a pointercancel give a drag up: the notes as they were, told once as a change with reason `"cancel"` and never committed, the selection a press or a marquee changed put back, the pitches it sounded silenced. The studio cancels the notes' gesture (`notes.cancel()`): nothing is written, nothing to undo. Done (2026-12-05): `bindDrag`'s `cancelOnEscape` and its `canceled`, `giveUp` in the controller, `rollChange` cancelling the sequence's gesture on `"cancel"`, the same in React, Vue and on the web. Before, a pointercancel committed the drag, and Escape under a held drag cleared the selection and left the drag going.
- A press while another goes on (a second finger) ends the one going on first; the view stopped in the middle of a drag (the clip view closed, another clip shown) gives it up. Done (2026-12-05): `settle` ends the gesture going on at each press; the controller's `destroy`, called as the primitive goes, gives it up; the clip view cancels the notes' gesture when it closes as when the clip shown changes, which the web, whose binding goes before its element, needs. Before, the clip view closed under a drag left the notes' gesture open.
- A step the notes refuse from the first one leaves no gesture open (`dragStep`). Done (2026-12-05).
- What goes on is read: `data-gesture` on the roll (`move`, `copy`, `resize`, `draw`, `paint`, `marquee`, `velocity`, `deviation`, `chance`, `levels`, `stretch`), and by an agent on the notes (`gesture`, while a person's drag holds them). Done (2026-12-05): the snapshot's `gesture`, `data-gesture` on the roll's parts, and a sequence's read says `gesture` (`"drag"` or `"draw"`) while a gesture holds it, whatever the sequence.

### 3. Navigation, the same in the three views
- Zoom across time: the clip's notes fit the roll's width; Ctrl or Cmd and the wheel, a pinch, `+` `-` zoom under the pointer; Shift and the wheel scroll through time; the grid follows the zoom (adaptive) and the snap with it, never finer than the notes' step. Done in React (`createTimeAxis`, `useTimeAxis`, the Timeline around the roll); Not yet in Vue and on the web, whose roll fits its width with a grid fixed at the notes' step.
- The rows' height: Alt and the wheel zoom the rows around the pointer; the roll opens on the clip's notes. Done in React (`createPitchAxis`, `usePitchAxis`), the opening in the three views (`openOnNotes`); Not yet: the rows' height in Vue and on the web.
- The transport's position across the clip's notes as it plays, in its source's time, as over its sound. Not yet, in the three views.
- An agent reads what the clip view shows of the notes (`shows`, in bars of the source, and the grid) and has `zoomIn`, `zoomOut`, `showAll` and `show`. Not yet.

### 4. The editor's tools
- Draw mode (`B`): a press draws a note, a drag paints notes along the time; in select mode a press selects and a drag draws a marquee. The primitive has both (`mode`, `drawStyle`); Not yet in the clip view, which only selects.
- Fold (only the rows that hold notes, or the scale's rows) and the clip's scale lit on the rows. The primitive has both (`folded`, `scale`); Not yet in the clip view.
- The grid: adaptive or fixed, triplets, the snap off, `mod` held for the fine drag. Done for the arrangement (`models/axis`, its grid menu); Not yet in the clip view.
- The chance lane beside the velocity lane, shown or hidden. The primitive has it; Not yet in the clip view.
- Each tool is the clip view's state (`mode`, `fold`, `scale`, `grid`, `lanes`), switched in its bar in the three views, read and switched by an agent. Not yet.

### 5. The commands
- The keys on the notes: copy, cut, paste at the position, duplicate after, quantize (`Q`, everything with nothing selected), delete, Left and Right by the step, with Shift the length, Up and Down by a semitone, with Shift an octave, `mod`+A. Done in the primitive. Delete and Backspace on the grid take the selection away, `mod`+A's or a marquee's, one step (2026-12-05): before, only a note with the focus took them, so `mod`+A then Delete did nothing.
- The commands of a menu: legato, reverse, invert, split at the position, chop, join, stretch by a factor, fit to the scale, humanize, a velocity ramp, mute, chance, time deleted, inserted or duplicated, find. Pure in `edits.ts`; Not yet bound to a key, a menu or an agent in the clip view.
- Every command is an action of the notes for an agent, on the selection or the notes it names, one step of undo each, read back. Not yet: the notes' agent has `add`, `move`, `resize`, `split`, `remove`, `set` and `select`.

### 6. Heard
- A key pressed, a note pressed, drawn or moved sounds through the instrument of the clip's track, let go when it ends (`onNoteOn`, `onNoteOff`); a preview switch turns it off. Not yet in the clip view; the bench plays the arrangement through its instruments.

### 7. The clip in the arrangement
- The clip's loop brace over the notes, moved and resized, its edges' keys, an agent's `loop`. Done.
- The clip's start and end, the stretch of its source it plays, marked over the notes and dragged as over its sound (`trim`), the notes outside drawn dimmer. Not yet: only the sound's editor marks them.
- An edit writes to the clip's own copy of its source, one step of undo, drawn on the clip while a drag goes on. Done.

### Not here
- MPE, the controllers' lanes in a clip (the arrangement's automation holds them), the notation view, the scale found from the notes.
