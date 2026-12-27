# Devices

The device chain of a track: effects in series, and an instrument on a MIDI track. Racks (chains in parallel) are phase 2.

### DEV-001 Order on an audio track
An audio track's chain is audio effects in series, processed left to right.
Test: apps/www/src/registry/lib/models/chain/chain.test.ts "places an instrument first"

### DEV-002 Order on a MIDI track
A MIDI track's chain is its instrument, then audio effects. An audio effect added to a MIDI track goes after its instrument; a MIDI track with no instrument makes no sound.
Status: partial: OBS-006 says what the reference does with a second instrument.
Test: apps/www/src/registry/lib/models/chain/chain.test.ts "places an instrument first"

### DEV-003 Adding a device
A double-click on a device in the browser, or Enter on it, adds it at the end of the selected track's chain; dropped, it goes where it is dropped: on a track's chain, on a track's lane (at the end of its chain), or on the add-track button (a track of its own). With no track selected it makes one: an audio track for an effect, a MIDI track for an instrument. A track the device makes is named after it. At the end of a track's chain, a + opens the browser while it is closed; open, it is beside the chain already, and the + is gone.
Status: partial: an instrument picked while an audio track is selected makes a MIDI track after it, and one dropped on an audio track is refused; OBS-014 and OBS-015 check both against the reference, and the name it gives such a track.
Test: apps/www/src/registry/lib/models/chain/chain.test.ts "add a device at rest"; apps/daw/test/browser/run.ts "DEV-003"

### DEV-004 Moving and removing
A device is moved by dragging its title bar: a label with its name follows the pointer, hiding nothing, the device shows dimmed where it would land, the others aside, and Escape puts it back. Dragged anywhere over a rack it goes in, and out of one the same way, keeping its automation. A device from the library drops the same way. The chain that would take it lights up, with a line where it lands, its end included; a rack does not go inside itself, and only an instrument rack takes an instrument. A press on its title bar, outside its buttons, selects it, and it is outlined: Backspace or Delete then removes it, in the chain, in a rack or in its window, and the device that takes its place is selected. A key pressed on one of its controls, or in a field, is that control's. Held down, the key removes one device. Each change is one step of undo.
Test: apps/www/src/registry/lib/models/chain/chain.test.ts "move, switch, set and remove a device"; apps/www/src/registry/lib/models/chain/chain.test.ts "DEV-004"; apps/daw/test/browser/run.ts "DEV-004"

