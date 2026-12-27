# MIDI playback

How the notes of MIDI clips reach the instruments. Editing notes is the piano roll's, already in the registry; this chapter is what playback does with them.

### MID-001 Notes go to the track's instrument
Each MIDI track plays its notes through the instrument of its device chain. A MIDI track with no instrument plays nothing.
Test: apps/daw/test/browser/run.ts "REC-002"

### MID-007 The roll's keyboard
The keys down the side of the piano roll are black and white, and a pressed key takes the accent color, the pointer still over it.
Test: apps/www/test/style-rules.test.ts; apps/daw/test/browser/run.ts "MID-007"

### MID-008 MIDI files and scores dropped
A MIDI file, or a MusicXML score (`.musicxml`, `.xml`, or compressed as `.mxl`), dropped on the button that adds a track makes a MIDI track for each part, named after it (after its file, when it has one part), with the instrument nearest its General MIDI program: a drum rack for channel 10, the Pocket Synth for a part with no program. Its notes make a clip from the start of the arrangement, in beats at the arrangement's tempo, so they sit on its grid, and the clip lasts whole bars. Dropped on a MIDI track, each file is one clip of all its parts, at the time under the pointer, one after the other. Dropped on an audio track, nothing is laid, and a notice says it goes on a MIDI track. MIDI files are read by `@audio/midi-parse`, scores by `@audio/musicxml`.
Test: apps/daw/test/scores.test.ts "MID-008"; apps/daw/test/browser/run.ts "MID-008"

### MID-009 Importing from the menu
Import MIDI or MusicXML…, in the project's menu, takes one or more files and lays them as on the button that adds a track, from the cursor.
Test: apps/daw/test/browser/run.ts "MID-009"

### MID-002 On time
A note starts at the frame of the audio clock where it lies on the arrangement, and ends at the frame of its end, scheduled ahead on the same transport as the audio clips (TRN-015), so a note and an audio clip that start together start on the same frame.
Test: apps/www/src/registry/lib/engine/playback/transport.test.ts "MID-002"

### MID-003 Chase
Playback started inside a note, after a count-in too, plays that note from there to its end.
A drum, struck before, is not struck again.
Test: apps/www/src/registry/lib/models/player/playback.test.ts "a play started inside a note"; apps/www/test/registry/lib/arrangement/arrangement-player.test.ts "a note held where"; apps/daw/test/browser/run.ts "MID-003"

### MID-004 Notes that do not play
A muted note, or one of a deactivated clip, plays nothing. A note's chance is rolled once per pass, and its velocity strays by its deviation.
Test: apps/www/src/registry/lib/models/player/playback.test.ts "plays no deactivated note"; apps/www/src/registry/lib/models/player/playback.test.ts "puts each clip's notes where it is"

### MID-005 Stop and jump release the notes
A stop or a jump ends every sounding note at once, through its instrument's release, and takes back the notes told ahead that have not begun.
Test: apps/www/test/browser/instrument-release.check.ts "MID-005"; apps/www/src/registry/lib/engine/device/voices.test.ts

### MID-006 Looped MIDI clips
A looped MIDI clip plays the notes of its loop on every pass, each pass on the arrangement's frames.
Test: apps/www/src/registry/lib/models/sources/sources.test.ts "past its loop's end plays the loop again and again"

### MID-010 A clip's scale
A MIDI clip's Scale menu, in the bar over its notes, picks a root and a scale and turns it on: on, the roll marks the scale's rows and Fold keeps those rows as well as the ones with notes. Its menu offers the three keys the song is likeliest in, read from every MIDI clip but the drums' and from the sound of every audio clip, moved by its transposition: one picked sets the scale and turns it on. The clip keeps its scale, lit again each time it is shown and kept with the project, and a consolidated clip takes the first one's. Off, the clip has none: turned on again, it lights the last scale picked. On, the scale's rows are clear and the others shaded, in place of the black keys, and the root's rows carry an edge in the accent color, so a scale shows even in C major, whose rows are the white keys. Each pick is one step of undo, and undo leaves the clip open. A drum clip has no Scale menu.
Deviation: the reference keeps one scale for the whole song beside each clip's; here it is the clip's alone, and the key is offered, not set. A scale turned off is not kept on the clip.
Test: apps/www/src/registry/lib/engine/pitch/key.test.ts; apps/www/src/registry/lib/models/clip-view/clip-view.test.ts "lights the scale"; apps/daw/test/browser/run.ts "MID-010"

