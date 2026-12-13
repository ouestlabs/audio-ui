# The audio editor: the script at the center

Issue #927. The audio editor keeps its sound as a list of edits, each of which writes a call of an audio.js script; the code it shows is a view of that script, read only. It becomes what audio.js's own editor is: the script is the document. Every edit, made on the waveform, from the list of edits, from the status bar's menus or by the agent, rewrites the script's text, and the sound is what that text makes. Undo steps back through the script's states. There is no second model of the edits to keep in step with it. The code is a panel beside the waveform: the same text, edited with completions, and the editor follows it.

## Decisions (2026-12-12)

1. The script is the document. Nothing beside it holds the edits: the waveform's marks, the words of each step, the markers and the takes are read from it.
2. The code is a panel beside the waveform, opened by the code button of the bar, under the waveform where the editor is narrow. It is the document itself, not a copy of it.
3. CodeMirror 6, its packages loaded as one module at the first gesture on the code. Until then the code is the static highlighted text, on the server too.
4. The sound follows the text a moment after typing stops, about 300 ms; a slider or a gesture runs at once. A script that does not read keeps the last sound that worked, its error on its line and under the code.
5. Completions: the calls after a dot, by kind, each with what it does and its settings; the files in `audio('…')`.
6. Nothing in the script runs as JavaScript. The engine's reader reads it into audio.js's calls and the engine makes them, as now.

## The reference

audio.js's editor (its `app/` folder: `README.md`, `code.js`, `editor/edits.js`, `editor/run.js`, `editor/chain.js`, `stack.js`, `script.js`) holds the script as its document:

- The script is read as a syntax tree, with where each statement, call and argument stands. Every act is a change of its text, `{ from, to, insert }`: a call added at the end of the chain edited, an argument rewritten in place, a step taken away, moved, turned off or grouped.
- A step turned off is its call commented out where it stands (`// .fade(0.5)` on a line of its own, `/* .fade(0.5) */` within one): it stays in the chain, and a setting set on it goes into its comment. A group is a comment with its name over its calls, indented under it: a recipe is one.
- Markers are steps, `.mark(2.5, 'verse')` and `.mark({ at: 1, d: 2 }, 'intro')`. A take is a file written in its place, `write(audio('take.wav'), { at: 2 })`; several takes of one place stand side by side, one heard, the others turned off.
- Tracks are statements, a sound each, heard together (`let voice = audio('voice.wav')…`); a last statement can mix them into a master with steps of its own.
- The history is the script after each step, named by what changed. Typing until a pause is one step; a slider's live moves never reach it; each step keeps what was selected before and after it, which undo and redo bring back. What is selected is the page's, not the script's.
- A change is run a moment later; a newer run replaces one still waiting. The engine keeps what each step made, so a change renders from the first step it changes.
- The code is CodeMirror, loaded once the code is reached for; before, the text is drawn with the same colours, so nothing moves when it comes. Completions list the calls by kind with what each does and its settings, a plugin's from its manifest, and the files inside the strings. A step that failed is marked with its error.

## What it is made of

