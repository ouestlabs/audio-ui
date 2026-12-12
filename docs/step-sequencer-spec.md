# The step sequencer: rows that play anything, patterns, a length per row

Issue #926. The Drum machine block grows into a complete step sequencer, as finished as the arrangement and the piano roll. Rows are added, removed, renamed, duplicated and reordered. Each row plays a sample, a Drum Synth or an instrument of the library with its effects. Steps have their velocities, the pattern has a length and each row can have its own, and the pattern swings. There are several patterns. It plays on the audio clock, every change is a step of undo, and every action is an agent's too. It takes the Drum machine's place on the Sequencer page, and its pads stay, a pad per row.

## Decisions (2026-12-12)

1. It replaces the Drum machine block on the Sequencer page. The pads stay, as a way to play the rows.
2. A row plays anything: a sample, a Drum Synth, or an instrument with its effects. A row is a chain of a Drum Rack.
3. A length per row, up to 64 steps. The pattern has a length; a row can have its own, as long as the pattern's at most, and loops at its own pace, starting again with the pattern.
4. Several patterns, no song mode: a pattern is switched while it plays, duplicated and cleared.

## What it is made of

| Piece | What exists | What it gains |
| --- | --- | --- |
| Rows | `models/chain`: a Drum Rack's chains, each a pad (note, choke group, sound), a mix (gain, pan, mute, solo) and devices; `createDeviceChains` edits them on a track of `models/tracks`, one step of undo each | `duplicateChain` and `moveChain`, with their agent actions. The kit keeps its rack on a track of its own, so a kit is what a MIDI track of the arrangement holds |
| Steps | `models/sequence` of kind `steps`: a lane per row, a velocity per step; `stepGridOf`, `stepEdits` and `stepChange` turn it into the grid's value and back | the grid helpers read the lanes there are now (`lanes()`), not the spec's, so rows come and go |
| Lengths | the meter's length, 16 or 32 steps (`LENGTH` in `lib/drums/drum-machine`) | 1 to 64 steps, a row's own length, and each row's steps unfolded over the pattern for the player |
| Patterns | one sequence | a model of patterns: each one's name, length, rows' lengths and sequence, and the one shown |
| Sound | `createKitSound` (`lib/drums/drum-machine-sound`): a Drum Synth per pad, its pan, the rooms shared, the voices made on demand (#924) | `createDrumRackEngine` (`lib/drums/drum-rack`), which plays any chain (an instrument of the library, a pad's sample or synth voice, its effects and its mix), built on demand as the kit's sound is |
| Playback | `createStepPlayer` (`models/player/steps`) on the audio clock, the swing through `heardAt` | the unfolded steps, and a note off a step after each note on for an instrument row |
| Grid | the Sequencer primitive: rows of one length, the playhead on one column | rows of their own lengths: the cells past a row's end outside, each row's playhead on its own step |
| Pads | a Trigger of nine fixed pads (`PADS`) | its pads follow the rows |

What stays as it is: the transport bar, undo and redo, the MIDI toggle, the recording of the pads struck while it plays into the pattern, the swing, the velocity of the computer's keys, the beats and the kits to start from.

## Rules

As for the arrangement and the piano roll:

- Every gesture has its keys and its agent action, and every state a person sees, an agent reads.
- A change is one step of undo; a press and the paint it goes on into, a drag or a stroke is one gesture.
- The views take values and live sources and report changes, so the block works over an engine of the user's own. What moves every frame (the playhead, the meters) goes through a source.
- Each phase is tested without a browser (the models, and the engine on a stand-in context where it can be), in the primitive's shared suite where the primitive changes, and checked in the browser on the Sequencer page: tabbed through, at its widest and its narrowest, the first hit of a play heard whole (#942's measure).
- No product is named, in the docs, the interface or the code.

## Phases

### 1. Heard through the Drum Rack