### MID-011 Editing in the scale
With a clip's scale on, Up and Down in Notes > Pitch move the selected notes, or every note, by steps of the scale: from E in D minor, Up goes to F, and a note out of the scale goes to the next one in it. Off, they move a semitone. Octave up and Octave down stay octaves. Fit to scale, in the same menu, moves the notes out of the scale onto its nearest pitch, the lower of two as near; it is off while the scale is. One step of undo each.
Test: apps/www/test/primitives/piano-roll-edits.test.ts "stepping notes"; apps/www/src/registry/lib/models/clip-view/commands.test.ts "MID-011"; apps/daw/test/browser/run.ts "MID-011"

### MID-012 A clip's swing
A MIDI clip's Swing, in the bar over its notes, from 0 to 100%, plays the notes on the off-beats late, by up to a third of a step at 100%, as in a triplet; the menu beside it swings sixteenths, the default, or eighths. The notes stay where they are written: only what plays moves, on the song's grid, and a note's end moves with it, so no two notes change places. It is heard in the arrangement and in an export, kept with the project, and a consolidated clip takes the first one's. Each change is one step of undo. A clip of sound has no swing.
Test: apps/www/src/registry/lib/models/player/playback.test.ts "swung"; apps/www/src/registry/lib/models/clips/clips.test.ts "MID-012"; apps/daw/test/browser/run.ts "MID-010"


### MID-013 A sequencer track
A sequencer track, from Add track, the Track menu or its key (Ctrl+Alt+Shift+T), holds a drum rack of a whole kit and has a channel in the mixer. Insert MIDI clip (Cmd+Shift+M, or the clips' menu) over the time selected on it makes a clip that plays a new pattern, "Pattern n", a bar long and looped across the clip; on a MIDI track it makes an empty clip of notes. The clip view shows a sequencer clip's pattern as steps: a row per pad of the drum rack, each step fainter the softer it plays, the velocities of the channel picked under its row, the step playing marked. Beside each row its channel: mute, solo, volume, pan and name, which set the pad's chain, and a menu to rename it, copy it with its steps, move it, give it a length of its own (it loops at that length) or remove it; Add channel puts a new pad on the next free note. The bar's Pattern menu switches the clip to another pattern of its track, makes a new empty one, gives the clip one of its own when others play the same, and sets how many steps it lasts (16 to 64); Swing is the clip's (MID-012). An edit of a pattern is heard in every clip that plays it. Each stroke across the steps or the velocities is one step of undo. Patterns are notes: they are played, exported, kept with the project and written to a DAWproject as notes; an agent sets a row's steps, its length and the pattern's.
Test: apps/www/src/registry/lib/models/sources/pattern.test.ts; apps/www/src/registry/lib/models/arrangement/clip-steps.test.ts; apps/daw/test/browser/run.ts "MID-013"

### MID-014 A clip by a double-click
A double-click on a bare lane of a MIDI track makes an empty clip there, over the bar under the pointer, and selects it; on a sequencer track the clip plays a new pattern. Beside another clip it takes the room there is, and covers none. One step of undo. A double-click on an audio track, a return track or a group makes nothing, and on a clip it opens it, as a click does (MIX-018).
Test: apps/www/src/registry/lib/models/arrangement/clip-steps.test.ts "insertNoteClipAt"; apps/daw/test/browser/run.ts "MID-014"
