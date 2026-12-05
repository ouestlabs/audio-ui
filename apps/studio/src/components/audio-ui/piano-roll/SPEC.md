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
- Zoom across time: the clip's notes fit the roll's width; Ctrl or Cmd and the wheel, a pinch, `+` `-` zoom under the pointer; Shift and the wheel scroll through time; the grid follows the zoom (adaptive) and the snap with it, never finer than the notes' step. Done (2026-12-05) in the three views: the clip view's own time axis (`clipView.notesAxis`, `createTimeAxis` with the keys' width as its header), fitted again when the clip view opens or shows another clip; the roll inside a Timeline in Vue and on the web as in React (its viewport, a strip on top for the loop's brace, the keys on the left), the lines of its grid the axis's (`lines`, at least 8 px apart) and its snap `snapStep(step)`. Before, Vue and the web fitted the roll to its width with a grid fixed at the notes' step.
- The rows' height: Alt and the wheel zoom the rows around the pointer; the roll opens on the clip's notes. Done (2026-12-05) in the three views: the clip view's pitch axis (`clipView.notesRows`, `zoomAround`), drawn as `--piano-roll-row-height` by `bindNoteRows`, which opens the roll on the clip's notes as `openOnNotes` did.
- The transport's position across the clip's notes as it plays, in its source's time, as over its sound. Done (2026-12-05) in the three views: a playhead in the roll's grid at the place in its source the clip plays (`clipPositionOf` over `sourcePlaceIn`: past the loop's end in the loop again, backwards from its end when reversed).
- An agent reads what the clip view shows of the notes and moves it. Done (2026-12-05): `Clip notes view` (`clipView.notesView`, a view with no look), `shown` in bars of the source, `show`, `showAll`, `zoomIn`, `zoomOut`, `scrollTo`, `zoomToSelection` and `zoomBack`. The grid is read with the clip view's grid, in phase 4.
- On the web, the keys beside the rows were blank on the arrangement page, the piano's element never defined there. Defined (2026-12-05).

### 4. The editor's tools
- Draw mode (`B`): a press draws a note, a drag paints notes along the time; in select mode a press selects and a drag draws a marquee. Done (2026-12-05) in the three views: Draw in the clip view's bar and `B` on the panel while it shows notes (`clipView.tools.mode`), the roll given `mode` and `drawStyle: "paint"`; what a press or a drag draws is one step of undo.
- Fold (only the rows that hold notes, or the scale's rows) and the clip's scale lit on the rows. Done (2026-12-05) in the three views: Fold in the bar (`fold`); the scale lit on the rows (`scale`: a root and one of the engine's scales, on or off, the last one kept to light again), its menu in the bar with its root and its name; folded with a scale lit, the scale's rows too (`folded: "scale"`). The scale is the clip view's, not each clip's.
- The grid: adaptive or fixed, triplets, the snap off, `mod` held for the fine drag. Done (2026-12-05) in the clip view: its own grid over its axis (`clipView.notesGrid`, `createGrid`), the arrangement's grid menu in its bar (`bindGrid`, with its own label, its button's classes and the time its keys are the notes'), Mod+1 to Mod+4 on the panel while it shows notes, the arrangement's grid left as it was; `mod` held for the fine drag is the primitive's. A note off the sixteenths (on a triplet, the snap off, `mod` held) is written where it is drawn (2026-12-05): before, the notes' sequence held every note to the grid of a sixteenth and refused the others, so with the triplets or the snap off a note drawn was lost; the grid pulls notes, and holds none.
- The chance lane beside the velocity lane, shown or hidden. Done (2026-12-05): the lanes shown under the notes (`lanes`, the velocities and the chances, in its Lanes menu), a strip for each in `PianoRollLanes` (stuck to the bottom of the viewport) in React, Vue (`chance`) and on the web (the `chance` attribute, the lanes drawn again when it changes).
- Each tool is the clip view's state (`mode`, `fold`, `scale`, `grid`, `lanes`), switched in its bar in the three views, read and switched by an agent. Done (2026-12-05): `Clip notes tools` (`mode`, `fold`, `scale`, `lane`, `createNoteTools`) and `Clip notes grid` (`set`, `narrower`, `wider`, `triplets`, `snap`), none of them a step of the history; the bar is drawn once with no framework (`bindNoteTools`), hidden while the clip view shows no notes.
- The bar in a narrow pane (asked: "should be responsive with three dot menu"). Done (2026-12-05) in the three views: while the head has no room for the tools beside the clip's name (144 px kept for it) and the Loop switch, they fold into a ⋯ menu (`More note tools`) that holds every one (Draw and its key, Fold, the scale's items, the lanes and the grid as submenus, each saying what is chosen), and unfold once it has; the row stays measured while folded (out of the flow, unseen, inert), so a longer scale's name folds it at once. The clip's name is cut short with an ellipsis, what follows it kept whole. Before, the name ran under the tools and the bar went past the panel's edge.
- Folded, the keys beside the rows are the rows' on the web too. Done (2026-12-05): the web roll drew its keys once, so folded rows kept the whole keyboard beside them (88 keys for 7 rows); its keys now follow the rows, the piano given their pitches as in React and Vue.

### 5. The commands
- The keys on the notes: copy, cut, paste at the position, duplicate after, quantize (`Q`, everything with nothing selected), delete, Left and Right by the step, with Shift the length, Up and Down by a semitone, with Shift an octave, `mod`+A. Done in the primitive. Delete and Backspace on the grid take the selection away, `mod`+A's or a marquee's, one step (2026-12-05): before, only a note with the focus took them, so `mod`+A then Delete did nothing. The arrows on the grid move or lengthen the selection as a note with the focus does, each key one step, nothing selected leaving them to the viewport's scroll (2026-12-05): before, `mod`+A then an arrow did nothing.
- A note keeps how likely it plays (`chance`), how far its velocity strays (`deviation`) and whether it is deactivated (`muted`), through the roll's edits and an agent's `set` (`chance`, `deviation`, `active`), read back, and is played so: a deactivated note never, a chance rolled and a velocity strayed each time round (`heardOnce`). Done (2026-12-05) in the three views. Before, the notes' sequence kept none of them, so the chance lane shown in phase 4 drew every note always played and a drag on it was lost.
- The commands of a menu: legato, reverse, invert, split at the position, chop, join, stretch by a factor, fit to the scale, humanize, a velocity ramp, mute, chance, time deleted, inserted or duplicated, find. Pure in `edits.ts`; Not yet in a menu of the clip view, nor bound to a key there.
- Every command is an action for an agent, on the notes it names, else the selection, else every note, one step of undo each, read back. Done (2026-12-05): `Clip notes commands` (`clipView.commands`, `createNoteCommands`, a model of its own beside the notes' sequence, which stays the same for every kind): `quantize` (to the grid shown, the snap on or off), `duplicate`, `legato` (the last notes reaching where the clip loops, else its source's end), `reverse`, `invert`, `join`, `split` (at a place, else where the transport is in the clip's source), `chop`, `stretch`, `fit` (the scale lit, else the last one), `humanize`, `ramp` (each end's own velocity unless asked), `activate` and `deactivate` (none said, the other way), `chance`, `deleteTime`, `insertTime` and `duplicateTime` (two places, else the time the notes named or selected cover), `find` (pitch classes, velocity, length, chance, active, in or out of the scale, every nth, inverted: the notes found selected). Copies and pieces are selected when the selection was asked for; a ramp or a humanize never takes a velocity down to 0, which the notes refuse, but to the quietest (1/127). Its read says what a command takes now (the notes selected or all, how many), the grid quantize puts them on, where a split cuts and the scale a fit uses.

### 6. Heard
- A key pressed, a note pressed, drawn or moved sounds through the instrument of the clip's track, let go when it ends (`onNoteOn`, `onNoteOff`); a preview switch turns it off. Not yet in the clip view; the bench plays the arrangement through its instruments.

### 7. The clip in the arrangement
- The clip's loop brace over the notes, moved and resized, its edges' keys, an agent's `loop`. Done. In Vue and on the web its shortest length is the notes' step again (2026-12-05): since the roll went into a Timeline it was the grid of the zoom, so its end could not come back under the whole source.
- The clip's start and end, the stretch of its source it plays, marked over the notes and dragged as over its sound (`trim`), the notes outside drawn dimmer. Not yet: only the sound's editor marks them.
- An edit writes to the clip's own copy of its source, one step of undo, drawn on the clip while a drag goes on. Done.

### Not here
- MPE, the controllers' lanes in a clip (the arrangement's automation holds them), the notation view, the scale found from the notes.
