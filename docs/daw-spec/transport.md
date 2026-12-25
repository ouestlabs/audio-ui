# Transport

Starting, stopping and moving playback, and the loop. Times are positions on the arrangement, in seconds; the engine turns them into frames of the audio clock.

### TRN-001 Play and stop
Space starts playback at the start marker when stopped, and stops it when playing: the position goes back to the start marker, and the play button says Stop while it plays. Playback that reaches the arrangement's end (TRN-008) goes back there too.
Test: apps/www/src/registry/lib/models/transport/transport.test.ts "TRN-001 and TRN-002"; apps/daw/test/browser/run.ts "TRN-001"

### TRN-002 Continue
Shift+Space starts playback where it last stopped, instead of at the start marker.
Test: apps/www/src/registry/lib/models/transport/transport.test.ts "TRN-001 and TRN-002"; apps/daw/test/browser/run.ts "TRN-002"

### TRN-003 The start marker
A click in a lane moves the start marker (and the cursor) there without starting playback; while it plays, playback goes on, and the next play starts there. Home, or Fn+Left on a Mac keyboard, moves it to the start of the arrangement, and so does a second press of Stop while stopped.
Deviation: the play button is one button, Play then Stop, so it has no second press of Stop while stopped: the Back to the start button, Home's, does it.
Test: apps/www/src/registry/lib/models/transport/keys.test.ts; apps/daw/test/browser/run.ts "TRN-003"; apps/daw/test/browser/run.ts "ARR-018"

### TRN-004 Playing from the ruler
A click in the ruler starts playback from the point clicked. While playing, a click jumps there.
Status: partial: the reference waits for the next boundary of the global quantization (one bar by default) and keeps the beat; the jump is immediate until OBS-007 settles where it lands.
Test: apps/www/test/registry/lib/arrangement/arrangement-player.test.ts "TRN-004"; apps/www/test/browser/arrangement-player.check.ts "TRN-004"

### TRN-005 The loop
With the loop on, playback that reaches the loop's end goes on from its start: the frame after the last one of the loop is its first, with no gap and no overlap, whatever the loop's length in frames.
Test: apps/www/src/registry/lib/engine/playback/transport.test.ts "TRN-005"

### TRN-006 Starting past the loop
Playback started after the loop's end plays on and never loops. Started before its start, it plays into the loop and repeats it.
Test: apps/www/src/registry/lib/engine/playback/transport.test.ts "TRN-006"

### TRN-007 The loop from a selection
Cmd+L puts the loop around the time selection, or around the selected clips, and turns it on; with nothing selected it turns the loop on or off.
Test: apps/daw/test/browser/run.ts "TRN-007"

### TRN-008 The end of the arrangement
Playback stops at the end of the arrangement's length.
Deviation: the reference plays on past its last clip for as long as it is left running. The arrangement here has a length, which grows when a clip or a take is laid past it, in the same step of undo.
Test: apps/www/src/registry/lib/models/transport/transport.test.ts "at the arrangement's end"; apps/daw/test/browser/run.ts "TRN-008"

### TRN-009 What you see is what you hear
The playhead is drawn where the sound that leaves the speakers is: the position of the audio clock less the output latency.
Test: apps/www/src/registry/lib/engine/playback/transport.test.ts "TRN-009"

### TRN-010 No click on a jump
A stop or a jump fades the sound that was playing out over 2 ms instead of cutting it, and after a jump the sound at the new place fades in over the same 2 ms. A start from a stop does not fade in, so playing or rendering from a stop stays neutral (CLP-001), and the loop's own wrap is not faded: it is seamless when the material is (TRN-005).
Every note told ahead at the old place is taken back (MID-005), and a note held at the new place plays on from there (MID-003).
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "TRN-010"; apps/www/test/browser/instrument-release.check.ts "MID-005"

### TRN-011 Tails ring on
Stopping stops the clips and the notes; what effects are still sounding (a reverb, a delay) rings on.
Test: none yet (#999)

### TRN-012 Tempo while playing
A change of tempo during playback keeps the bar and beat the playhead is on.
Test: apps/www/src/registry/lib/engine/playback/transport.test.ts "TRN-012"

### TRN-013 Position readout
The position reads in bars, beats and sixteenths, from 1.
Test: apps/www/src/registry/lib/models/meter/meter.test.ts "names the bars through a change"; apps/daw/test/browser/run.ts "TRN-001"

### TRN-014 Follow
With Follow on, the view scrolls to keep the playhead in sight: once the playhead leaves the window, the window turns to put it near its start. It pauses on an edit or a scroll by hand, and comes back when playback starts or stops. Follow is on in a new session of the workstation, switched in the View menu or with Ctrl+Shift+F.
Test: apps/www/src/registry/lib/models/view/follow.test.ts "TRN-014"; apps/daw/test/browser/run.ts "TRN-014"

### TRN-016 Metronome
With the metronome on, a click sounds on each beat of the signature in force, the first of a bar higher, in time with the sound, and through a loop. Turning it on or off while playing takes effect at the next click. An export has none.
Test: apps/www/src/registry/lib/engine/time/metronome-clicks.test.ts; apps/www/src/registry/lib/models/player/playback.test.ts "clicks each beat of the signature it is in"; apps/daw/test/browser/run.ts "TRN-016"

### TRN-017 The loop changed while it plays
Moving the loop's edges, switching it on or off, and switching the metronome, the count-in, the punch or the automation arm while it plays change nothing of what sounds: no fade, the notes held stay held, and what was scheduled ahead is scheduled again only from the frame where the new loop takes another way. A loop whose end is dragged before the playhead lets playback play on past it (TRN-006).
Test: apps/www/src/registry/lib/engine/playback/transport.test.ts "TRN-017"; apps/daw/test/browser/run.ts "TRN-017"

### TRN-015 Start on time
Every track starts on the same frame: a play is scheduled a little ahead (the start latency, PRF-003) so each part of the engine has heard of it before its first frame.
Test: apps/www/src/registry/lib/engine/playback/transport.test.ts "TRN-015"
