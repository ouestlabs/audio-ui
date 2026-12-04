# The timeline, as an arrangement

The spec is a DAW's arrangement view, as its manual describes it (the arrangement view, editing in it, its clips, its
fades, its time commands, its take lanes and its automation): what a timeline does when a song is laid out and edited
on it. The primitive is the interface (the tracks, the clips, the gestures, the keys, the ARIA, the agent) in React,
Vue and as custom elements; an audio clip is drawn by the waveform's painters, with its looks; what plays and what an
edit does to the sound are the engine's (`onEdit`): the timeline never changes a song, it says what was asked.

It follows the waveform's rules ([the waveform's SPEC](../waveform/SPEC.md)): every gesture has its keys and its agent
action, every state a person sees an agent reads, each piece is tested without a browser and looked at in React, Vue
and web on `/lab/arrangement`.

## Built on ui-sdk

The arrangement's gestures are the spec; the behaviors are ui-sdk's, so each one keeps the keyboard, the focus, the
touch, the announcements and the agent that ui-sdk gives it. No gesture is written by hand when ui-sdk has it:

| The arrangement does | ui-sdk's behavior |
|---|---|
| Clips on a track's lane, moved, their edges resized, with a grid to snap to | `createSpans` (a lane a track, a span a clip) |
| A time selection drawn on the lanes, through several tracks | `bindDrag`, as `createSpans` draws a span on one track only |
| The keys that move a clip or its edge, and delete it | `createSpans`'s `keydown` |
| Scroll while a drag is near an edge | `createAutoScroll` |
| Follow a pointer, with a threshold and Escape to cancel | `bindDrag` |
| Zoom under the pointer, pinch, `+` `-`, zoom to the selection | `createViewport`, held to the time axis |
| Reorder the tracks | `createReorder` |
| Undo and redo | `createUndoStack`, in the app |
| Name a clip, a track or a locator in place | `createInlineEdit` |
| The keys, named once and said by `aria-keyshortcuts` | `matchesShortcut` |
| Say what a gesture did, to a screen reader and an agent | `spansMessage`, and the primitive's `agent` surface |

What ui-sdk does not have, and the primitive writes: the ruler in bars and beats and in time, the adaptive grid and
its triplets, the time signature and tempo changes, snapping to clips' edges and to locators, fades and crossfades,
the time commands, the take lanes. Those are pure functions, tested without a browser.

What it keeps from today's core: the pure functions that hold (`clip.ts`, `grid.ts`, `fade-curve.ts`, `locators.ts`,
`scale.ts`, `layout.ts`) and their tests. The controllers written by hand over `bindDrag` (`clip-controller`,
`range-controller`, `track-controller`, `navigator-controller`, `position`) are replaced phase by phase; the navigator
(`navigator.ts`, `navigator-controller.ts`) goes for the waveform's scrollbar.

## What comes from the waveform

The waveform is finished and production ready: what the timeline shares with it is taken from it, not written again.

