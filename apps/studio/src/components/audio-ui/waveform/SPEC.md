# The waveform, as an editor

The spec is audio.js's own editor view (`repl/view.js` and `repl/view/*`, about 4,800 lines, MIT): what a waveform
does when a sound is edited on it. The primitive is the interface (the view, the gestures, the keys, the ARIA, the
agent) in React, Vue and as custom elements; the drawing is `gl-waveform`'s; the audio and its edits are the engine's
(`onedit`): the view never changes audio, it says what was asked.

## Built on ui-sdk

Their gestures are the spec; the behaviors are ui-sdk's, so each one keeps the keyboard, the focus, the touch, the
announcements and the agent that ui-sdk gives it. No gesture is written by hand when ui-sdk has it:

| The editor does | ui-sdk's behavior |
|---|---|
| Draw a range on a track, move it, resize its edges, with a step to snap to | `createSpans` (`spanPointerdown`, `trackPointerdown`, `keydown`, `update`, `remove`, `cancel`) |
| The keys that move a range, or its end, and delete it | `createSpans`'s `keydown`: arrows move, Shift moves the end, Delete removes |
| Scroll while a drag is near an edge | `createAutoScroll` (`createSpans`' `createAutoScroll` option) |
| Follow a pointer, with a threshold and Escape to cancel | `bindDrag` |
| Zoom under the pointer, pinch, `+` `-` `0` | `createViewport`, held to the time axis and to the sound |
| Snap to points | `@ui-sdk/core/number` (`scrubTo`, snap points) |
| Undo and redo of what was done | `createUndoStack`, in the app |
| Name a range in place | `createInlineEdit` |
| Say what a gesture did, to a screen reader and an agent | `spansMessage`, and the primitive's `agent` surface |
| Hear the moment under the caret or an edge as it is held | `onscrub`, an option of the primitive: the engine plays it |

What ui-sdk does not have, and the primitive writes: the time ruler's 1-2-5 ticks, snapping to cues and markers, the
fragment and pause selection (double and triple click), the modifier map, the fine drag and the distances, several ranges joined, the levels and their marks, the tracks' rows. Those are pure functions,
tested without a browser.

## Phases

### 1. The view of a sound (done)
- A row for each channel, drawn from the samples: the exact extremes of each column and their RMS inside.
- A playhead the player moves, and a press that seeks.
- A loop region on the waveform that is the transport's loop, both ways, shown while the loop is on.
- `zoomable`: the wheel scrolls through time; Ctrl or Cmd and the wheel, a pinch, `+` `-` `0` zoom the time axis (`range`, `onRangeChange`), through ui-sdk's `createViewport`. A playing position that runs off the window turns the page.
- A time ruler under the rows (`ruler`), labels by a 1-2-5 step, and a scrollbar at its top that shows where the view is in the sound and drags it.
- A grid behind the sound (`grid`): upright lines at the ruler's times, the labelled ones stronger. The level ruler's lines come with it (phase 4).

### 2. One gesture, select (done)
- A press puts the caret and sounds the moment under it; a drag selects; a double-click selects the fragment around it (between cues: where sounds start and end, the markers), a triple-click the sound between the pauses either side. A selection puts the caret at its start.
- A caret's line drags the caret; a range's edge drags it, lighting when a press would take it; meeting the other edge leaves a caret.
- The ruler: a press puts the caret alone (what is selected stays); a drag selects a range.
- Holding or dragging the caret or an edge hears the moment under it (`onscrub`).
  - `onScrub(time, { band, track })` at each place of it, `null` once let go: `band` is the box's as it is drawn or its edge held, `track` the one edited.
  - An edit being made is heard as it will sound (done): `onAudition({ edit, range, time, track })` each time it is another one, by the pointer or the keys, and `null` once it is let go or dropped. `range` is the stretch it changes and `time` the moment to hear, both in the sound it makes; `edit` is `null` back where it was, the sound heard as it is.
    - audio.js's editor plays a level this way; here it is every edit drawn: a level (a box's too), a fade, the gain line, a cue, a length, where a stretch goes.
    - The transport's page plays 2 seconds of it at most, as audio.js does, with a second `<audio-sound>`: from half a second before the moment, in one place while the moment stays in them. One edit is made at a time, the last asked next, and takes over where the one before plays. Its setting `edit heard` turns it off.
  - The transport's page plays the moment held (done) with `@audio/scrub` in a worklet, the voice of audio.js's editor: the moment sounds for as long as it is held and follows the caret as it moves, what was playing waits and goes on after. Its setting `sound held` has the eight methods, the vocoder with noise by default, and off.
