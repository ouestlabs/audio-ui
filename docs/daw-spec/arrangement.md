# Arrangement playback

The arrangement plays what is laid out on its tracks. Editing commands (split, consolidate, time selections) are in the editing chapter (phase 3); this one is what playback does with them.

### ARR-001 A clip plays where it lies
A clip that starts at a time on the arrangement plays its first frame at the frame nearest that time on the audio clock, and lasts its length to the frame.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "ARR-001"

### ARR-002 Deactivated clips are silent
A deactivated clip (key 0) stays on its track, drawn faded, and plays nothing.
Test: apps/www/src/registry/lib/models/player/playback.test.ts "plays nothing of a deactivated clip"

### ARR-003 A split is seamless
Splitting a clip anywhere changes nothing in what plays: the two pieces render the same frames as the clip did.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "ARR-003"

### ARR-004 Edits while playing
Adding, moving, trimming or removing a clip while playing changes what plays within one render quantum of the engine receiving it, without stopping or restarting playback.
A change of the loop while it plays carries on without a break (TRN-017).
Test: apps/daw/test/browser/run.ts "TRN-017"

### ARR-005 Files dropped on a track
Audio files dropped on an audio track become one clip each, laid one after the other from the time under the pointer (snapped to the grid when snapping is on). While a file is carried over the track, a line with that time shows where it would land. A clip takes its file's name, without the extension.
Status: partial: OBS-001 settles whether the reference lays several files after each other or on tracks of their own, and what a modifier key changes.
Test: apps/daw/test/browser/run.ts "ARR-005"

### ARR-006 Files dropped on the add-track button
Audio files dropped on the button that adds a track, at the head of the track headers, make one new audio track per file, named after it (without the extension), each holding its file as a clip from the start of the arrangement. Dropped on a track, a file lands at the time under the pointer (ARR-005).
Test: apps/daw/test/scores.test.ts "ARR-006"; apps/daw/test/browser/run.ts "ARR-006"

### ARR-007 What cannot be read
An AIFF, CAF or Apple Lossless file the browser cannot decode, as Chrome cannot, is read by a decoder of its format, at the project's sample rate. A file that is still not sound is left out, and the app says which.
Test: apps/www/src/registry/lib/engine/files/audio-decode.test.ts; apps/daw/test/browser/run.ts "ARR-007"

### ARR-008 Clips keep their recording
A clip names the recording it plays; splitting, duplicating or copying it keeps that name, so every piece plays the same recording.
Test: apps/www/src/registry/lib/models/clips/clips.test.ts "reverses a clip, and a cut of it keeps what each half plays"; apps/www/src/registry/lib/models/sources/sources.test.ts

### ARR-009 Tracks in a new project
A new project holds two MIDI tracks with a synth, then two audio tracks and two return tracks, the first with a reverb, the second with a delay, at 120 BPM in 4/4.
Status: partial: the reference's new set (OBS-013, version 10.1) matches in its tracks and their order. Its launch quantization starts at one bar.
Test: apps/daw/test/project.test.ts "ARR-009"

### ARR-010 Moving a track
A track moves up or down the arrangement by its grip, dragged or with Up and Down on it: a copy of its header follows the pointer, the track shows dimmed where it would land, the others aside, and the view scrolls at its edges. Escape puts it back. The return tracks stay under the tracks. One step of undo.
Test: apps/daw/test/browser/run.ts "ARR-010"

### ARR-011 A track's height
A track shares the height of the view with the others until its edge is dragged, or moved with Up and Down, from its least height to its greatest: it keeps that height, and the others share what is left. When they no longer fit, the view scrolls.
Test: apps/daw/test/browser/run.ts "ARR-011"

### ARR-012 Folding a track
A track folds to a strip by the caret in its header, or with U on the selected tracks; Option+U unfolds them all. What it holds still plays. Its lane and its clips stay inside the strip, each clip thin enough to show its name, so nothing lies over the track below.
Test: apps/daw/test/browser/run.ts "ARR-012"

### ARR-013 Automation
A shows or hides the automation of the selected tracks: lanes under each track, one a parameter, picked in the lane's menu, and as many as are asked for. A double-click adds a point, a drag moves one, and what is drawn is what plays. A parameter moved by hand stops following its line and plays the value it was moved to, the line drawn greyed, until "Re-enable automation", or until the line is drawn again.
Test: apps/www/src/registry/lib/models/automation/automation.test.ts; apps/daw/test/browser/run.ts "AUT-001"; apps/daw/test/browser/run.ts "AUT-003"; apps/daw/test/browser/run.ts "AUT-006"

### ARR-014 Selecting time
A drag across bare lanes selects a stretch of time, from the track it began on to the track under the pointer, on the grid when it snaps. Cmd+C and Cmd+X copy and cut it (the selected clips with no time selected), Cmd+V pastes at the cursor, Cmd+D puts it again right after itself and moves the selection onto the copy, Cmd+J makes one clip per track of it, Delete empties it. With Shift too, Cmd+X, Cmd+V, Cmd+D and Delete work on the time itself, on every track. Each is one step of undo. Cmd+Option+F makes fades from it. A press on bare lane, picking a clip or Escape lets go of it.
Test: apps/www/src/registry/lib/models/clips/clips.test.ts "duplicates a stretch of time over what follows"; apps/www/src/registry/lib/models/time-commands/time-commands.test.ts; apps/daw/test/browser/run.ts "ARR-014"

### ARR-015 Selecting clips with a rectangle
**Withdrawn**: there is no rectangle. Shift extends the time selected, through the tracks, and Cmd adds a clip to the ones selected.