| From the waveform | In the timeline |
|---|---|
| The time ruler, its ticks and labels, the `grid` lines or paper | The time strip under the bars, the grid behind the lanes (phase 1) |
| `scrollbar`, `track-scrollbar` | The same parts, in place of the navigator (phase 1) |
| `edge-scroll` | A drag held at the window's edge scrolls it, faster further out (phases 2, 3) |
| `aim`: `mod` held for the fine drag, the distances, the snap points shown | The same over clips and selections (phases 2, 3) |
| A held press takes the caret, with a finger too | The insert marker (phase 2) |
| `selections`: Alt adds a range or a caret | Alt adds a clip or a time selection (phase 2) |
| `across`: a selection drawn from one track's row into another's | The time selection through several tracks (phase 2) |
| The edit model: a draft while it is made, `onEdit` when asked, the app making it and holding the undo | Every clip and time edit (phase 3 on) |
| `move`: Alt a copy, `mod` over, into another track, under the last into a new one | A clip dragged by its title bar (phase 3) |
| The clipboard: copy, cut, paste, crop, an audio file pasted from the system | Clips and time (phases 3, 5) |
| `length` modes, stretch, speed and trim | A clip's edge, stretch left to its editor (phase 3) |
| Fade handles and curves, a fade over every range selected | A clip's fades and crossfades (phase 4) |
| Alt on a caret opens silence, `I` with the keys | Insert time (phase 5) |
| `track-settings`: heights from the foot, mute, solo, lock, colour, rows that scroll | The tracks' headers and heights (phase 6) |
| The gain line: points put, dragged, taken off | An automation lane's breakpoints (phase 7) |
| `markers`: named places, an `M`, a strip over the rows | Locators, signature and tempo changes (phase 1) |
| `gl-waveform`, its looks, the spectrogram | An audio clip's content (phase 8) |
| The take painter (`paint-take`) | A take drawn as it comes (phase 9) |
| `audition` and `onScrub` | A clip heard as it is dragged, the moment under the marker as it is held (phase 3) |
| `guides`, the studio's script and its steps | An agent's edit marked, a step pointed at (phase 10) |
| `picture`, the readable position, the `Studio` and `Script` models | The arrangement's picture and models (phase 10) |

What stays the waveform's, the clip's editor: the levels ruler, the notes view and its pitch, the spectral boxes and
band edits, cues moved (warp). A double-click on a clip goes there.

## Phases

### 1. Navigation
- The ruler: bars and beats over the lanes, time under them, labels by a step that follows the zoom. Done: `bar-ticks` and `time-ticks`, over any lane, at the `signature` and `tempo` options, painted outside any render. The time is read across the tempo changes (below).
- The playhead the transport moves, a press on the ruler that seeks, the start marker where play begins again.
- Done: the window `range`, its agent actions (`setRange`, `showAll`, `zoomIn`, `zoomOut`, `scrollTo`), zoom through ui-sdk's `createViewport`, the waveform's scrollbar. Done: the wheel up and down the tracks and, with Shift, through time (`scrollWheel`); Z shows the clips selected and X the window before (`zoomToSelection`, `zoomBack`, agent actions too); the page turned when the position plays past the window's end or jumps out of it, even after a person scrolled away, never while scrubbing (pure `core/navigation.ts`). Z shows a time selection too, through the View.
- `zoomable`: the wheel scrolls through the tracks and, with Shift or sideways, through time; Ctrl or Cmd and the wheel, a pinch, `+` `-` zoom under the pointer; Z zooms to the selection, X back. A playing position that runs off the window turns the page.
- The scrollbar is the waveform's, the same parts and the same look: a thin bar under the tracks, as the waveform's is under the sound (`scrollbar`, `scroll-thumb`) that shows where the window is in the song, its thumb dragged, a press off it bringing the window there, its keys on an input; hidden while the whole song is shown. Beside the tracks, the waveform's `track-scrollbar` when they do not fit. Done: the part, hidden while they fit, the ruler and the time staying over the tracks as they scroll, and the track a key or an agent selects on brought into view. It takes the place of today's navigator, whose parts go.
- Fluid, by the room it has and not the window's: the track headers follow the width (`headerWidth`, `HEADER_CLASS`), from 220 px to 128. The transport bar gives up its seek and its time first, then folds the loop and the punch into its menu, then what the app put in it (`extra`, the tempo), which the menu opens as the same field.
- The loop brace on the ruler, moved and resized, switched on and off; punch in and out at its edges. Done: the transport's `punch` (`in`, `out`, given or toggled, an agent action, read as `punch`), Punch In and Punch Out beside Loop, the edge that punches drawn in the recording colour and wider (`data-punch-in`, `data-punch-out` on the region). Not yet: recording held to the punch (phase 9).
- Locators: set at the playhead, named, jumped to, the previous and the next. Done: a press on one or Space goes there, Alt or Ctrl with an arrow goes to the previous and the next (the waveform's keys), `M` puts one at the position, a double-click on the band on the grid (`bindLocators` in `models/arrangement/locators.ts`, over the three views); an agent has `goTo`, `next` and `previous` on the markers. The window comes to a marker out of it, through the page turned (above).
- Time signature and tempo changes, in their own strip of the ruler. Done: the primitive's `signatures` and `tempi` options, in quarter notes (the timeline's unit; a tempo counts quarter notes), the pure `core/meter.ts` (sections, places, bar lines, seconds), `bar-ticks` counting each signature's bars from its own first bar and `time-ticks` read through the tempi. The `Meter` model (`models/meter`), undone with the rest, names the places of the transport, the markers and the clips in its bars and runs the transport through its tempi; an agent has `signature`, `tempo`, `move`, `remove`. Its strip, one lane under the markers' (`bindMeterLane` in `models/arrangement/meter-lane.ts`, the same for the three views): a flat label per change, the start's signature and tempo first; a double-click opens a field where `7/8` puts a signature (on the bar line) and `90` a tempo; a drag or the arrows move one (a signature from bar line to bar line, among the bars without it; a tempo a beat, a bar with Shift); Delete takes one off; Enter names it again; a press goes there. Not yet: a signature cut mid-bar drawn as such, tempo ramps.
- An agent reads `position`, `range`, `loop`, `locators`, `signatures` and `tempi`, and has their actions. Done: the position, the loop, the punch and the tempo on the transport, the locators on the markers, `signatures` and `tempi` on the meter, and the window on the `View` model (`models/view`), read in the meter's bars (`shown`), with `show`, `showAll`, `zoomIn`, `zoomOut`, `scrollTo`, `zoomToSelection` and `zoomBack`. It moves the timeline through its `reveal` option and hears it through `onRangeChange` (`rangechange` on the web), in the three views. A person's Z and X go through it too (`bindViewKeys` in `models/arrangement/view-keys.ts`), so a person and an agent go back through the same windows.