| Piece | What exists | What it becomes |
| --- | --- | --- |
| Reader | `readScript` (`lib/engine/sound/script.ts`): one sound or several (`const a = audio(…)`), calls with numbers, texts, lists, objects and sounds; `//` comments skipped; no place kept | It keeps where each statement, call and argument stands, reads a call commented out as a step turned off and a group's comment as a group, and reads `/* */`. It stays the only reader of the script |
| Document | the opened script (`opened.script`) and the edits (`createEdits` in `lib/editing/audio-editor.ts`), a step of `createModelHistory` each, written by `edited()` | A script document (`lib/editing/`): its text, its steps read from it, the changes that rewrite it, and its history of states |
| Edits | `MadeEdit`: the waveform's edits (fade, crossfade, gain, move, gain line, warp, length, remove, paste, crop, band, repair, record, insert, pitch), a process, a change of the whole sound, a list's calls; `callOf` writes each as a call | A gesture writes the call `callOf` writes for it at the end of the chain edited, one change. `MadeEdit` stays as what a gesture asks, never as what is kept |
| History | the edits' steps, each with the markers and the cues | The document's states, each named, with what was selected before and after it |
| Marks over the sound | `createGuides` from each edit | Read from each step's call: the stretch its `{ at, d }` says, the boxes of a spectral call, what it is called |
| Words | `stepsOf` and `wordsOf` from each edit | Read from each step's call: the list's name for it where the list has it, else what it does by its arguments |
| Markers and cues | beside the edits, a snapshot each step | `.mark()` steps; where each stands once the steps after it are made, as audio.js gives it with the output |
| Tracks | `tracksIn`, a move carried into another track (`carriedIn`), the track edited | A statement each; a move into another track a change on both statements, one step; a new track a new statement |
| Takes | a `record` edit, its samples held by the app | A `write(audio('take-1'), { at })` call; its samples a source kept by name |
| Sources | the sound opened, a file pasted (`blob:`) | Every file opened, recorded or pasted, kept by name while the editor is open, so undo and redo find each |
| Recipes | several calls, one edit (`EDIT_RECIPES`) | A group: its name's comment over its calls, one step |
| Code | `CodeButton`: a popover, read only, highlighted by `useTanStackHighlightedCode` | The document's editor, a panel beside the waveform |
| Agent | `Script` (its steps, one pointed at), `Edit list` (`edit`, `recipe`) | `Script` reads and writes the text and its steps; the list writes calls into it |
| Engine | `ScriptSound` (`lib/engine/sound/sound.ts`) runs the whole script at each change, on the main thread | It keeps what each step made at the last run, so a change renders from the first step it changes, and lists audio.js's calls for the completions (`soundCalls()`) |

What stays as it is: the waveform and its gestures, the transport, the list of edits and its values, the status bar and its menus, Before, Save, the sound's menu (a file, an empty sound, a generator), the drop of a file. Each of them writes the script in place of an edit.

## Rules