- The block plays the kit's rack with `createDrumRackEngine` into the master bus: each chain's instrument, sample or synth voice, its effects, its mix and its choke group. Until the rows are the rack's (phase 2), the rack is made from the kit's pads and their sounds as they are set. `createKitSound` goes, from the Pad page's and the Sequencer page's previews too.
- The first hit is heard at once: the engine builds a chain the first time it plays, and the others an idle moment later, as the kit's sound does since #924. The arrangement's drum racks gain it too.
- A step plays its row's note at its velocity. An instrument row is let go a step later, and a stop or a jump takes back what is told (`release`).
- The chosen pad is metered after its mix, as it is now.
- The install grows with the device library, every device's engine: measured before and after (`block-drum-machine` copies 212 files today). A host can give the engine fewer devices through its `find`.
- Tested: a chain's instrument and its sample played on a stand-in context; the first hit measured on the page.
- Done (2026-12-12). `createKitSound` keeps its interface and plays through `createDrumRackEngine`, so the block and both previews are unchanged. Building the kit's nine chains at once took 18 to 23 ms on the main thread, its first chain alone 1 to 3: the engine builds a chain when it is first played or metered, a soloed one at once, the rest one an idle moment after an update, and `ready` builds them all. A stop closes each pad's gain at its first hit told after the stop, which its next hit opens again: before, the drum rack's engine let an instrument's hits told ahead of a stop play on. `chainOutput` meters a pad after its chain and its mix.
- Measured on the Pad page's block: the first sound 54 to 55 ms after the press (57 in production), its first beat whole, and 0.001 at the output 500 ms after a stop. The pads in the middle are 3 dB louder than before: the rack pans as the arrangement's racks do, where the kit's own sound used a stereo panner.
- The install: the rack's types (`AnyDeviceState`, `LibraryEngine`, `PlayableDevice`, `FindDevice`, and `playableDevice` to pair a device with its engine) moved from the device library to `rack`, which the library still exports them from. The kit's sound finds only its Drum Synth and its reverb by default, so the block copies 218 files (212 before; 338 with the whole library), and the Pad and Sequencer previews 193 and 194 (187 and 188).

### 2. Rows are a Drum Rack's chains