### DEV-005 Bypass
A device switched off passes its input unchanged to the frame, and keeps the latency its settings declare (MIX-012).
Test: apps/www/test/registry/lib/devices/latency.test.ts (the latency); none yet for the switch (#999)

### DEV-006 Folding
The fold button of a device's title bar folds it to a narrow strip, and so does a double-click on the title bar outside its buttons: a press on it selects the device (DEV-004), a drag of it moves it. A click anywhere on the strip, outside its buttons, unfolds it; a drag of the strip moves the device and leaves it folded. The on square stays where it is, with the same shape. The strip has that square at the top, the device's name down it, and its arrow at the bottom. The fold button ends the title bar, after the button of its window (DEV-016), and is the device's stop for the keyboard: Left and Right move the device, Delete removes it, and a right-click offers the same.
Test: apps/daw/test/browser/run.ts "DEV-006"

### DEV-007 No gap in the sound
Adding, moving, bypassing or removing a device while playing does not stop the sound: the chain is rewired between two render quanta.
Test: none yet (#999)

### DEV-008 One face per device
A device looks the same in a chain, on its own and in its docs page: it is drawn by its own panel.
Test: apps/www/test/device-docs.test.ts

### DEV-010 Racks
A rack is a device that holds chains of devices side by side: the sound goes into every chain, through its devices in series, and the chains are summed. Each chain has its volume, pan, switch and solo, as a track does; a soloed chain silences the others. The effects picked on a chain are grouped into a rack, one chain of them, where the first was; a rack can also come from the library with one empty chain, and chains are added and removed. A device inside a rack is changed, switched off, moved and removed as on a track; a rack can hold racks. A drag of a chain's fader or of a macro is one step of undo.
In the DAW: Rack, at the end of the chain, puts an empty one there; a device dragged from the library into a chain of it goes there; the macros show from the Macros switch of its title bar and map from their menu, to the whole travel of the parameter. The devices lie flat in the device view, a hairline between each, the inside of a rack too. A track with no devices shows its whole view as the place to drop one, saying to drag one from the library or to start with a rack, with Rack under it; once it has devices, Rack follows the last of them. The library stays open on the left, so nothing in the device view opens it. A rack's chain has no scroll of its own: the rack is as wide as its devices, and the wheel over it moves the track's chain.
Test: apps/www/src/registry/lib/models/chain/chain.test.ts "group effects into a rack"; apps/daw/test/browser/run.ts "DEV-010 and DEV-012"; apps/daw/test/browser/run.ts "DEV-010: Rack, at the end of a track's chain, puts an empty rack there, one step of undo"

### DEV-011 A rack's delay
Chains that delay the sound differently meet on the same frame: each waits for the slowest. The rack delays the track by its slowest chain, which the track's delay compensation counts.
Test: none yet (#999)

### DEV-012 Macros
A rack has eight macros, each from 0 to 1. A parameter of any device inside the rack, a rack within it included, is mapped to a macro over a stretch of its travel: turning the macro from 0 to 1 moves the parameter across that stretch, along the parameter's own scale. Mapped again, the stretch changes; unmapped, the parameter plays as set.
Test: apps/www/src/registry/lib/models/chain/parameters.test.ts "AUT-002"; apps/daw/test/browser/run.ts "DEV-010 and DEV-012"

### DEV-013 Drum racks
A drum rack is an instrument of a MIDI track whose chains are pads. A note plays the pads that answer it, each once, as loud as its velocity, its own sound into its own devices, ringing for its decay whatever the note's length; a note no pad answers is silent. A pad plays a synthesized voice (kick, snare, hat) or a recording, pitched in semitones and cut to a decay. A new drum rack has a kick on C2, a snare on D2 and a hat on F#2. The face shows sixteen pads on a bank of the 128 notes, the first bank starting on C2; striking a pad plays it and picks it, showing its voice, tune, decay, mix and devices. A voice picked on an empty pad makes one; a recording dropped on a pad fills it and is kept with the project. The macros are a rack's. A drum rack does not go out to DAWproject.
Test: apps/www/src/registry/lib/models/chain/chain.test.ts "make a drum rack with its starting kit"; apps/www/src/registry/lib/models/chain/chain.test.ts "puts a pad's sound on"; apps/daw/test/browser/run.ts "DEV-013: a drum rack's pad plays when it is struck"; apps/daw/test/browser/run.ts "DEV-013: a recording dropped on an empty pad fills it"

### DEV-014 Instrument racks
An instrument rack is an instrument of a MIDI track whose chains each start with an instrument, then effects. A note plays every chain's instrument at once, in layers, through that chain's effects; a chain switched off or soloed away is silent. A new instrument rack has one empty chain; an instrument dragged into a chain goes at its head, in place of the one there was. An effect rack's chains and a drum rack take no instrument, and a chain takes no rack as its instrument. The macros are a rack's.
Test: apps/www/src/registry/lib/models/chain/chain.test.ts "adds a device into a rack's chain"; apps/daw/test/browser/run.ts "DEV-014"

### DEV-015 Zones
Each chain of an instrument rack plays a zone: a range of keys and a range of velocities, both ends in. A note plays the chains whose zone holds both its pitch and its velocity: chains split across the keyboard, or soft and hard layers. A new chain plays every key and every velocity. The rack's Zones switch shows each chain's two ranges, the keys by their names and the velocities from 0 to 127; a drag of one is one step of undo.
Test: apps/www/src/registry/lib/models/chain/chain.test.ts "puts a pad's sound on, moves a pad and keeps a zone in range"; apps/daw/test/browser/run.ts "DEV-015"

### DEV-016 A device's window
A device of a track, a rack with all it holds included, goes in its own window over the workstation, from a button of its title bar or a right-click: it stays in sight beside the clip, the mixer or the panel folded, while its track is the one shown. Its strip keeps its place in the chain, and a press on it, or on the window's button, puts the device back. The window is moved by the device's title bar, or by the arrow keys on that button, and the one pressed last is over the others. The windows and their places are kept with the view, past a reload; another project opens with none.
No device is ever cut off, squashed or scrolled up and down. One the panel is too short for shows as its strip, and a press opens it whole in its window; the panel tall enough again, it is back in the chain. A rack that a device just added makes too tall goes in its window at once. A window stays inside the page however it is resized, and a page smaller than the device draws it smaller, down to 60 % across: a rack wider than that slides sideways, as a chain does. A choice of this workstation: the reference docks its own devices and floats only plugins.
Test: apps/www/test/registry/shared/audio-ui/device-chain.test.tsx "windows"; apps/daw/test/browser/run.ts "DEV-016"