### 2. Selection
- A press on a lane puts the insert marker there; a drag draws a time selection, through several tracks; Shift extends it.
- A press on a clip's title bar selects it; Shift or `mod` adds or takes one; a track's header selects its whole lane.
- Select all, clear, and the keys that move the insert marker by grid step and by clip.
- An agent reads `selection` (`{ range, tracks }`), `clips` selected and `marker`, and has `select`, `selectClips`, `selectAll`.
- Done: the `Selection` model (`models/selection`): the insert marker, a time selection through the tracks, or clips (the sequence's own), one in place of the other whoever selects. The stopped transport waits at the marker; playing, it plays on. An agent reads `marker`, `selection` (`{ range, tracks }`) and `clips`, and has `place`, `extendTo`, `select`, `selectClips`, `selectTrack`, `selectAll`, `clear`, `next` and `previous` (clip edges).
- Done: its gestures, the same for the three views (`bindSelection` in `models/arrangement/selection-gestures.ts`). A press on a lane, or on a clip under its title bar, puts the marker there; a drag selects through the tracks, scrolls at the window's edge, and Escape gives it up; Shift extends; Cmd or Ctrl leaves the grid; a track's header selects its lane. Focused, the marker moves by grid line (left, right), track (up, down), clip edge (Page Up, Page Down) and to the ends (Home, End), Shift extending; `mod+A` selects every clip, Escape puts the selection down.
- Not yet: Alt to add a second time selection, a held press with a finger, the selection's own edges dragged.

### 3. Clips
- A clip's title bar drags it, onto another track too; it covers what is under it, as the arrangement does. Alt or `mod` drags a copy.
- Its edges trim it; a looped clip's end draws its loops further.
- Split at the insert marker (`mod+E`), duplicate (`mod+D`), delete, consolidate the selection (`mod+J`), reverse, rename, colour, deactivate (`0`).
- The grid: fixed or adaptive, narrower and wider (`mod+1`, `mod+2`), triplets (`mod+3`), off (`mod+4`); Alt or `mod` held bypasses it; snapping to clips' edges and locators.
- `onEdit` says each as an edit, `{ type, clips, ... }`, an agent having the same as actions.
- Done: the `Clips` model (`models/clips`): `split`, `duplicate`, `remove`, `consolidate`, `reverse`, `rename`, `color`, `activate` and `deactivate`, each asked of the clips named, of the clips selected, or of the part of them the time selection holds, the clips cut at its ends. Each is one change of the sequence, one step of undo, that a guard can refuse, and is said to `onEdit`. A cut piece keeps what it plays (`pieceOf`), a reversed clip's too; a joined clip holds its `parts`. An agent has the same as actions, and reads a clip's colour, `active: false`, `reversed` and `joined`.
- Done: their keys and their menu, the same for the three views (`bindClips` in `models/arrangement/clip-gestures.ts`): `mod+E`, `mod+D`, `mod+J`, `R`, `0`, F2 and Delete on the lanes, a right-click on a lane or a clip opens them all with the colours, a double-click on a title bar names the clip in place. A clip focused and not selected is the one meant.
- Done: the grid, the `Grid` model (`models/grid`) over the time axis: adaptive or fixed (`set`), `narrower`, `wider`, `triplets`, `snap`, read as `division`, `step`, `triplets` and `snap`. Its button, over the track headers, says the step and opens all of it in a menu, with the keys `mod+1` to `mod+4` (`bindGrid` in `models/arrangement/grid-menu.ts`). Lines that would touch are drawn fewer. A drag is pulled to the edges of the clips it does not move and to the locators (`snapPointsOf`), a time selection too, and Cmd or Ctrl held leaves the grid. A clip is placed and cut anywhere: the grid pulls it and holds nothing.
- Done: clips selected are dragged together, by as much and through as many tracks, held by the song's ends and its tracks; Alt drags copies, then selected (`createClipHandlers` in `models/arrangement/clip-drag.ts`, the same for the three views). A press on one of several keeps them all; let go where it was, it selects that one.
- Not yet: a looped clip's end drawing its loops; the other clips of a group drawn on their new track while the drag goes on (they go there at the drop); the far edge of a reversed clip held to its source's length.

### 4. Fades and crossfades
- A clip's corners fade it in and out, its top a fade's shape; two clips that overlap crossfade.
- Create fades on the selection (`mod+Alt+F`), take them off.
- Done: a fade's handle is the waveform's, a flat square at the clip's top corner with its curve drawn in it (`data-shape`), dragged for the length and only clicked for the next curve (`reason: "click"`); the benches no longer draw the handle on the curve's middle.
- Done: crossfades (`models/sequence/crossfades.ts`): two clips that meet play on under each other, as far as their sources go, the later one keeping how long in `crossfade`. A fade's handle dragged or an edge trimmed moves both clips; a clip moved away leaves plain fades; a clip dropped over another still covers it.
- Done: `fade` and `unfade` on the `Clips` model, `mod+Alt+F` and `mod+Alt+Backspace`, in the clips' menu too: the edges the time selection goes over fade as far as it goes, the clips that meet in it crossfade, and clips selected take a sixteenth, or the `length` an agent gives. A fade's handle dragged, or clicked for the next curve, is every selected clip's.
- Not yet: the curve part taken out of the primitive.

### 5. Time commands
- Insert silence (`mod+I`), cut, copy, paste, duplicate and delete time (`mod+Shift+X`, `mod+Shift+C`, `mod+Shift+V`, `mod+Shift+D`, `mod+Shift+Delete`) over the time selection, through every track, as the arrangement's own time: the selection says where and how long. What follows moves with it, the clips, the markers, the signature and tempo changes and the loop, in one step of undo, and the arrangement is as much longer or shorter.
- The clipboard is one: `mod+C`, `mod+X` and `mod+V` copy, cut and paste clips (a cut leaves a gap, a paste goes over what is there at the insert marker), the time commands copy and paste time through it.
- Done: the arrangement's length is the meter's (`MeterValue.length`, `meter.length()`), which a time command changes and an undo puts back. Every model given the meter as its places reads it (`Places.length`): the sequence (`sequence.length()`, which `set` does not hold to, as an undo puts the clips back before the length), the markers, the selection, the view, the clips; the axis is told it (`setDuration`), and the three views and the transport bar read it from the meter.
- Done: the history makes the commits of several models one step (`history.batch`), and puts every model back, keeping no step, when the change answers `ok: false`. The loop's edges are in it (`loopOf(transport)`, moved back by `transport.moveLoop`, on or off as it is): a drag of them is one step, at its end (`onLoopCommit`, from the region's `onValueCommit`, `onRegionCommitted` in Vue, `regioncommit` on the web); switching the loop is none.
- Done: the `Time` model (`models/time-commands`): `insert`, `copy`, `cut`, `paste`, `duplicate` and `remove`, through every track, over the time selected, or the clips selected, or the places an agent gives. `insert` opens as long as the time selected, before it; with the insert marker alone, a bar of the signature it opens in. `paste` opens the copy's time where the selection starts and puts the copy in it, the state the meter was in going on after it; `duplicate` does it right after the time selected, without the clipboard. A clip that crosses an edge is cut there, a crossfade an edge falls in first made to meet there (`uncrossedAt`). The signature and the tempo that played after time taken out go on from where it was; a tempo brought to the start is the transport's, and is left out. Each is one step (`batch`), and a guard that refuses the clips' change leaves the meter, the markers and the loop as they were. `available()` says what can run now, which an agent reads with the end and the time selected. The pure part is `time-commands/shift.ts`.
- Done: the `Clipboard` model (`models/clipboard`): clips, or a stretch of time with its markers and meter changes, each from its start; an agent reads it, an undo does not take it back. `tracksFor` lands a copy of every track on its own tracks, any other with its first on the insert marker's track. `copy`, `cut` and `paste` on the `Clips` model use it: a cut leaves a gap, a paste goes over what is there and is trimmed at the end.
- Done: the keys and the menu, the same in the three views (`bindClips` in `models/arrangement/clip-gestures.ts`). Over a lane, the time keys (`timeShortcuts`) are matched before the clips' (`clipShortcuts`, `mod+C`, `mod+X` and `mod+V` among them), and both are said on the arrangement (`aria-keyshortcuts`). A lane's menu opens on Cut, Copy and Paste, then a Time menu: Insert silence, Cut time, Copy time, Paste time, Duplicate time and Delete time, each off while `available()` leaves it out, Paste off with nothing copied. The bench gives the clips the clipboard and the `Time` model the history's `batch`, and its agent reads both (`Clipboard`, `Time`). The Vue view keys its clips, markers and tracks: a clip put before another on its lane no longer stalls the page.
- Not yet: undo and redo by key, which stay the app's.