### ARR-016 Locators
M puts a locator at the cursor, on the ruler. A press on one puts the cursor there. A double-click on it, Enter or F2 renames it, Delete takes it away. A drag moves it on the grid, or freely with Cmd held; focused, Left and Right move it by the grid. A move does not move the cursor, and is one step of undo. Option with the left and right arrows jumps to the next locator or clip edge, of the selected tracks or of every track.
Time inserted or taken out moves the locators with the clips: those inside the time taken out go with it, one at its very start too, and those after it move by its length. The loop comes along when time is taken out, a time inside it coming back to where the time taken out began (OBS-018).
Test: apps/www/src/registry/lib/models/markers/markers.test.ts; apps/www/src/registry/lib/models/time-commands/time-commands.test.ts; apps/daw/test/browser/run.ts "ARR-016"

### ARR-017 Time signatures
A double-click on the ruler opens a field for a change there: a signature (3/4) or a tempo. From a change on, the ruler and the position count bars in its signature. The arrows move a change to the bar line before or after, Enter opens its field, Delete takes it away. Each is one step of undo.
Test: apps/www/src/registry/lib/models/meter/meter.test.ts; apps/www/src/registry/lib/models/arrangement/meter-lane.test.ts; apps/daw/test/browser/run.ts "ARR-017"

### ARR-018 The cursor from the keyboard
When a key reaches the arrangement, not a control with arrows of its own: Left and Right move the cursor by the grid, Home goes to the start and End to the end of the arrangement, Page Up and Page Down to the clip edge before or after, Up and Down to the track above or below.
Test: apps/www/src/registry/lib/models/selection/selection.test.ts; apps/daw/test/browser/run.ts "ARR-018"

### ARR-019 Moving and copying clips
A clip dragged by its title moves along its track and to a track that takes what it holds: an audio clip an audio track, a MIDI clip a MIDI track, neither a return track nor a group. Over a track that does not take it, it stays on the last that did. Option copies it, the original staying where it was, and the rest of a selection follows a clip dragged up or down.
Test: apps/www/src/registry/lib/models/clips/clip-drag.test.ts; apps/daw/test/browser/run.ts "ARR-019"

### ARR-020 Consolidate
Cmd+J makes one clip per track of the time selected, one step of undo. A MIDI track's notes merge into it as they sound, their clip's loop and transposition played out, those of a deactivated clip deactivated: the clip shows them, and they take edits. A clip of notes a project saved in parts opens as one of its own notes. An audio track's clip plays the parts of the ones it takes in, each where it was: nothing is rendered, and the track sounds the same. It is named after the first clip it takes in, and keeps its colour, its scale and its swing.
Test: apps/www/src/registry/lib/models/clips/clips.test.ts "joins a stretch into one clip that plays its parts"; apps/www/test/registry/lib/arrangement/arrangement-session.test.ts "ARR-020"; apps/daw/test/browser/run.ts "ARR-020"

### ARR-021 A swipe stays in the workstation
A sideways swipe on a touchpad scrolls what is under it. At the end of a scroll, or over what does not scroll, nothing happens: the browser does not go back a page.
Test: apps/daw/test/browser/run.ts "ARR-021"

### ARR-022 One id per track
A new or duplicated track never takes the id of a track there is, whatever was removed before the project was loaded. A project saved with two tracks under one id comes back with the second under a new one, empty: the clips stay on the first.
Test: apps/daw/test/project.test.ts "every track has its own id"; apps/daw/test/browser/run.ts "ARR-022"

### ARR-023 The overview at any zoom
The bar under the tracks shows the stretch the view shows as a thumb, that share of the arrangement, at any zoom. Dragged, it follows the pointer and scrolls the view with it. The zoom has its keys (KEY-017, KEY-018) and the wheel with Cmd.
Deviation: no handle at the thumb's edges, which zoomed in the version before.
Test: apps/daw/test/browser/run.ts "ARR-023"

### ARR-024 A narrow range
A range keeps room for both handles, apart and inside it, however narrow the zoom would draw it: from twice that room it is as wide as it is long, and under that it stays wider. Dragged, its end handle stays under the pointer, and the range changes to match. In the clip view, a line along its bottom shows its true length against the ruler; the arrangement's loop does not draw it.
Test: apps/www/test/primitives/timeline-suite.ts; apps/daw/test/browser/run.ts "ARR-024"

### ARR-025 Room under the tracks
When the tracks leave room under the last one, it takes audio files and devices, as the Add track button does, one new track for each, from the start of the arrangement; when they fill the view, the Add track button, always there, takes them. A file let go anywhere that takes nothing is refused, and never opens in the browser.
Test: apps/daw/test/browser/run.ts "ARR-025"

### ARR-026 A file being read
From the moment a file is dropped until its clip is there, a pulsing outline says it is being read, named after it, or after how many files there are: at the time it lands on its track, its length not known yet, or in the room under the tracks and on the add-track button for a track of its own.
Test: apps/daw/test/browser/run.ts "ARR-026"

### ARR-027 A track's switches
A track's Solo, Mute and Arm are switches that hold their state, one group in its header: Tab reaches it once, and the arrows move between them. Pressed, Solo is blue and Mute amber, the same in the mixer; Arm is a light, lit red while the track is armed.
Test: apps/daw/test/browser/run.ts "ARR-027"; apps/daw/test/browser/run.ts "REC-001"

### ARR-028 Adding a track
The Add track button, under the tracks' headers, opens a menu of the tracks to add after the others: Audio track, MIDI track and Return track. A right-click on a header or under the tracks offers the same, after the track it was made on. A return goes after every track, and every track gets a send to it, off. The track added is selected, and is one step of undo.
To come: a sequencer track (#998).
Test: apps/www/src/registry/lib/models/tracks/tracks.test.ts "name a new return by the next letter free"; apps/daw/test/browser/run.ts "ARR-028"
