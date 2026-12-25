# Automation

What moves by itself as the arrangement plays: a track's volume and pan, which the arrangement chapter covers (ARR-013), and from phase 3 any parameter of its devices.

### AUT-001 A device's parameter follows its envelope
A track's chooser lists its volume and pan, then every parameter of its devices, device by device, down its racks. A parameter picked shows its envelope over the lane, standing faint where the device has it until a point is moved. Playing, and in an export alike, the parameter is set to where its envelope stands every 25 ms, and the device smooths the step as it smooths any change.
Test: apps/www/src/registry/lib/models/chain/parameters.test.ts "AUT-001"; apps/daw/test/browser/run.ts "AUT-001"

### AUT-002 A rack's macros
A rack's eight macros are parameters of the rack: an envelope of a macro turns everything mapped to it, as turning it by hand does.
Test: apps/www/src/registry/lib/models/chain/parameters.test.ts "AUT-002"

### AUT-003 A parameter moved by hand
A device's parameter moved by hand, or a macro turned, stops following its envelope and plays as set, its envelope greyed, until Re-enable automation, or until its envelope is edited again: as a track's volume and pan do (ARR-013).
Test: apps/www/src/registry/lib/models/chain/parameters.test.ts "AUT-003"; apps/daw/test/browser/run.ts "AUT-003"

### AUT-004 Envelopes go with their devices
A device removed takes its envelopes, and those of the devices in its racks, with it. A track duplicated keeps its devices' envelopes on the copies of its devices.
Test: apps/www/src/registry/lib/models/chain/parameters.test.ts "AUT-004"

### AUT-005 Through DAWproject
A device's envelopes stay out of a `.dawproject` file, and its report says so by track; the volume and pan go out as before (PRJ-008).
Test: apps/daw/test/dawproject.test.ts "AUT-005"

### AUT-006 The controls move
As the arrangement plays, what an envelope moves moves on screen, untouched: a track's gain and pan in the mixer, a device's knobs, a rack's macros. Stopped, they show where the envelope stands at the cursor. A move of the envelope is not a move by hand: nothing is overridden, and turning another knob keeps only that knob's value.
Deviation: a device's controls follow each frame, its curve and what else its panel draws eight times a second.
Test: apps/www/src/registry/lib/models/automation/played.test.ts "AUT-006"; apps/daw/test/browser/run.ts "AUT-006"

### AUT-007 Written while it records
With the automation arm on, a parameter moved while a recording goes on writes its envelope where playback goes, over what was there, until it is let go. Held through a turn of the loop, it writes to the loop's end and on from its start, a step of undo each turn. Playback moved, what it writes ends where playback had come and goes on where it goes, the envelope between left as it was; a knob let go before the move writes nothing there. Playback stopped, it writes up to where it stopped.
Test: apps/www/src/registry/lib/models/automation/automation.test.ts "held as the loop turns, writes to its end"; apps/www/src/registry/lib/models/automation/automation.test.ts "the transport moved, ends its stretch where it had come"; apps/www/src/registry/lib/models/automation/automation.test.ts "a fader just moved, the transport moved"; apps/www/src/registry/lib/models/automation/automation.test.ts "the transport stopped, writes up to where it stopped"
