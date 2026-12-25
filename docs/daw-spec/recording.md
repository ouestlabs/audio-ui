# Recording

How sound and notes played into the DAW become clips of the arrangement. There is no session view: everything here records into the arrangement.

### REC-001 Arm
Each audio and MIDI track has an Arm button. Arming a track disarms the others, unless Cmd / Ctrl is held; arming selects the track. A group or return track cannot be armed.
Test: apps/www/src/registry/lib/models/tracks/tracks.test.ts "solo and arm one track alone"; apps/daw/test/browser/run.ts "REC-001"

### REC-002 Inputs
An audio track records from the audio input picked in Record's menu (Default until another is), in stereo, or in mono from its first channel when the input has one. A MIDI track records from every MIDI input the browser offers, and, with Computer keyboard on, from the computer's keys: the middle row from A plays the white keys from middle C and the row above the black ones, by where the keys sit; Z and X move an octave, C and V the velocity. While it plays notes, those keys are not shortcuts.
Deviation: one audio input for every armed audio track, picked in the settings, not one a track; Computer keyboard is switched there too.
Test: apps/daw/test/computer-keys.test.ts "REC-002"; apps/daw/test/browser/run.ts "REC-002"

### REC-003 Monitoring
An armed MIDI track plays what comes in on its instrument, through its devices. With Monitor input on, in the settings beside the input, an armed audio track plays its input through its devices and strip, stopped or playing; off, the default, it records without playing it.
Deviation: the reference monitors an armed audio track by default; through a laptop's speakers a microphone would feed back, so here monitoring is asked for, for headphones, and is off again as the workstation opens. One switch for every armed audio track, not one a track; the clips under it on an armed track play too.
Test: apps/www/test/registry/lib/input/input-monitor.test.ts "REC-003"; apps/www/test/browser/arrangement-player.check.ts "REC-003"; apps/daw/test/browser/run.ts "REC-003"

### REC-004 Record
The Record button (F9) starts playback, from the cursor, and records on every armed track; pressed again, or Stop, ends the take. With no track armed it records nothing and plays. Space ends a take too, whatever has the focus, the Record button just pressed included; the next Space plays what was recorded and records nothing.
Test: apps/daw/test/browser/run.ts "REC-004"

### REC-005 Count-in
With the count-in on, the metronome counts one, two or four bars before the cursor, picked in the transport's menu, and the take starts at the cursor. The transport counts it back in negative beats, -1.1 to -1.4 for one bar, then shows playback. The first count-in waits for the audio to be ready, as a play does, so its clicks are even; the cursor, the loop or the tempo changed while it counts, playback starts from there, on the beat counted.
Test: apps/www/test/registry/lib/arrangement/arrangement-player.test.ts "a count-in waits for it too"; apps/www/test/registry/lib/arrangement/arrangement-player.test.ts "a seek has that play start there, on the same beat"; apps/www/test/browser/arrangement-player.check.ts "REC-005"; apps/www/src/registry/lib/models/recording/recording.test.ts "counts in, then records from the count's end"; apps/daw/test/browser/run.ts "REC-005: with the count-in on, the transport counts back from a bar before, and the take starts at the cursor"; apps/daw/test/browser/run.ts "REC-005: two bars picked in the transport's menu switch the count-in on, and it counts back from two bars before"

### REC-006 Punch
With the loop on, each turn of it is a take of its own, on a take lane, the track playing the last. Punch in starts a take at the loop's start, playback starting before it as a pre-roll, and punch out ends it at the loop's end, playback going on.
Test: apps/www/src/registry/lib/models/recording/recording.test.ts "with punch in waits for the loop's start"; apps/www/src/registry/lib/models/recording/recording.test.ts "makes a take of each turn of the loop"

### REC-007 An audio take
An audio take becomes one clip from where it started to where it stopped, on a take lane of its track and over the clips under it on the track, which are cut away there. Its recording is saved with the project, as a dropped file's is.
Test: apps/www/src/registry/lib/models/recording/recording.test.ts "records from the position into each armed audio track"; apps/daw/test/browser/run.ts "REC-004"

### REC-008 Latency
An audio take is moved earlier by the input's latency plus the output's, as the browser reports them, so what was played lines up with what was heard while playing it.
Test: apps/www/src/registry/lib/models/recording/recording.test.ts "places a take as early as its input's latency says"

### REC-009 A MIDI take
A MIDI take becomes one clip of the notes played, each where and as long as it was held, with its velocity. With MIDI overdub on (in Edit), the notes played over a MIDI clip go into it, added to its notes, and those over no clip make a take there, covering no clip. Record quantization (in Edit) starts each note on its grid, 1/4 to 1/32, as long as it was held. Both are kept in the settings.
Test: apps/www/src/registry/lib/models/recording/recording.test.ts "records the notes played into each armed MIDI track"; apps/www/src/registry/lib/models/recording/recording.test.ts "REC-009"; apps/daw/test/browser/run.ts "REC-002"; apps/daw/test/browser/run.ts "REC-009"

### REC-010 Undo
One undo takes a whole take away, with the clips it cut; one redo brings it back.
Test: apps/daw/test/browser/run.ts "REC-004"

### REC-011 A take drawn as it records
While a take records, each of its tracks shows it as a red clip from where it started to the playhead, growing as playback moves, an audio take's sound drawn as it comes in.
Deviation: no capture of what was played while not recording.
Test: apps/daw/test/browser/run.ts "REC-004"

### REC-012 The transport changed while recording
A take is laid where playback was. The cursor moved while a take records ends that take where playback had come, and starts another where it goes, a step of undo each; a key held is split there. The loop switched on, off or moved, and the punch, end the take going on where they now say. The tempo changed, the take goes through the change, its beats the song's. Moved while the input starts, or while a count-in goes on, the take starts where playback goes, and what was at the first place stays. Stopped by Space, a MIDI take is kept as an audio one is.
Test: apps/www/src/registry/lib/models/recording/recording.test.ts "recording while the transport is moved, or its loop or its tempo changed"; apps/www/src/registry/lib/models/recording/recording.test.ts "stopped with a transport that goes back to its start marker, keeps the notes"