- The script is the only state of the sound. The waveform, the list, the status bar, the code and the agent read it and write it.
- Every change is one step of undo, named by what it did. Typing until a pause is one step; a slider's or a drag's live moves never reach the history.
- What is selected is the page's, never the script's: undo brings back what was selected before the step, redo what was after it.
- A step turned off stays in the chain, its call commented out where it stands, one step.
- The newest script is the one heard and shown; a run replaces one still waiting.
- Nothing in the script runs as JavaScript.
- Every gesture has its keys and its agent action, and every state a person sees, an agent reads.
- Each phase is tested without a browser (the reader, the document's changes, the history, the engine on audio.js), and checked in the browser on the Audio editor page: tabbed through, at its widest and its narrowest, a long sound edited, the first edit heard whole.
- No product is named in the docs, the interface or the code but audio.js, which makes the sound.

## Phases

### 1. The reader reads places

- `readScript` keeps where each statement, call and argument stands (`from`, `to`), with what it reads now.
- A call commented out in a chain is a step turned off: `// .fade(0.5)` on a line of its own, `/* .fade(0.5) */` within one, read as the call it is, its arguments where they stand in the comment. A comment alone on a line over calls set in under it is a group, by its name.
- `/* */` comments are read; any other comment is skipped as now.
- Tests: places, steps turned off, groups, several sounds, and what it refuses, saying where.
- Done (2026-12-12). `readScript` keeps `place` and `namePlace` for each statement, `place` and `sourcePlace` for each chain, and `steps` for each chain: its call, `on`, its `place` from the dot to the closing parenthesis, `places` for its arguments (a list's `items`, an object's `keys`), the `comment` of a step turned off, the `group` it is in. `groups` gives each group's name, its comment and its first and last step. `calls` stays the calls that run, so the engine and every caller are unchanged; the engine makes none of a step turned off. `/* */` comments are read, and one left open is refused, saying where. The new types (`ScriptPlace`, `ValuePlace`, `SoundStep`, `SoundGroup`, `SoundStatement`) are exported by the module and on its page.

### 2. The script document

- A model of the document (`createScriptDocument`): its text; its sounds and the steps of each (name, arguments with their places, on or off, the group it is in); the sound edited.
- The changes, each a text change `{ from, to, insert }` the history keeps: a call added at the end of the chain edited (before a closing `save()`), a group of calls under its name, an argument set in place, a step taken away, turned off and on, moved among the steps of its statement, a group made, unmade and named.
- The history: the text after each change, named; typing until a pause one step; a gesture's live changes (a drag, a slider) one step at its end; the selection before and after each step given back by undo and redo.
- The agent's `Script`: reads the text and the steps; `write` puts a whole text, `add` adds a call, `set` sets an argument, `remove`, `turnOff`, `turnOn`, `move`; each one step.
- Tests: each change on a sound and on several, the history and its names, the agent's actions.
- Done (2026-12-12). `createScriptDocument` (`lib/editing/script-document.ts`, the registry's `script-document`) holds the text and reads it with the engine's reader (cached by text); `steps()` are the chain edited's. Its changes are text changes, one step each: `add` (a call a line, set in as the chain's own lines are, before a closing `save()` or `play()`), `addGroup`, `setArgument` (a value in place, a key added to an object, the next argument added), `remove` (a group it was alone in goes with it), `turnOff` (`// ` on a line of its own, `/* */` within one) and `turnOn`, `move` (its line, or itself within one), `group`, `ungroup`, `renameGroup`, `write` (a text that does not read is refused) and `change`. The history is `createModelHistory` over a state `{ text, name, before }`: each step named by what it did, the page's selection when it was taken given back by undo, and the one when it was undone by redo; typing joins one step until a pause of 600 ms or `endTyping`; `begin` and `end` make a gesture one step, `cancel` none. The agent's `Script` reads the text, the sound edited and each sound's steps, and acts by `write`, `add`, `set`, `remove`, `turnOff`, `turnOn`, `move`, `group`, `ungroup`, `rename` and `edit`. The reader's errors carry where they stop (`ScriptError.at`), the start of an unknown word.

### 3. Every edit writes the script

- The waveform's edits, the processes of the right-click, the status bar's changes, the list's edits and recipes write their calls through the document, one step each; a recipe as a group. The edits' model (`createEdits`) and `MadeEdit`'s history go.
- What read the edits reads the steps: the marks over the sound, the words of each step, the edit heard as it is made (the script with the call being made), Before (the sound before the steps), Save.
- Markers are `.mark()` steps. The engine gives where each stands once the steps after it are made; the markers' strip reads them. The cues put by hand stay beside the script, in its history: they change no sound and save into no file, where a `mark()` saves as a cue point.
- Every file opened, recorded or pasted is kept by name while the editor is open.
- Opening another sound (a file, an empty sound, a generator) is one step: undo brings back the sound before and its edits.
- The largest phase: each kind of edit is moved and checked in turn, the editor working between each.
- Done, first part (2026-12-12). `createSound({ context, script, selection, sources })` holds a `createScriptDocument` (`sound.document`) and `run()` makes its text: each edit asked is one step, named by `wordsOfEdit`; a gain line replaces the line the last step is (none takes it away); the list's calls of more than one call are a group under their label; a take adds its file to the sources and its `insert`. `createEdits`, `stepsOf` and `createScriptModel` are gone. The markers and the hand's cues are a model of their own (`createMarks`) the document's history tracks: an edit carries them in its own step (`markersAfter`), a cue or a marker put is a step. What read the edits reads the steps: the marks of a step pointed at (`stepEditOf`), the gain line (`gainLineIn`), the cues a warp moved (`cuesWarped`), the channels flipped (`flippedIn`), the audition (the chain edited with the call being made), Before (the script opened, level-matched). Several sounds are `const` statements, a row each, named by their names; an edit made in a row writes into its statement. The page's agent reaches the script as `Script`. Left for the next parts: markers and cues as `.mark()` steps, the files kept for the session, opening another sound as a step; an edit across several rows and a stretch carried into another row wait for phase 4, pointing at a step through the agent for phase 6.
- Done, second part (2026-12-12). A marker put is a `mark(time, label)` step at the end of the chain (a stretch `mark({ at, d }, label)`); the engine's output gives where audio.js placed each (`markers`, `regions`), and `markersOf` tells each by its step as audio.js's editor does (of its kind, the n-th in time the step that marks the n-th, else the nearest pairs first), its id `marker-k` for the k-th `mark()` that runs, so the waveform's next id is the step it writes. A marker moved or named is its step written again in place, or taken away and written at the end where an edit comes after it; one taken away, its step gone; the changes of one gesture are one step, and one run (the block makes the script once a microtask after its changes). The markers shown are those the waveform gave until the run that places them. `createMarks` became `createCues`, the cues alone. Each row of several sounds has its markers, a step of its sound.
- Done, third part (2026-12-12). The editor makes one sound for its session: `open()` writes the script of another sound (a file, an empty sound, a generator) as one step, with the sound opened (`opened`, its name and script, which Before plays) and its cues, so undo brings back the sound before and its edits. Every file opened, recorded or pasted from outside is kept by name for the session (`keep`, the next name like it where one is taken): a pasted file is decoded on the page's context and written as `insert(audio('kick.wav'), { at })`, no longer its `blob:` address.
- Fixed on the way (2026-12-13), a fault production had too: a call of audio.js whose family of processors loads on demand (`declip` of the recipe "Repair a damaged recording", `compressor`, `freeverb`) failed in the browser, `import('@audio/denoise/audio')` unresolved by the bundle. The engine gives `audio.import` an import a bundler sees for each family (`FAMILIES` in `lib/engine/sound/sound.ts`), and the families are direct dependencies: 145 of the list's 146 edits are made in the browser, the last one `denoise()`, which the list offers only over a selection.

### 4. Tracks and takes in the script

- A track is a statement: the track edited is the one the document writes into; a new track, a new statement; a move into another track, a change on both statements, one step.
- A take is a `write()` of its recording at its place. Takes of one place stand side by side, the one heard on, the others turned off.
- What each track's lane keeps outside the script (mute, height, what it shows) is kept by its name.

- Done (2026-12-13). A take is `write(audio('take-1.wav'), { at })` in the track edited (`take()`, which `record()` calls): the takes of one place, steps side by side, the last heard and the others turned off, as audio.js's retake has them. An edit through several tracks (`across`) is written into each, one step. A stretch carried into another track is `write(<the track written out>.crop({ at, d }), { at })` there; into a new track, a statement of its own under the last, `const track = audio('a.wav').crop({ at, d }).pad(to, 0)`, the piece at its source's rate (an empty `audio(0)` would be at audio.js's own rate), the sound alone named first from its name (`const chime = …`); silence is left where it was, `gain(-Infinity, { at, d })`, unless a copy. A track made anew drops the settings one of its name had. Unlike audio.js, the track edited after a carry stays the one the waveform edits, which shows the new track only once the sound is made.

### 5. The code panel

- The code button opens a panel beside the waveform, under it where the editor is narrow: the document itself. It is the static highlighted text until the code is reached for (the pointer over it, a press, the keys); then CodeMirror takes its place with the caret where it was pressed, drawn with the same colours, so nothing moves.
- Completions: the calls after a dot by kind (Silence, Level, Filter, Dynamics, Repair, Time & pitch, Effect, Color, Reverb, Space), each with what it does and its settings from `LISTED_EDITS`, then the rest of audio.js's calls, which `soundCalls()` of the engine's sound module lists, its parameters' names where audio.js says them; the files the editor holds inside `audio('…')`; a call put in with its parentheses.
- Errors: a script that does not read is marked where it stops and said under the code; a step audio.js refuses is marked on its line; the last sound that worked stays.
- The sound follows a moment after typing stops. An edit made elsewhere rewrites the text, the caret kept where its line is untouched.
- Keys: Cmd or Ctrl and Z in the code step through the document's history; Escape gives the keys back to the waveform. The editor has its label, and is reached and left from the keys alone.
- The bar's code button shows and hides the panel; folded, the ⋯ menu's Code item does.
- Dependencies, in the block's item: `@codemirror/state`, `@codemirror/view`, `@codemirror/commands`, `@codemirror/language`, `@codemirror/lang-javascript`, `@codemirror/autocomplete`, `@codemirror/lint`. No meta package, no wrapper, no other editor.

- Done (2026-12-13). The engine lists audio.js's calls (`soundCalls()`, its readings left out); `scriptCalls` puts the list's edits first, by kind, with what a press writes. The lib `script-editor` binds CodeMirror to a script document (each key the document's, a change made elsewhere written in place with the caret kept, the document's history on Cmd/Ctrl + Z, Escape given back, completions, problems marked), with no frame of its own, coloured by TanStack Highlight's classes, so it takes the highlighted text's place in shadcn's code block without anything moving. The block's code button shows the panel beside the sound (under it below 48rem, a container query on the editor); it loads CodeMirror when the pointer comes over the code, a press placing the caret where it was pressed even while it loads, the keys at the start. The sound follows 300 ms after typing stops; what is wrong is said under the code once it is made, the status bar's notice kept for edits made elsewhere and taken back once one is made. Completions and tooltips go over the page, past the panel's frame. In development, Vite optimizes the CodeMirror packages the first time the code is reached for, a reload of the page.

### 6. The chain's steps

- The steps of the chain edited as pills in the bar, before Edit…: the sound it starts from first, then each step by its name and what it is set to, a step turned off dimmed.
- A press opens a step's settings, a slider or a choice each, which rewrite its arguments in place, a drag one step. Its switch turns it off and on; its × takes it away. Dragged along the chain, or Alt and an arrow, it moves, one step.
- Agent: the same through `Script`.

- Done (2026-12-13). The steps show as pills in a row of their own under the bar, not in it: the bar folds by what overflows its parts, which a row that scrolls would always do, and at 632 px it leaves a pill or two. `pillsOf` (the model) gives each step but the marks with its face (`stepFace`: a listed edit's name and values as the list writes them, a gain line's points, a take's number) and its group, whose name the row writes before its steps; `settingsChange` writes a step's call again with new values, its other arguments as they were. A pill points at its step (`sound.point`), opens its settings (shadcn's slider, the choices as toggles, Bypass and Remove), moves by a drag (`startSortableDrag`) or Alt and an arrow, and takes B and Delete; the row is one tab stop, the arrows going along it. A take turned on turns the others of its place off. A slider's drag is one step (`begin`, `end`), heard when it pauses, as typing is. The document tells its listeners when another sound is edited, so the row follows the track the waveform edits.

### 7. Only what changed renders

- The engine keeps what each step made at the last run, within a memory bound, so a change renders from the first step it changes; a run replaces one still waiting.
- Measured: typing in the code of a five-minute sound with a stretch in its chain stays at 60 fps, and the sound follows within a second of the last key.
- A worker of its own for the engine is weighed then, and left for later if the main thread holds.

- Done (2026-12-13). The engine keeps what each step made, by audio.js's checkpoints (`keysOf`, `onto`, `prefix`; `lib/engine/sound/kept.ts`): a chain renders a step at a time from the longest start it shares with one made before, and each step's output is kept in memory: within 256 MiB what the last runs made, the least lately used let go first, and within 128 MiB what the slowest step of a chain made, so an edit after a stretch renders from it. A copy or a cut renders with the pastes that read it. Marks are held apart from the edits and made where they stand, so a marker added or moved after the steps renders none of them. Each step renders a block at a time, the page taking a turn every 8 ms; a run a newer one replaces stops at its next turn. What the engine makes comes with how it reads (`levels`), from the stats audio.js keeps of each block, so the status bar reads it at once, and its true peak a part at a time (`measureTruePeak`).
- Measured in headless Chromium, a five-minute stereo sound at 48 kHz with `stretch(1.25)` in its chain: typing in the code, no frame over 18 ms; the stretch rendered in 3.9 s, no frame over 18 ms meanwhile; a value typed after it heard 0.75 s after the last key, 300 ms of it the pause typing waits for. Without what is kept, the same change renders the stretch again, about 4 s; with the status bar reading the whole sound as before, it took 1.9 s and blocked the page for 1 s. What still blocks the page once a sound is made is outside the render, a task each: audio.js's stats of the output kept (about 90 ms), the editor's silences and transients (about 120 ms) and the waveform's index (about 55 ms).
- The worker is left for later: the render holds on the main thread, a stretch included, and a worker would take the whole sound copied to it (about 150 MB here). The analyses left above, read from audio.js's block stats or a part at a time, come first.

### 8. Docs, skill and measures

- The Audio editor page: the script at the center, the code panel, the chain, what the agent reads and writes. An entry page for each new lib and module, the engine's reader and `soundCalls` on their module's page.
- The skill's rules and the agent's actions.
- Measured: the first gesture on the code loads CodeMirror under a budget set then (gzipped), and nothing of it loads before; the first edit heard whole.

- Done (2026-12-13). The Audio editor page puts the script at the center: a section of its own, with a script that shows each of its parts (a step, one turned off, a recipe's group, a take, a marker, a second track), how every part of the editor writes it and undo steps through its states, and that a change renders from the first step it changes; the keys of the steps and of the code in its table; and what the agent reads and writes of it (`Script`, an example with `pageAgent()`). The lib pages say the steps' faces and settings (`pillsOf`, `stepFace`, `takeAt`, `wordsOfStep`, `settingsChange`), `scriptCalls`, `problemsOf`, `writeChain` and the code editor's completions; the sound module's page says `soundCalls`. The skill has a rule, `ai-script-is-the-document` (an audio editor's edits, an agent's too, are steps of its script, never a list kept beside it), an eval for it, and `block-audio-editor` among its blocks.
- Measured: what the first gesture on the code loads, CodeMirror and the script editor, minified as a page bundles them, is 450 KiB, 153 KiB gzipped. The budget is 160 KiB gzipped, held by `test/registry/lib/editing/script-editor-weight.test.ts`, which also fails if the block loads any of it before the code is reached for: it imports the editor's type alone, and the editor itself with `import()`.
- Checked in Chromium on the dev server, its cache off: the Audio editor page loads none of the code editor (869 requests), nor does the home page (856), nor the code panel shown; the pointer over the code requests the script editor 15 ms later, then CodeMirror's eight modules, the editor in place 0.19 s after the pointer. The first edit is heard whole: on a fresh page, `.compressor()` typed as the first edit loads its family then (`@audio/dynamics`), and the sound follows 0.42 s after the last key (−16.0 to −22.0 LUFS); played, audio.js's deck goes from 0 to 8.000 s at speed 1, half a second of sound ahead of it at the least, and reports its end. Typed as the sound plays, the edit takes over at 2.73 s where the sound was, with no jump, and plays to the end.

Left for later: the script kept between visits, a link that carries it, several sounds in tabs, the output shown up to a step chosen, the difference a step makes played alone.