- Snapping: a pressed or dragged time goes onto a cue or a marker within a few pixels, which lights (`snap`).

### 3. The modifiers, the same everywhere
- Shift sums (done): the selection, or the caret, extended to the press from where it was begun, as in a text; on the ruler, a selection's edge and a double-click too (`extendSelection` for an agent). Alt or Ctrl and the arrows step by cue, up and down by sound, Shift extending.
- Alt adds (done): a click another caret, or takes away the one it is on; a drag another range; a double-click the fragment too, and the same on the ruler.
  - `selections` holds every range and caret (`[time, time]`), the active one last; `selection` is the active range, so an app that knows one selection sees the last. Empty for a caret alone.
  - Ranges that overlap become one, as they are let go; ranges that only touch stay apart. A range takes in a caret it meets.
  - Shift, the edges, the measure and the keys act on the active one. A press on another's edge or line takes it, and makes it the active one (`others`).
  - A plain press, or Escape, leaves one: Escape lets the others go first, then the one left. `mod+D` adds the next stretch like the one selected, so the keyboard adds too.
  - An agent has `addCaret`, `addSelection`, `addNext` and `setSelections`, and reads `selections`.
- Alt at a range's end: its length (trimmed, stretched, sped), done with the edits of phase 5.
- Ctrl or Cmd (the platform's `mod`) aims and measures (done):
  - Over the sound or its ruler, the pointer's time is read on its line (`hover`). With `mod` held, pressed over a still pointer too, every cue shows (`cues`), the one a press takes lights (`snap`) and is the time read, and the distance to the selection, or the caret with none, is drawn with its length (`measure`): to the nearer edge, or to both from inside.
  - A drag goes a quarter as far and onto nothing, the cues staying shown: a selection drawn, its edges, the caret's line, a Shift sum, the ruler, a region. Pressed or let go on the way, it turns from where the drag is, with no jump.
  - An agent aims with `aim(time)` and `clearAim()`, which show the person the same thing, and reads it as `aim` (`time`, `cue`, `cues`, `distances`). What it sets (`setValue`, `setSelection`, `extendSelection`, `setRegion`) is exact, as a fine drag is.
  - `createSpans` still draws and resizes: what its pointer reads goes through one pure function (`core/aim.ts`), as does every other drag.
- The keys say what a press would do before the pointer moves (done): `data-press` is `add` or `extend`, `data-aiming` is there with `mod`, each with its pointer.

### 4. Levels and lanes
- A levels axis on the right, zoomable like time (done):
  - `levels` is the sample values at the bottom and the top of each row, `[-1, 1]` by default (`defaultLevels`, `onLevelsChange`): less magnifies a quiet sound, more shows what goes over full scale, down to a thousandth and up to four times it. More than full scale stays centred on silence; less stays inside it.
  - The level ruler (`level-ruler`, `levelRuler` on the styled one) marks each channel's row, in decibels mirrored about silence or in sample values (`levelUnit`), as many as there is room for; `level-lines` draws the same marks behind the sound, full scale and silence stronger.
  - With `zoomable`, on the ruler: Ctrl or Cmd and the wheel, or a pinch, zooms under the pointer, in the row it is over, and stops on full scale on the way through; the wheel or a drag scrolls; a double-click shows full scale. Focused, the arrows, Page Up and Page Down, Home and End scroll, `+` `-` `0` zoom. A second `createViewport` does it, held to the other axis.
  - Over the sound, up and down scrolls the levels while they are zoomed in, and time otherwise; across always scrolls time.
  - With `mod` held, the pointer's level is read on the ruler, in the channel it is over, with a line at it there (`aim.level`, `aim.channel`); between two channels there is none.
  - An agent has `setLevels([low, high])`, `showAllLevels()` and `aim(time, level, channel)`, where no channel is every one, and reads `levels`.
- Channels apart by a gap, each read on its own (done):
  - The rows of the sound, of the lines and of the level ruler are cut by one function, `laneRows`, 4 px apart. `gaps` lies over all that runs through time, so the caret, the playhead, the selection, the cues and a region are drawn in each channel, never across. Its strips take the page's colour: a waveform on another ground gives them its own.
  - A press in the gap is a press at its time, as in a channel.
- Tracks, a row for each (done):
  - `tracks` in place of `channels`: each has a `name`, its `channels` (its row draws them averaged) and the `cues` and `pauses` found in it. A track shorter than the sound ends before it. One view of time and of levels for all.
  - One is edited, `track` (`defaultTrack`, `onTrackChange`): the selection, its carets and its edges are in its row alone, its cues are the ones a press goes onto and a double-click stops at, and its row is a shade apart. The playhead, which is the caret too, and a region run through them all.
  - A press in a track's band, its name's included, edits it before it does anything else, with nothing left selected in the other. Its name over its row is a button (`track-head`), and on the position up and down go to the track above and below, in place of stepping through time.
  - With `mod` held, the cues, the one a press takes, the distance and the level are those of the track pointed at.
  - An agent has `setTrack(name)`, and `aim`'s third argument is a track; it reads `track` and `trackNames`.
  - Each track's settings (done), `trackSettings` by its name (`defaultTrackSettings`, `onTrackSettingsChange`), what is left out as it comes: `{ color, height, locked, muted }`.
    - `height` in pixels, 24 to 800, the others sharing what is left, 40 px each at least. The `track-foot` part under each row is a separator: dragged it sets the height, with Alt every track's; Up and Down by 8 px, Page Up and Page Down by 48; a double-click gives back its share.
    - More rows than fit scroll, `trackScroll`: the wheel scrolls them, the `track-scrollbar` part beside them is dragged or pressed, and the track the keys go to is scrolled into view. The level ruler and every part in a row go with it.
    - `track-mute`, `track-solo` and `track-lock` are buttons in each name's row, `aria-pressed`. A muted track is drawn under a veil, `waveform-muted`; the app leaves it out of what plays. Solo mutes the others, and pressed again every track is heard; Alt on mute is solo.
    - A locked track is not taken by a press, nor by the keys, and nothing edits it: the edits go on to the next one that is not. `setTrack` and an edit asked for it say why they refuse.
    - `color`, any CSS colour, draws its sound and its name, and sets `--waveform-track-color` on its parts.
    - An agent has `updateTrack(name, change)`, `soloTrack(name)` and `scrollTracks(px)`, and reads `trackSettings` and `trackScroll`.
  - A selection through several tracks (done), `across`, their names in order, the edited one among them: a range drawn from its row down or up into another's runs through the tracks between, the locked ones left out, and back in its own row it is its alone. A caret is in the edited track alone, and takes it away.
    - The `selection` part covers every row it runs through, with `data-across`. A level, a fade, a crossfade, a deletion, a crop, a length or a move of it is the same edit in each: `onEdit` says it once, with `across`, and the markers of each go with it.
    - An agent has `selectAcross(names)`, `null` for the edited one's alone, and reads `across`.

### 5. Edits on the picture
- The selection's handles (done), with `editable`:
  - Its top corners are fades (`fade-in`, `fade-out`): dragged inward, from its edge; outward, what the corner goes through is taken out and what is either side crossfades over its length, the selection going back with its sound. A corner goes onto the cues, and finely with `mod`. Only clicked, it takes the next curve (`fadeCurve`: `linear`, `exp`, `log`, `cos`), drawn in it.
  - The pill on its top edge (`gain`) sets its level: a row's height is 24 dB, by a decibel, a tenth with `mod`, from -24 to +12.
  - The edit is drawn as it is made, the sound in pieces at their gain (`core/edits.ts`), with its ramps and its words (`edit`), and stays drawn until the engine's samples come. Back on the edge, or with Escape, nothing is asked.
  - Each handle has a native range input: the arrows draw the edit, Enter asks it, Escape or the focus leaving drops it, Space takes the next curve.
  - It is said once, to `onEdit`: `{ type: "fade", edge, curve }`, `{ type: "crossfade", edge }` or `{ type: "gain", db }`, each with its `range` and its `track`. `details.cancel()` drops it.
  - An agent has `fade(edge, duration, curve)`, `crossfade(edge, duration)`, `gain(db)` and `setFadeCurve(curve)` on the selection, and reads `edit` and `fadeCurve`.
  - The waveform keeps no history: the app has the edits. The transport's page writes them into audio.js's script, and undoes them with ui-sdk's `createUndoStack`.
  - With several ranges selected, a level or a fade is over each of them, alike: `also` has the others, each fading over as long, or all of it when it is shorter. A crossfade, a length and a move are of the active one.
- The selection, dragged (done), with `editable`: it carries its audio, as selected text is carried.
  - From anywhere in it but its edges and its handles; only clicked, it gives way to the caret, and Shift sums as before. `data-grab` on the control says what a press would carry, `move` or `copy`.
  - It goes in where it lands, the rest closing up where it was and making room where it goes. With `mod` it goes over what is there, with silence where it was; with Alt a copy goes; with both a copy goes over. The keys are read as it is dragged, the pointer still too.
  - It lands back where it was first, else at a cue within reach, which is lit: put in, it goes in at the cue; over what is there, its start goes onto it, else its end.
  - It is drawn where it lands, the sound in pieces around it, with its way and its time in words, and is selected there once let go, the caret at its start. Past the end, the sound is longer, and the selection is whole once its samples come. Escape puts it back.
  - From the keys, `move` is a native range input over the selection: the arrows draw the move, Space takes the next way, Enter asks it, Escape drops it.
  - `onEdit` says `{ type: "move", to, copy, over }` with its `range` and its `track`: `to` is where its start is once it is moved. An agent has `move(to, { copy, over })`.
  - Into another track (done): carried down or up into another's row, not a locked one, it goes there over what is there, and below the last row into a new one. The `selection` part is drawn where it lands, with `data-into`. `onEdit` says `into`, the track's name or `null` for a new one, with `over`; where it was is silence, unless Alt makes it a copy. Once asked, that track is edited, with what was carried selected in it; a new one is the app's to make. Not with a selection through several tracks, which moves in each.
    - An agent has `move(to, { copy, into })`.
- Recording drawn as it comes (done): the app records, and gives the take as it grows, `recording`, `{ at, channels, length, rate, track }`: where it goes in, its samples so far (those past `length` have not come), how many a unit holds, and its track, the edited one's when left out.
  - The `take` part, a canvas, draws it over what it replaces, which is left out of the wave and the spectrogram as an edit being made is; in its track's row by its first channel, or each channel in its own. `duration` is as long as the take while it runs past the end of the sound, the samples drawn at the length they have (`soundDuration`), and the window follows it, its head a tenth short of the window's end.
  - Nothing is pressed or edited while it goes. An agent reads `take`, `{ at, end, track }`.
  - Stopped, the app makes it an edit, `{ type: "record" }` over its range: what was there goes, and the sound is longer where it runs past its end. The studio records from the microphone in a worklet, plays the other tracks meanwhile, and puts the take in as a WAV.
  - Not yet: takes of one stretch to choose between (audio.js's places), a punch-in that stops at the selection's end, a take into a new track.
- The notes view (done): `view: "notes"` draws a voice's notes on a piano's keys, `notes`, `{ time, duration, freq, f0?, hop?, level?, t0? }`, which the app finds; with `tracks`, each has its own, and the sound's are drawn in each channel's row.
  - The `notes` part, a canvas, draws the black keys' rows faint, each note a shape as thick as it is loud frame by frame (`level`), and its pitch as it goes (`f0`) as a line in `--waveform-pitch`. A row shows its notes' keys with two either side, two octaves at least, a voice's range with none. The notes in the selection are drawn bright, another track's softer.
  - The levels ruler names each C of a row's keys.
  - A pitch (done): in the notes view a press on the selection dragged up or down makes it higher or lower, a semitone a key, in cents with `mod` held; the notes in it move as it goes. `onEdit` says `{ type: "pitch", semitones }` with its range, through every track of a selection across them; the sound is as long. An agent has `pitch(semitones)`, from -24 to 24.
  - The studio finds the notes with pYIN (`@audio/pitch-pyin`: its notes, its pitch track and an RMS level every 10 ms), once the notes view is shown, and writes a pitch as `.pitch(st, { at, d })`.
  - Not yet: a note dragged alone, its pitch corrected toward a scale, a note's name read where the pointer is.
- The picture an agent reads (done): `picture`, `{ columns, range, rows }`, the window shown cut in 64 columns, each row (a track, or a channel) its `name` and `peaks`, the loudest of each column as a digit from 0 (silence) to 9 (full scale), and in the notes view its `notes` there, `C4 1.20-1.70`. It is drawn again 150 ms after the window or the sound stops changing.
  - The playing position is the transport's: it reads `time`, in seconds, and `position`, in bars, beats and sixteenths, from the player's own news, four times a second at most while it plays.
  - The studio around the bench is a model of the same agent, `Studio`: it reads `page`, `pages`, `framework`, `theme`, `themeShown` and `panelOpen`, and has `open(page)`, `setFramework(framework)`, `setTheme(theme)` and `togglePanel()`.
- The gain line (done), with `editable` and `gainLine`, the points the samples were made with, `[time, decibels]` in order: `[]` is a line at 0 dB to begin, and left out there is none. With `tracks`, each has its own.
  - It runs over each channel, or the track edited: -36 dB at the middle of the row, +12 at its edge, mirrored fainter in the other half. It is straight between its points and flat past the ends, whatever levels are shown.
  - A press on it puts a point where the line is, so nothing changes, and a drag goes on with it; on a point it drags it, in either half. It comes before the selection's own drag, and leaves the caret and the selection; Shift and Alt pressed do what they do elsewhere. A double-click takes a point off.
  - A point goes onto the cues and 0 dB, by a tenth of a decibel, no further than the points beside it; finely with `mod`; with Shift one way alone, the one it has gone further.
  - The sound is drawn with it as it goes, by what the line changes (`lineChange`), with the gain written beside the point. `data-gain` on the control says what a press would take, `line` or `point`.
  - From the keys, `gain-line` has one native range input: Left and Right go from point to point, Up and Down give the gain (Shift a tenth), Shift with Left or Right moves it in time, Enter asks what was drawn, else puts a point at the caret, Delete takes one off, Escape drops.
  - `onEdit` says `{ type: "gain-line", points }`, all of them each time. An agent has `setGainLine(points)`, `putGainPoint(time, db)` and `removeGainPoint(time)`, and reads `gainLine`.
  - The transport's page writes it as one `gain({ t, v })`. An edit made after it holds its gains, and the line begins again at 0 dB, as audio.js's does.
- The cues (done), with `editable`: with `mod` held, one is dragged in time and the sound either side stretches to meet it (`core/warp.ts`).
  - It goes between the cues beside it, which stay, or the sound's own start and end, and follows the pointer from where it was taken, with no snapping. Only clicked, it takes the caret. Hits closer than 30 ms are one cue, and those at the sound's start and end do not move.
  - It comes before the gain line, and gives way to what is selected, which `mod` carries over what is there. `data-cue` on the control says a press would take one.
  - The sound is drawn stretched as it goes, a piece having its own `length` there, with the cue's time in words and the cues it stays between. Escape puts it back. A second cue can be dragged before the samples of the first come: the drag goes on.
  - The selection and the caret stay at their times: the sound changes under them.
  - From the keys, `warp` has one native range input: Left and Right go from cue to cue, Up and Down move one by a step (Shift a tenth), Shift with Left or Right too, Enter asks it, Escape or the focus leaving drops it.
  - `onEdit` says `{ type: "warp", from, to, pins }` with its `range` and its `track`: `pins` are the cues that stay. An agent has `moveCue(from, to)`, and finds the cues with `aim`.
  - The transport's page writes it as `warp([[pin, pin], [from, to], [pin, pin]])`, the pitch kept, and holds the cue where it was put when it is not found there again.
  - By hand, a cue is put or taken off: a double-click with `mod` held, `C` at the caret, Delete on the one the keys are on. `onEdit` says `{ type: "cue", time, on }`, which changes no sound: the app has the cues, and what it gives is drawn. An agent has `addCue(time)` and `removeCue(time)`. The transport's page keeps them beside the markers, so they go with the sound and an undo takes them back.
- A range's length (done), with `editable`: Alt at its end, any range's, and a drag makes it longer or shorter from there, what follows coming sooner or later (`core/length.ts`).
  - `lengthMode` (`defaultLengthMode`, `onLengthModeChange`) says how: `stretch`, the pitch kept; `speed`, the pitch following, as a tape's; `trim`, cut back, or silence put after it. Only clicked, Alt at the end takes the next.
  - A stretch or a speed goes from a quarter of the length to four times it, a trim no further back than its start. The end goes onto the cues, finely with `mod`, and past the end of the sound.
  - It is drawn as it is made, the range in its new length and what follows moved, with its words (`Stretch ×1.50, 0:30.00`, `Trim 0:00.45`, `Silence 0:00.64`), and is selected in its new length once asked.
  - From the keys, on the end's input: Alt and Left or Right draw it by a step (Shift a large one), Alt and Space take the next way, Enter asks it, Escape or the focus leaving drops it.
  - `onEdit` says `{ type: "length", mode, to }` with its `range` and its `track`: `to` is where it ends. An agent has `resize(length, mode)` and `setLengthMode(mode)`, and reads `lengthMode`.
  - The transport's page writes it as audio.js's `stretch(factor)`, `speed(rate)`, `remove` or `insert` of silence.
  - Alt on a caret's line opens silence there: dragged, what is after it comes later; only clicked, one of several goes. It is a `length` edit, trimmed, of a range of no length. The keys have it with `I`, then the arrows, Enter and Escape; an agent has `insertSilence(length)`.
  - A press held still for 400 ms takes the caret, with a finger as with a mouse: dragged from there it moves it, the sound heard under it, and draws no selection.
  - Held at the window's edge, or past it, a drag has the window go on under it, faster the further it goes: a selection, its edges, the caret, audio carried, a fade, a length, a cue, a marker, a region. A press beside an edge waits until the pointer has gone toward it. `core/edge-scroll.ts` sends the pointer's last move again after each step, so no gesture knows of it.
- Delete (done), with `editable`: Delete or Backspace takes out every range selected, what follows coming sooner, and leaves the caret where the active one was. Over a box it takes out its band alone; a caret has nothing to take.
  - `onEdit` says `{ type: "remove", ranges }`, in order, with its `range` from the first to the last. An agent has `removeSelection()`.
  - The transport's page writes a `remove` for each, undone together.
- The clipboard and the crop (done): `mod+C`, `mod+X` and `mod+V`, and K (`core/clip.ts`).
  - A copy is of every range selected, one after the other: `clip`, `{ ranges, track }` (`defaultClip`, `onClipChange`). The engine keeps its audio when it hears of it, so it can be pasted once the sound has changed, in another track too. An app that holds `clip` shares it between waveforms.
  - A cut copies, then takes out: `onClipChange`, then `onEdit` with a `remove`.
  - A paste goes in at every caret, and at the start of every range, as audio.js's does: nothing is replaced. `{ type: "paste", at, clip }`; what was pasted is selected. It is drawn at once where the row still has what was copied, else as silence until the samples come.
  - K keeps the range selected alone, `{ type: "crop" }`; not several, as audio.js.
  - A box's time is not theirs. A sound not `editable` can be copied from. An agent has `copySelection()`, `cutSelection()`, `paste(time)` and `cropSelection()`, and reads `clip`.
  - The transport's page keeps a copy as a script, the sound as it was cropped to it, and puts silence before a paste past the end of a shorter track.
  - The system's clipboard (done): a paste that holds an audio file (copied in the system's files, or from another page) puts it in at the first caret or range, what follows coming later, while the sound has no clip of its own for `mod+V`. `onEdit` says `{ type: "insert", source, name }` at its `range`'s start: `source` is the file's URL, which the app reads. An agent has `insertAudio(source, time)`. The transport's page writes it as audio.js's `insert`.
  - Not yet: a copy put on the system's clipboard for other apps, which the browser only takes as text or an image.
- All of it goes to the engine as `onEdit`, with the agent able to say the same things.

- The markers (done): places of the sound with a name, a moment or a range (`core/markers.ts`, `core/marker-gestures.ts`).
  - `markers`, `{ id, time, length, label, track }` each, in the order they were made: one with no name shows its number. `defaultMarkers`, `onMarkersChange`; `[]` to begin, left out there are none to put.
  - The `markers` part is a strip of their names, over the sound or under it; `marker-lines` draws their lines over the sound, each in its track's row. audio.js has the names in the head of each band: a strip can be put anywhere, and leaves the sound and its handles alone.
  - M puts one at each caret and over each range selected, and asks the name of one alone; a double-click in the strip puts one there, or writes a name anew (ui-sdk's `createInlineEdit`: Enter keeps it, Escape leaves it).
  - A press on a name selects its place, with every other of its name in its track. A drag moves it, or an end of it; with Alt a moment is pulled apart into a range; one end on the other, it is a moment again. It goes onto the cues and the other markers, finely with `mod`. The selection made from one takes its edges along.
  - Everything that goes onto a cue goes onto a marker, and a double-click stops at one.
  - They go with the sound an edit moves, and go with it when it is taken out: `onMarkersChange` says so with the reason `edit`, right after `onEdit`. An app that undoes its edits leaves that one out and calls `markersAfter(markers, edit, duration)`, as the transport's page does.
  - From the keys, the strip has one native range input: Left and Right go from one to the next, Up and Down move it (Shift a tenth), with Alt its end, Space selects its place, Enter writes its name, Delete takes it off.
  - An agent has `addMarker`, `updateMarker`, `removeMarker`, `selectMarker` and `setMarkers`, and reads `markers` and `marker`, the one last pressed.

### 6. The spectrogram
The same primitive, the same time, zoom, caret, selection and edits: `view` says what the lanes draw, `wave` or `spectrogram`. The registry can still serve a `<Spectrogram>` that sets it.
- Its picture (done): the `spectrogram` part, a canvas `gl-spectrogram` draws on the GPU from the samples, for the window shown, one per channel or track. Its silence is the ground under it, its loudest the part's text colour. An edit being made is drawn as its pieces, as the wave's are.
  - `frequencyScale` spaces its rows: `log` from 20 Hz (the default), `mel`, `erb` or `lin`, up to half the sample rate (`core/frequencies.ts`). `frequencies` is the part of that axis shown, `[low, high]` from 0 to 1.
  - The level ruler marks it in hertz, the roundest values first (`10k`, `1k`, `100`, `20`), finer ones where there is room; each mark has `data-frequency`.
  - The ramps and the gain line belong to the wave and are not drawn over it.
  - `view` (`defaultView`, `onViewChange`) and `frequencyScale` (`defaultFrequencyScale`, `onFrequencyScaleChange`) are held by the app or the waveform.
- The frequency axis zoomed and scrolled (done), with `zoomable`: in a spectrogram the level ruler's gestures move `frequencies` (`defaultFrequencies`, `onFrequenciesChange`) in place of the levels.
  - Ctrl or Cmd and the wheel, or a pinch, zooms under the pointer, down to a 64th of the axis; the wheel or a drag scrolls; a double-click shows all of it. Focused, the arrows, Page Up and Page Down scroll, Home and End go to the floor and the top, `+` `-` `0` zoom. Over the sound, up and down scrolls the frequencies while they are zoomed in.
  - The marks follow, finer as it zooms (`1.1k`, `1.2k`...), none under 10 Hz. The ruler's input says what is shown in hertz: `20 to 22k Hz`.
  - An agent has `setView(view)`, `setFrequencyScale(scale)` and `setFrequencies([low, high])`, refused outside a spectrogram, and `showAllLevels()` shows the whole axis there; it reads `view`, `frequencyScale` and `frequencies`.
  - The bench has settings with choices: `view` (Wave, Spectrogram) and `frequency scale` (Log, Mel, ERB, Hz), in the link as `view.spectrogram`; an agent's change of them moves the settings too.
- The pointer reading hertz and decibels (done): with `mod` held over a spectrogram, `aim.frequency` is the frequency under the pointer, in the row it is over, and `aim.decibels` its loudness as drawn, read off the picture (`gl-spectrogram`'s `pick`): the loudest within a few pixels, since a reassigned picture holds its sound in thin lines; -150 dB is silence. `aim.level` is `null` there.
  - The ruler writes them on two lines at the line aimed at, `1.25k` then `-32`, decibels bare as the levels are.
  - An agent's `aim(time, hz, row)` aims at a frequency in a spectrogram, and reads the same keys.
- A box (done): with `mod` held, a drag over a spectrogram selects a time range and a band of frequencies, `band` `[low, high]` in hertz (`defaultBand`, `onBandChange`). A click puts the caret; a caret or a range drawn anew takes the band away.
  - The `box` part draws it in each row it covers, the edited track's or every channel's, and the selection under it gets `data-band`. Its `box-input` says it in hertz, `1k to 4k Hz`: Up and Down move it by a tenth of its span, Page Up and Page Down by its span, `+` and `-` widen and narrow it, Escape lets it go, and Delete too where nothing is edited.
  - Its edits (done), with `editable`, over its band alone; the range and the band stay selected after them.
    - The level handle goes to the top of the box and sets its level: `{ type: "band", boxes, db }`. The picture shows the box at that level while it is dragged, until the engine's samples come.
    - Delete takes it out, `db: null`; R rebuilds it from what is around it, `{ type: "repair", boxes }`, which shows nothing until the samples come.
    - What edits all of the time is off: the fade handles are hidden, the audio is not carried, its length is not changed with Alt.
    - An agent has `gain(db)`, which is the box's while there is one, `removeBand()` and `repairBand()`. `fade`, `crossfade`, `move` and `resize` are refused until `clearBand()`.
    - The bench writes `spectral([low, high], db, { at, d })`, `spectral([low, high], { at, d })` and `repair([low, high], { at, d })`.
  - An agent has `selectBox(range, band)`, `setBand(band)` over the selection and `clearBand()`, refused outside a spectrogram or past half the sample rate; it reads `band`.
- Next, in order:
  - Several boxes (done): `boxes`, each `{ range, band }`, the active one last (`defaultBoxes`, `onBoxesChange`); `selection` and `band` are the active one's.
    - Once there is a box, Alt and a drag draws another beside it; with `mod` too, the first one as well. Alt and a click on a box takes it away. Boxes stay apart when they meet, and ranges of time alone do not stay beside them.
    - An edit is of all of them at once: `onEdit` says `boxes`, with its `range` from the first to the last, and the bench writes a call for each, undone together.
    - Escape leaves the active one alone, then lets its band go.
    - An agent has `addBox(range, band)` and `setBoxes(boxes)`, and reads `boxes`.
  - A range being drawn over a spectrogram becomes a box as `mod` goes down, from where it began; let go, it stays a box, as in audio.js.

### The guides
- Marks over the sound of what a step or an edit sets (done), audio.js's `guides`: `guides` (`defaultGuides`, `onGuidesChange`), drawn by the `guides` part in one colour, never the sound itself (`core/guides.ts`).
  - A line for what is set or kept, a veil for what goes, words once: `range`, `cut` (a stretch, a band, or both), `level` (with `from`, where the peak was), `fade` (its curve, what it takes off), `time`, `frequency`, `box`, `notes` (a tune's) and `pitch` (before and after).
  - Levels and fades show over the wave; frequencies, notes and pitches over a spectrogram. Each is over the track edited, the one named by `track`, or all of them with `every`; `quiet` is fainter, `label` takes the place of its words.
  - `guidesOf(edit, { duration, peak })` says what an edit did, over the sound it made.
  - An agent has `setGuides(guides)`, told why one cannot be drawn, and reads `guides`.
  - The studio marks an agent's edits, or every edit, or none (`guides`), until a press on the sound, another edit or an undo.
  - A step's own guides while it is pointed at (done): the studio shows the script under the sound, a step each edit (`.gain(-6, { at: 1, d: 1 })`, its words as its title). Pointed at, by the pointer or the keys, its guides are over the sound as it is; pressed, they stay until it is pressed again, the sound is pressed, or the edits change. An agent reads the `Script` model's `steps` and `pointed`, and has `point(index)` and `clearPoint()`.

### 7. Looks
- The wave's look (done): `waveLook` (`defaultWaveLook`, `onWaveLookChange`), audio.js's look of a wave: `color` (none, bands as RGB, layers as three bands, centroid, dominant), `fill` (density, cloud, body, rms, flat) and `map`, the colormap of layers, centroid and dominant, temperature by default. A colour every 4 to 8 px, on a grid of the samples so a scroll leaves them in place (`core/tints.ts`, measured once each with `@audio/stft`); silent, a stretch is in the text colour. An agent has `setWaveLook(keys)`.
  - `lanes` (done): a row for each channel (`split`), or all of them in one (`one`), over each other, each in a hue of its own, or in `--waveform-channel-1` and on where the page has one for each. The level ruler, the gain line and the handles have one row with them. Tracks and a spectrogram keep a row each.
  - `weighting` (done): zoomed out, the levels as they are heard, `k` as loud as it sounds (ITU-R BS.1770) or `a` as a sound level meter weighs it (IEC 61672), with `@audio/weighting-k` and `-a`; zoomed in, the samples, one fading into the other from 256 samples a pixel to 64. Weighed once for the samples given, 130,000 at a time so the page keeps its turn (`core/weighting.ts`).
- The spectrogram's look (done): `spectrogramLook` (`defaultSpectrogramLook`, `onSpectrogramLookChange`), audio.js's look: `map` (grey, magma, inferno, viridis, temperature), `gamma` (0.5, 0.75, 1, 1.5), `depth` in dB (60 to 120), `size` (auto, 1024, 2048, 4096) and `method` (frames, reassigned, by band), `core/look.ts`. Grey bent by a gamma is 17 stops of the ink. An agent has `setSpectrogramLook(keys)`, a key at a time, and reads it whole; the bench has a choice for each key.
- What stands around the sound (done): `frameLook` (`defaultFrameLook`, `onFrameLookChange`), in a wave and in a spectrogram. An agent has `setFrameLook(keys)`.
  - `ruler`: the times with their ticks (`labels`), `ticks` alone, or `none`; it is pressed and dragged all the same.
  - `grid`: `lines` at the rulers' marks, `paper`, the same lines twice as strong with squares of 12 px or more between them and the rows' edges, never finer than a sample, or `none`.
  - `edges`: the sound fades out at an edge of the window it runs on past (`faded`), or stops (`cut`). The `edges` part says which with `data-start` and `data-end`, and takes the page's colour.
  - `clipping`: what is at full scale or past it is `marked` or not (`none`). The `clipping` part draws a line at the foot of the row along each stretch, a cross where it first goes past full scale up and down, and a tint past full scale once the levels show it. An agent reads the stretches as `clipping`, 32 at most, the nearest joined.

The pure parts are written, ready to wire as audio.js defines them: `core/fills.ts` (density, cloud, body, RMS, flat, as gl-waveform's options), `core/colormaps.ts` (grey, magma, inferno, viridis, temperature, over `core/oklab.ts`), `core/weighting.ts` (none, K, A), `core/spectral-color.ts` (centroid and dominant on the octaves from 100 Hz to 10 kHz, bands split at 600 Hz and 4 kHz).
Every way audio.js draws a sound, each a setting of the bench: the fill (density, cloud, body, RMS, flat), colour by frequency with a colormap, every channel in one lane, weighting, and what stands around it (below).

### Then
what is left in each "Not yet" above.

### Not here
- The bar visualizer of levels: it is not a waveform, and comes back as an element with a name of its own, if ever.
