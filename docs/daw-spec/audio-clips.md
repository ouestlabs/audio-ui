# Audio clips

How an audio clip turns its recording into frames: which frames of the recording, at what gain. The warp modes that stretch time without changing pitch are phase 4; this chapter holds the repitch mode, where speed and pitch change together.

### CLP-001 Neutral playback
A clip at 0 dB with no fade, not stretched, whose recording is at the engine's sample rate, played through a track at unity and centre, comes out bit-identical to its recording.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-001"

### CLP-002 Gain
The clip's gain, in dB, multiplies each of its frames by 10^(gain/20).
Status: partial: OBS-002 gives the reference's range and default; a clip goes from -70 to +24 dB today (CLP-030).
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-002"

### CLP-003 Fade-in
From the clip's start, over its fade-in length, the gain rises from 0 to 1 along the fade's shape (linear, fast, slow or smooth). The first frame of a fade-in is silent.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-003"

### CLP-004 Fade-out
Over the clip's fade-out length, up to its end, the gain falls from 1 to 0 along the shape, the curve of the fade-in played backwards.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-004"

### CLP-005 Fades fit
A fade-in and a fade-out never overlap: together they are as long as the clip at most.
Test: apps/www/test/primitives/timeline-suite.ts (the registry's timeline/clip.ts)

### CLP-006 Fades on clip edges
A clip laid down gets a fade of 4 ms at each edge (or half its length when shorter), which can be edited, and a cut gives an audio clip one each side of it. Delete or Backspace on a fade's handle sets it back to 4 ms; dragged to nothing, it stays at nothing. It applies to clips made from now on: a project already saved keeps its fades.
Test: apps/www/test/registry/lib/arrangement/arrangement-session.test.ts "CLP-006"; apps/www/test/primitives/timeline-suite.ts "Delete on a fade puts it back to its default"; apps/daw/test/browser/run.ts "CLP-006"

### CLP-007 Loop
A looped clip plays from where it starts in its recording to the loop's end, then the loop again and again, for as long as the clip lasts. Each pass starts on the frame after the last one of the pass before.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-007"

### CLP-008 Reverse
A reversed clip plays the same stretch of its recording, backwards: its region and its loop are mirrored onto the reversed recording, so what it played from first it now plays last.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-008" (the mirror); apps/www/src/registry/lib/models/player/playback.test.ts "mirrors a reversed clip"

### CLP-009 Repitch
Between two warp markers, the recording plays at the speed that takes it from one to the other, and its pitch moves with the speed: twice as fast is an octave up. Past the first and the last marker it keeps the speed of the stretch next to it.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-009"

### CLP-010 Interpolation
A clip played at a speed other than 1, or from between two frames, reads its recording through an interpolator. Frames read at speed 1 on whole frames are copied as they are (CLP-001).
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-010"

### CLP-011 Recordings at another sample rate
A recording at another sample rate than the engine's is converted to the engine's when it is decoded. The conversion is not neutral.
Test: apps/www/src/registry/lib/engine/files/audio-decode.test.ts "at the context's own rate"

### CLP-012 Mono recordings
A mono recording plays at full level in both channels: a track's chain is always stereo.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-012"

### CLP-013 Transpose
In Beats or Tones, a clip plays `transpose` semitones from its pitch, at the speed its warp gives it. In Repitch the transpose does nothing: its speed is its pitch.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-013"

### CLP-014 Crossfades
Two clips of sound that meet on a track can be crossfaded, over a length or as far as the time selection goes over their edges: each plays on under the other, as far as the later one's source holds, both fading over the same stretch. A fade dragged or an edge trimmed keeps the crossfade on both clips, and it goes when a clip leaves. In a `.dawproject` file it goes out as the fades it is.
Test: apps/www/src/registry/lib/models/clips/clips.test.ts "crossfades two clips that meet"; apps/www/src/registry/lib/models/player/playback.test.ts "fades both clips of a crossfade over it"

### CLP-015 Warp modes
A clip plays in one of three warp modes. Repitch keeps the speed and the pitch together (CLP-009), and is what a clip with no mode plays. Beats and Tones keep the pitch whatever the speed. A clip with no warp and no transpose is copied as it is in any mode (CLP-001).
It is picked in the clip view's bar, one step of undo, or by the page agent (`clips.warp`); in Beats and Tones the clip transposes there too, its speed kept. Its sound's tempo, in the same bar, says how many of the song's beats a second of it lasts.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-015"; apps/www/src/registry/lib/models/clips/clips.test.ts "a clip of sound's warp"; apps/daw/test/browser/run.ts "CLP-019 and CLP-015"

### CLP-016 Beats
Beats plays slices of the recording, a sixteenth note long by default, each at its own speed from where the warp places its start: what a slice holds, such as a drum's attack, sounds as it was recorded. Slowed down, a slice stops where the next begins; sped up, it is cut. The next slice crosses in just before its start, so an attack on its start is at full level. Where a slice falls is worked out from its frame alone, so a jump, a loop and an export all play the same.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-016"

### CLP-017 Tones
Tones plays grains that overlap, each lined up on the sound of the one before it, so a held note keeps its pitch and its level. The lining up goes grain by grain from the clip's start or from where playback began: an export from its start is the same every time, and a play from the middle can differ from it in phase, not in pitch or time.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "CLP-017"

### CLP-018 Transients and tempo
A recording's transients are where its notes and beats begin: frames where its level rises sharply, found to the sample. Its tempo is read from how its onsets repeat (spectral flux, a comb of tempos from 60 to 200 BPM), then the beat grid is fitted on its transients, to a hundredth of a BPM, with the first beat where it falls. A recording whose sound does not change at least once a bar at that tempo (silence, noise, a held chord, a single hit) has none: a change is an onset where a quarter of the spectrum is new, so a groove whose level is held even by a compressor keeps its tempo. Measured on 2026-11-09 on 27 drum grooves of human drummers played to a click (Groove MIDI Dataset) and 3 loops: 24 read at their tempo, 6 at its double or half, none wrong; the transients alone found no tempo in 19 of them.
Test: apps/www/src/registry/lib/engine/analysis/beat.test.ts "CLP-018"; apps/www/src/registry/lib/engine/analysis/recording.test.ts "CLP-018"

### CLP-019 Warp on import
A file dropped in is warped in Beats when its tempo can be told, so it plays in time at the arrangement's. A short file taken as a well-cut loop of 1, 2, 4, 8 or 16 bars (one of them gives a tempo within 4 % of the estimate, or of its double or half) takes the tempo its length gives, with a warp marker at its start and one at its end. Any other gets a marker on the first beat of each bar, each moved onto the transient within an eighth of a beat of it, and the clip starts on its first beat. A file with no tempo plays as recorded. Warp files on import, in the Record settings and on by default, turns this off: every dropped file then plays as recorded, as a voice or an ambience would want.
Its tempo and the stretches between its markers become the sound's tempo and tempo changes, its clip starting on its first beat. Reading a file of three minutes takes about 0.7 s, while its outline shows where it lands.
Deviation: the reference also warps files it reads as one-shots; here a single hit has no tempo and plays as recorded.
Test: apps/www/src/registry/lib/engine/analysis/beat.test.ts (autoWarp); apps/www/src/registry/lib/models/sources/warp.test.ts "CLP-019"; apps/daw/test/browser/run.ts "CLP-019 and CLP-015"

### CLP-020 A waveform at any zoom
An audio clip's waveform on its track has a column per pixel of the screen at any zoom, with no gaps between them, each from its lowest sample to its highest, so a lopsided sound shows lopsided. A reversed clip is drawn backwards, a looped one again at each turn. It draws only what the view shows, so a zoom or a scroll costs the same whatever the clip's length, and follows a zoom in the frame it happens, not once it stops.
Test: apps/www/src/registry/lib/models/arrangement/clip-content.test.ts; apps/daw/test/browser/run.ts "CLP-020"

### CLP-021 The source in the clip view
Over the clip view's waveform, a range holds what the clip plays of its source, or its loop: a handle at each end to drag, and the sound outside it dimmed. Dragged, they trim the clip, its sound staying where it was on the arrangement.
Test: apps/www/src/registry/lib/models/clip-view/clip-view.test.ts "trims an audio clip in its source"; apps/daw/test/browser/run.ts "CLP-021"

### CLP-032 Warp markers in the clip view
A sound's warp markers lie in a strip over its waveform in the clip view, each named by the bar and beat it pins. M puts one at the caret, on the arrangement's step nearest the beat that moment falls on, so a transient put there lands on the grid. A marker dragged along the strip pins another moment of the sound on its beat, the sound either side stretching to meet it, the other markers and the sound's end staying on their beats; Delete on a marker takes it away, the sound between the markers either side then stretching evenly. A marker stays between its neighbours, with the sound between two of them from 20 to 999 BPM. Each is one step of undo, kept with the project, and read by an agent (`sources.pin`, `sources.unpin`). The Tempo field says the tempo of the stretch before the first marker.
Deviation: the reference shows a warped clip in beats, a marker dragged moving its beat; here the clip view shows the sound in seconds, so a marker dragged moves the moment of the sound on its beat.
Test: apps/www/src/registry/lib/models/sources/warp.test.ts "CLP-032"; apps/daw/test/browser/run.ts "CLP-032"

### CLP-022 Folding a clip box
**Withdrawn**: the clip view has one bar and no boxes to fold.

### CLP-023 Fade handles
A clip's fade handles sit at the top corners of its body, under its name, and its fades are drawn over its body alone: neither hides a letter of its name.
Test: apps/daw/test/browser/run.ts "CLP-023"

### CLP-024 Samples up close
The clip view zooms in past the detail of a recording's peaks, down to about 16 px between two samples: each column of the waveform spans its lowest and highest sample, and past one sample per pixel the waveform is a line through the samples. A zoom or a scroll draws in the frame it happens.
A stereo recording is drawn in one row, or a row a channel with Split channels, in the clip view's bar.
Test: apps/daw/test/browser/run.ts "CLP-024"

### CLP-025 A streamed recording
A sound of a minute or more, of one or two channels, kept in the browser's storage, is read from its file as it plays, in pages loaded ahead of the playhead, and from where a play would start while stopped; a shorter one, a loop or a hit, is read from memory and starts at once. Each version of a sound's samples is a file of its own: an edit writes a new file, and the file of a version the project no longer holds is removed once nothing reads it, so a file read as it plays never changes. Such a sound, dropped or opened, is not held in memory: it is decoded one file at a time, written to its file, and let go. Its clip is drawn on the GPU from its leaves, the lowest and highest sample, the sum of squares and the count of every 256 frames, made as it is written and kept beside it; the clip view reads its samples when it shows it, and an export streams it from its file. The file is opened to be read only, so the player, an export and every tab on the project read it at once. A sound a pad plays stays in memory.
Status: met (#999, #1017, #1019, #1021). A take recorded or a sound edited is kept in its file once the autosave wrote it, the transport stopped, its samples let go, in every step of undo too. The first sound of an edited sound, which its edits are made over, is kept in a file the document names: a long one is read back when an edit needs it and let go after, and a sound edited before a reload is edited again. What the engine's steps made of an edit of a long sound is kept in the page's own files, not in memory (#1021).
Test: apps/daw/test/browser/run.ts "CLP-025"; apps/daw/test/storage.test.ts; apps/daw/test/project-file.test.ts

### CLP-026 The source's views
The clip view's View menu, in its bar, draws the source as its wave, its spectrogram with its frequency axis, or the notes heard in it; the view stays from clip to clip.
Test: apps/daw/test/browser/run.ts "CLP-026"

### CLP-027 Many clips on the GPU
However many audio clips the arrangement holds, each draws its waveform.
Test: apps/daw/test/browser/run.ts "CLP-027"

### CLP-028 Processing the source
The clip view's Process menu, in the bar over its sound, makes the audio editor's edits of the sound: Reverse and Normalize; Repeat, Add silence, Pan, Dither, Stretch, Pitch and Speed, each at a few values; and every filter and every repair of its list that learns nothing, at their first values. An edit is made over the selection, or with none over what the clip plays, its loop or its stretch, and read by the clip as a sound of its own, one step of undo, the other clips of that recording left as they were. When it changes the length, what follows comes sooner or later and what the clip plays inside it is scaled with it: a clip that reached the end of its source still does after Repeat, Add silence, Stretch or Speed. An edit that cannot be made says why in the bar.
Test: apps/www/test/registry/lib/editing/clip-editor.test.ts "a process of the engine's list"; apps/daw/test/browser/run.ts "CLP-028"

### CLP-029 Editing the sound
The clip view edits its sound as an audio editor does. A drag on the sound selects a stretch of it, a press puts the caret down, Shift extends the selection. A right-click opens Cut, Copy, Paste, Delete and Crop, and their keys run them while the sound has the focus, then Fade in and Fade out, over the whole selection, and Louder and Quieter, by 3 dB. The selection's handles fade it and set its level too. With nothing selected, an edit takes what the clip plays, its loop or its stretch. The edit is read by the clip as a sound of its own, one step of undo, the other clips of that recording left as they were; what the clip played moves with the sound. Escape lets go of the selection first. An edit that cannot be made says why in the bar.
Test: apps/www/test/registry/lib/editing/clip-editor.test.ts; apps/daw/test/browser/run.ts "CLP-029"

### CLP-030 A clip's gain
An audio clip has a gain of its own, from -70 to +24 dB, 0 by default: what it plays is that much louder or quieter, before its track's fader, in playback and in an export alike. It is set in the clip view's bar, dragged or typed, one step of the history once the gesture ends, or by the page agent (`clips.gain`). A MIDI clip has none. A project of the previous version brings its clips' gains in, in dB.
Test: apps/www/src/registry/lib/models/clips/clips.test.ts "a clip's gain", apps/www/src/registry/lib/models/player/playback.test.ts "plays a clip at its own gain", apps/daw/test/older-project.test.ts

### CLP-031 A MIDI clip's transposition
A MIDI clip plays its notes a whole number of semitones up or down, from -48 to +48, 0 by default, each note held between 0 and 127; its notes stay as written in the editor, and its title says how far, as "Verse (+3 st)". It is set in the clip view's bar, or by the page agent (`clips.transpose`). A clip of sound transposes in Beats or Tones (CLP-015). A project of the previous version brings its MIDI clips' transpositions in.
Test: apps/www/src/registry/lib/models/clips/clips.test.ts "a clip's transposition", apps/www/src/registry/lib/models/player/playback.test.ts "plays a transposed clip's notes"