### 6. Tracks
- Heights dragged from a track's foot, folded and unfolded; reordered; mute, solo, arm and colour in its header.
- Take lanes: a track's takes under it, a range of one chosen into the track, as a comp.
- The tracks are a model's, `Tracks`: their order, their names, their colours, their heights, and whether each is folded, armed, muted or soloed; the sequence's lanes follow it, so a track renamed or moved keeps its clips. A track is added, duplicated with its clips and deleted with them, each in one step (its menu, Delete on its header, an agent; not `mod+T`, which the browser keeps). A clip with no colour of its own wears its track's. Solo and arm keep the track pressed alone, `mod` and a press adding it (`exclusive`, on unless told). The keys over the tracks selected: `U` folds and unfolds them (left and right on a header), `Alt+U` unfolds every track, `C` arms, `S` solos, `0` mutes, F2 names, Delete deletes, `mod+D` duplicates; `Alt` with `+` and `-` makes them taller and shorter, `H` fits every track in the height.
- Take lanes are lanes of their track, in the same sequence: shown and hidden (`mod+Alt+U`), inserted (`Shift+Alt+T`), duplicated, named and deleted, their clips edited as any. A time selection in a take and Enter put it into the track's lane, over what is there, as copies of their own; `mod+Up` and `mod+Down` put the take before or after in its place. What the track plays from a take is drawn in the track's colour in it, the rest paler. A take heard alone (`T`) waits for the sound.
- Done: the `Tracks` model (`models/tracks`): `add`, `duplicate`, `remove`, `rename`, `move`, `color`, `fold`, `mute`, `solo` and `arm`, over the tracks named, by name or id, or the tracks selected (those of the clips selected, else the ones the time selection runs through); `heard` says whether a track sounds. A name is a track's own; a copy is named `Drums 2`, a new track `Track 4`; one track stays at least. A duplicate or a delete is one step with its clips (`batch`), and a guard that refuses the clips' change leaves the tracks as they were. An agent has the same actions, `fold` and `unfold` taking every track when it names none, and reads each track's name, colour and switches and whether it is heard. The sequence's lanes are now its own state (`sequence.lanes()`, given by `setLanes`, told and not committed), which the clips, the time commands, the drags and the selection read; the selection keeps the tracks still there, in their order, else goes to the one in the place of the first.
- Done: the headers, the same in the three views (`bindTracks` in `models/arrangement/track-gestures.ts`, over `[data-track-action]` buttons and the name's `[data-track-label]` button, which takes the keys): the fold, the name, mute, solo and arm, under the name in a narrow arrangement. A press selects the track, Shift every track to it, `mod` one more or one less (`selection.toggleTrack`); the headers of the tracks selected are marked and their names pressed. The keys above go to the tracks selected, from a header, and `U`, `Alt+U`, `S` and `C` from a lane too; up and down go from name to name. A double-click on a name or F2 names it in place; a right-click opens the menu, whose items say what they would do (Unmute, Unfold). A track deleted gives the keys to the one in its place, one added or copied takes them. A folded track is its clips' title bars, its switches smaller, as far from its edges as from each other and on an open track's centres; the clips of one that is not heard are dim, and those with no colour of their own wear its colour.
- Done: the arrangement goes on under its last track when no track takes the height left (`data-under-tracks`): the headers' column, the grid and the playhead, down to the time. A press on that grid, or a drag from it, is on the last track; the column's menu inserts a track at the end. The corners of the headers' column are whole buttons: over it the grid's, under it Add track, which puts a track at the end and covers the scrollbar's row there too, so no piece of scrollbar shows under the headers.
- Done: the heights, the tracks' own (`height` on a track, in place of the `Layout` model), so a copy and an undo keep them. A track with none shares the room there is, never under 48 px (`TRACK_HEIGHT`). An edge dragged, or moved by its keys, takes the tracks selected with it when its track is one of them, and every track with Alt, a drag one step. `Alt` with `+` and `-`, from a header or a lane, is a step taller or shorter, matched by what the keys type (Alt types other characters on a Mac, and minus is not on the same key from a keyboard to the next); a folded track, the shortest there is, unfolds. `H` fits every track in the height, unfolding them when they all are folded, and pressed again gives back what it took; the headers' menus have it too. An agent has `resize` (px, or `"auto"`) and `fit`, and reads each `height`. A track added or copied out of sight is scrolled to.
- Done: the tracks reordered, the same in the three views (`bindTrackOrder` in `models/arrangement/track-order.ts`, over ui-sdk's `createReorder`). A header is dragged by anywhere but its buttons, the tracks selected with it when it is one of them: a copy of it follows the pointer, with how many it holds, the rows slide to the order the drop would give, the view scrolls near its top and its bottom, and Escape puts them back. `mod+Up` and `mod+Down` over a header, and Move up and Move down in its menu, move the tracks selected past the one beside, said to a screen reader. Each is one `move`, one step.
- Done: a clip dropped under the last track goes to a new one, and several clips to as many as they need, in one step with the tracks made (`createClipHandlers` given the tracks). While it is held there, the room under the tracks opens and their column says New track. The clip held is drawn in the lane the drop gives, at its height: the one at the pointer's height among the lanes that are seen, the nearest past them, so a clip held over the ruler is on the first track.
- Done: a clip's name stays in view, after the headers, while the clip's start is scrolled out, in CSS alone (`timeline-clip-title`, after `--timeline-header-width`).
- Done: right to left, the headers are on the right, and Left and Right are swapped on them; the time goes left to right.
- Done: the take lanes, a track's own (`takes` and `takesShown` on a track): lanes of the sequence under its own, hidden while they are not shown or the track is folded (`Lane.hidden`: `sequence.lanes()` gives the lanes shown, `lanes({ hidden: true })` every one, and a hidden lane is named still). A track deleted or copied takes its take lanes and their clips with it; a take lane selected counts as its track's. The `Takes` model (`models/takes`): `show`, `insert`, `duplicate`, `rename`, `move`, `remove`, `removeAll` (or the ones its track plays nothing from), `comp` and `swap`, each one step. What a track plays from a take (`played`) is where a clip of its lane plays one source at the same places as a clip of the take (`source` on a clip, else its name; the pure part is `takes/comp.ts`). A comp copies what is selected on take lanes, clips or time, or a stretch an agent names, into their tracks' lanes over what is there, a lower take lane's over a higher one's; a swap puts the take before or after in place over what is selected, passing over one with nothing there, a time selection on a take lane going with it. The time commands move and copy a hidden take lane's clips too; select all leaves them. An agent has the same actions, and reads each track's take lanes and what it plays from each.
- Done: the take lanes drawn, the same in the three views (`bindTakes` in `models/arrangement/take-gestures.ts`): a row each under its track (`data-take-of`), its name under the track's, its clips paler but where the track plays them, which is drawn over them in the track's colour (`data-take-played`). A button by the name of a track with take lanes shows and hides them, as `mod+Alt+U` and the track's menu do, which inserts one too (`Shift+Alt+T`); a folded track hides them. A press on a take lane's header selects its lane, and its name takes the keys: F2 names it, Delete deletes it, `mod+D` duplicates it, the copy taking the keys, `mod+Up` and `mod+Down` move it, Up and Down go to the lane beside, Left hides the take lanes and goes back to the track; a right-click opens its menu (Copy to track, Rename, Duplicate, Move up, Move down, Delete, Insert take lane, Hide take lanes, Delete unused take lanes, Delete all take lanes). Over the lanes, Enter copies what is selected on take lanes into their tracks, and `mod+Up` and `mod+Down` put the take before or after in place; the tracks' keys over a take lane or its header go to its track. A track dragged takes its take lanes with it. The bench's keys have three takes of their chords, the second the one played.
- Not yet: a take heard alone (`T`), which waits for the sound; take lanes resized; a comp by a press and a drag on a take; the edge between two pieces of a comp moved by its band's edge.

### 7. Automation
- A lane per parameter under its track: breakpoints put, dragged and taken off, a line drawn, curves; the waveform's gain line's gestures.

### 8. Clip content
- An audio clip drawn by the waveform's painters, with its looks; a MIDI clip's notes in small.
- A double-click opens a clip in its editor: the waveform for audio, the piano roll for MIDI.

### 9. Recording
- Recording into the armed tracks from the playhead, or between punch in and out; the take drawn as it comes, the waveform's take painter.

### 10. The agent
- A picture of the arrangement an agent reads, as the waveform's: each track's clips and loudness over the window.

### Not here
- The session's clip launcher, warping (the clip's editor, the waveform's), the mixer and devices.