- The kit keeps its rows as a Drum Rack (the registry's kit, `drumKit`) on a track of its own (`createTracks` over an empty clip sequence), edited through `createDeviceChains`. The rows a person sees are the rack's chains, in its order.
- `createDeviceChains` gains `duplicateChain(track, rack, chain)` (the copy right after it, on the next free note, its devices with ids of their own) and `moveChain(track, rack, chain, to)`, each one step of undo and an agent action.
- The pattern's lanes follow the chains (`setLanes`): a row renamed keeps its steps, and a row removed takes its steps away in the same step of undo. `stepGridOf`, `stepEdits` and the names the agent reads come from `lanes()`.
- The chosen row's controls are its chain's: its instrument's state and its mix, set through the chains, and the engine follows the rack. The agent reaches them as it reaches the arrangement's chains.
- The Trigger's pads follow the rows, a pad per chain by its note, and so do the computer's keys.
- Tested: the two new chain verbs, the lanes following, an undo that brings back a removed row with its steps.
- Done (2026-12-12): `duplicateChain` and `moveChain`, and the step grid's rows read from `lanes()`.
- Done (2026-12-12). The kit's track holds a drum rack whose chains are the rows, edited through `chains` and kept by the kit's history. The pattern's lanes, the pads (`trigger.setPads`, new) and the row chosen (a choice whose options are the rows) follow them, and a row taken away takes its steps in the same step of undo. `controlsOf(id)` gives a row's instrument and pan as parameters kept on its chain: a knob's turn is one write at its end, so one step, and an undo moves the knob back. The kit's sound follows the rack (`followRows`, `setRack`), and the agent reaches the rows through the chains ("Rows").
- Checked in the browser on the Pad page: a row copied by the agent gets its pad, its lane and its panel, a pattern of that row alone is heard, and a tune set through the chains shows on the knob and goes back with Undo. Left for phase 3: the computer's keys strike the first nine pads only, and a fourth row of pads leaves the panel little room.
- Found on the way, and fixed apart (#946): since the site builds with the React Compiler, `useSequence` kept the grid it first computed, so a step added played and its cell stayed off. The block reads the rows through snapshots it subscribes to (`useSyncExternalStore`), never by calling a model while it renders.

### 3. Rows edited

- A row is added (a Drum Synth voice, an instrument of the library, or empty, to drop a sample on), removed, renamed (Enter keeps the name, Escape takes it back), duplicated, and moved by a drag of its name or with the keys the arrangement's tracks move with. Each is one step of undo.
- Each row's strip beside its steps: its name, which chooses it, mute, solo, volume and pan, and a menu for the rest.
- The chosen row's panel: its devices' own faces (the Drum Synth's, an instrument's, its effects), as the arrangement's track chain draws a pad's; a sample's tune and decay.
- A beat to start from fills the rows it names, by name, and leaves out the rest. A kit to start from puts the registry's rows back in its sound, the steps kept on the rows whose names stay.
- The agent: a Rows model ("Rows") over the chains, by row name: `add`, `remove`, `rename`, `duplicate`, `move`, `mix`, `sound`. It reads each row's name, note, sound and mix.

- Done (2026-12-12). `rowsEditor` ("Rows") edits the rows by name, each change one step of undo: `add` (a Drum Synth's voice or an instrument of the library, on the first note from C2 no row answers, named apart), `duplicate`, `move`, `rename`, `mix`, `sound` and `remove`. Each row's strip shows mute, solo, its volume and pan (folded where the block is narrow), its name, which chooses it (a double press or F2 names it in place, Alt with the arrows moves it), and a menu: rename, duplicate, move up and down, sound, remove. "Add row" picks a sound. The block knows the library's devices, so a row plays any instrument through its own panel; the pads go four to a row past nine, the computer's keys from Q to R, A to F and Z to V.
- Left for later: a row moved by a drag, a row's effects drawn with their own faces, and a kit chosen putting the registry's rows back (it sounds the Drum Synth rows there are).

### 4. Samples

- A sample dropped on a row's name or its pad, or picked with the row's Sample button, plays on that row, decoded by the engine's files module (`@/engine/files`). The recordings go with the kit, by id.
- A list of one-shots to pick from comes with #925, the demo sounds of audio.js.

- Done (2026-12-12). The kit keeps the recordings it is given (`recordings`), by id, for its rows to play; `rowsEditor.sample` has a row play one in place of its instrument, named after it, one step of undo, and `setSample` sets its tune and its decay. A file dropped on a row's strip or its pad, or picked with "Load sample…" in the row's menu, is decoded by `decodeAudioChannels` and played on that row; "From a file…" in "Add row" makes a row of it. The row chosen shows its recording's Tune and Decay. The kit's sound plays the recordings its pads name (`setRecordings`).
- Checked on the Pad page: a WAV dropped on the Rim row is heard when its pad is struck, its tune turned with the keys and undone, and a row made from a file.

### 5. Lengths

- The pattern is 1 to 64 steps long: a number field, with 16, 32, 48 and 64 at hand. A row has a length of its own, the pattern's at most, set from its strip's menu or by the agent. Shortening takes away the steps past the end in the same step of undo, as the pattern's length does now.
- A row loops at its own length and starts again with the pattern: the player reads each row's steps unfolded over the pattern.
- The primitive: a row shorter than the longest draws its cells past its end outside (`data-outside`: no press, no paint, no key, out of the tab order), and its playhead marks its own step, the pattern's step modulo its length. In React, Vue, Svelte and the custom elements, with the shared suite; the styled element shades the cells outside.
- Done (2026-12-12). `length` is a number of steps, 1 to 64, with `LENGTHS` (16, 32, 48, 64) at hand in the pattern's head beside its field. `rowsEditor.length` sets a row's own length (`ROW_LENGTHS` in its strip's menu), kept by row in `rowLengths` and carried by its lane (`Lane.steps`): a step past a row's end is refused, a row shortened loses its steps past its end in the same step of undo, a copy keeps its length, and a hit recorded lands on the step its row plays then. `unfoldSteps` plays each row round its own length. The Sequencer primitive marks a row's cells past its end `data-outside` and its own step as the playhead's, and the grid is as wide as its longest row (web adapters 0.1.28). Found on the way: the Transport primitive heard its player from the moment it was made, so an instance a render made and threw away kept the loop it started with and sent the transport back to the start at its end (a pattern of 32 steps looped after 16 in the page). It hears the player while its root is in the page now (`hear`).

### 6. Patterns

- Several patterns, each with its name, its length, its rows' lengths and its steps: added empty, duplicated, cleared, renamed and removed (one stays at least), each one step of undo.
- One pattern is shown and played. Showing another is no step of undo; while it plays, the new one goes on from the step the playhead is on, and the meter and the loop follow its length.
- The agent: a Patterns model ("Patterns"): `add`, `duplicate`, `clear`, `rename`, `remove`, `show`, `length` and `rowLength`. The pattern shown is its own sequence, as the pattern is now.
- Done (2026-12-12). `patterns` keeps every pattern (its name, length, rows' lengths and steps) and is what the kit's history tracks. The pattern shown stays the kit's `pattern`, `length` and `rowLengths`, so the grid, the sound, the recording and the agent's "Pattern" model are unchanged: each commit of theirs is written to it, and showing another loads it into them, a change told and not committed, so no step. An undo shows the pattern whose steps it takes back. "Patterns" gives the agent `add`, `duplicate`, `clear`, `rename`, `remove` and `show`; a pattern's length and its rows' lengths stay the Length parameter's and `Rows.length`, on the pattern shown, so the agent edits a pattern as a person does: shown first. A row taken away takes its steps from every pattern. The block's pattern bar: a button each (the arrows move between them, a double press or F2 names one in place), a button that adds one, and the menu of the one shown: rename, duplicate, clear, remove.

### 7. The block and the docs

- The block takes the Drum machine's place on the Sequencer page and the Pad page. Its name is settled then (`block-step-sequencer` proposed) and the old item removed: an installed copy keeps working.
- An entry page for each new lib and model; the Sequencer page's Headless section with rows of their own lengths; the skill's rules and the agent's actions.
- A performance pass: 16 rows of 64 steps playing at 60 fps (a trace, its style and layout measured together), and the first hit of a play whole.
- Done (2026-12-12). The block is `block-step-sequencer` (`BlockStepSequencer`), shown under Examples on the Sequencer page and the Pad page; `block-drum-machine` leaves the registry, and a copy installed from it keeps working. The libs keep their names (`drum-machine`, `drum-machine-sound`, `drum-rack`), each with its entry page. The Sequencer page says what a row shorter than the longest does in its usage, its options and its states; the skill's tables name the block, the lib's exports as they are now and what the agent edits (`rowsEditor`, `patterns`).
- Measured on the Pad page, 16 rows of 64 steps with half their steps on, playing: 60 fps at 1440 and at 390 px wide, no frame over 16.8 ms in 300. A frame takes 1.1 ms of style and layout together (style 1.08, layout 0.03) and 0.45 ms of script. Over a trace of 3 s, one style recalculation a frame, most of about 80 elements in 0.55 ms, and about 4.5 ms where a step changes; layout 10 ms in all, 0.4 ms at most.
- The first hit of a play is heard whole: at the output, the first play of the page peaks at 0.71 and the hits after it at 0.72, its first sound 44 ms after the press, a play after it 11 ms; 500 ms after a stop, nothing sounds.

## After #926 (#953)

- Done (2026-12-12). A row moves by a drag of its name, through `lib/sortable-drag`: the rows slide aside, its name follows the pointer, one step of undo. The effects on the row chosen show under its panel, each folded to its name and opened to its device's own face (`device-panels`), a turn of a knob one step of undo; the agent sets them with `Rows.effect`. A kit chosen puts the registry's rows back in its sound, and a row taken away takes its length in every pattern. The piano roll and the timeline follow a zoom source only while their root is in the page, as the transport hears its player since #950 (web adapters 0.1.29).
- What restyled every frame while it played: the cells' transition of `box-shadow`, which the ring of the step played animated on two cells a row at each step. Without it, with 16 rows of 64 steps playing, style and layout take 0.69 ms a frame instead of 1.11, paint 54 ms in 3 s instead of 231; what is left each frame is the meter and the seek, a few elements.
