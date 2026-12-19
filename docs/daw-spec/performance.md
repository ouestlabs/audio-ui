# Performance targets

Numbers `apps/daw` must reach on the machine they were measured on, against the reference DAW measured there too. Each target says how it is measured, so it can be taken again after a change.

The machine: a MacBook Air (M1, 16 GB), macOS 27, Chrome, a USB output at 48 kHz. The installed reference is a version built for Intel processors only, so it runs translated (Rosetta 2) on this machine: its figures are pessimistic, and are written down as such.

`apps/daw/test/perf/run.ts` takes the measures in Chromium, muted, against the built app (`bun run build`, `bunx vite preview --port 4173`, then `bun run test:perf`). Times are read off the audio clock: a sound scheduled at a context time is heard at the page time `getOutputTimestamp` maps it to, which counts the output's latency. The sets it plays are generated: tracks of one made-up take, an equalizer and a compressor on each.

The figures under **Measured** were taken on 2026-12-18 on the workstation over the models, in Chromium, on the default output at 48 kHz, with other programs running on the machine. Those of the previous version (2026-11-03 to 2026-11-06) are kept where they say more.

### PRF-001 Output latency
The engine's output latency (`baseLatency` + `outputLatency` of its context, the Chrome default `latencyHint: "interactive"`) is at most the overall latency the reference reports at its default buffer, on the same output.
Measure: `apps/daw/test/perf/run.ts "PRF-001"`, the figures of the engine line (ENG-001); the reference's audio settings (OBS-010).
Measured: 21.3 ms (base 5.3 ms, output 16.0 ms). The reference's figure waits for OBS-010.

### PRF-002 From a key to the sound
From a key press (its event time) to the first frame of the note it plays leaving the output: at most 1.5 times the output latency.
Measure: `apps/daw/test/perf/run.ts "PRF-002"`: 20 presses on a key of the piano roll, from the press's `timeStamp` to when the note is heard.
Measured: median 18.3 ms, worst 30.3 ms, against a target of 32.0 ms. Met.

### PRF-003 Start latency
From the press of Play to the first frame of the arrangement at the output: at most 20 ms plus the output latency.
Measure: `apps/daw/test/perf/run.ts "PRF-003"`, with 32 tracks loaded: 15 presses of Space, from the press's `timeStamp` to when the frame the play was scheduled at is heard. It also checks that the lead a play takes covers twice the longest a message takes to reach a worklet while the tracks play, so no track hears of a play after its first frame (TRN-015).
Measured: median 37.3 ms, worst 38.3 ms, against a target of 41.3 ms. Met. A play is scheduled 20 ms ahead; at 30 ms, as it was, the median was 46.5 ms, over the target. A message reaches a worklet 5.3 ms at worst after the frame the engine reads, so the lead covers it more than three times.
The first play of the page is told apart: it builds the engine and wakes the audio, and reaches the output about 210 ms after the press.

### PRF-004 Tracks held
N stereo audio tracks playing at once, each through M devices, play 10 minutes with no dropout: the render load the browser reports (DevTools protocol, `WebAudio.getRealtimeData`) stays under 80 % at its peak, and no glitch is counted. N and M are set where the reference holds the same set without a dropout, on this machine (OBS-011).
Measure: `apps/daw/test/perf/run.ts "PRF-004"`, on sets of 8, 16 and 32 tracks: the render load sampled each second, and the underruns `AudioContext.playbackStats` counts.
Measured, 30 s each: 8 tracks peak 16 %, mean 13 %, two underruns (G-027); 16 tracks peak 33 %, mean 28 %, none; 32 tracks peak 85 %, mean 64 %, none. Met at 16 tracks; at 32 the peak is over the 80 % asked, where the previous version held 70 % over 10 minutes. N and M are set against the reference once OBS-011 is in.

### PRF-005 Export speed
A reference arrangement (16 stereo tracks, 3 minutes, an equalizer and a compressor on each, a reverb and a delay on two returns) renders in no more time than the reference takes to export the same set.
Measure: `apps/daw/test/perf/run.ts "PRF-005"`, from the press of Export to the file; the reference timed by hand (OBS-012).
Measured: 64.4 s, 2.8 times faster than real time; the previous version took 41.7 s. The comparison waits for OBS-012.

### PRF-006 Memory
The user's longest set, 17 stereo stems of 11 min 48 s at 48 kHz, plays whole under 1.5 GB for the tab.
Measure: `apps/daw/test/perf/run.ts "PRF-006"`: 17 stems of `PERF_STEM_SECONDS` each, in a profile on disk (a context of the test keeps its storage in memory), then the resident memory of the tab's process opened, and while it plays.
Measured: stems of 60 s (374 MB decoded), 335 MB opened, 484 MB playing; stems of 120 s (747 MB decoded), 349 MB opened, 524 MB playing; no underrun. Each stem is kept in its file and streamed (CLP-025), so the tab grows by its leaves alone, about 4 MB a stem of 11 min 48 s; before, the samples were held decoded in memory, 671 MB opened and 757 MB playing for the stems of 60 s. The whole set, 4.6 GB written to the storage, waits for a machine with room for it.
Status: met on the stems measured (#999). The previous version held 495 to 525 MB.

### PRF-007 The interface keeps up
During playback with N tracks, the page draws at the display's rate: no task longer than 50 ms, and meters and playhead move without React rendering on each frame. While the position runs, the playheads glide on an animation the compositor runs and the meters glide to each level, so a frame of playback writes no style to them. A clip opens on its notes a batch at a time, and a play or a stop draws none of them again. A zoom of its notes restyles none of them: the lane's width alone changes, and each step stretches the box they are in and the grid's lines, which lays none of them out and paints none of them again, until the zoom rests.
Measure: `apps/daw/test/perf/run.ts "PRF-007"`: over 30 s of 16 tracks playing, the long tasks, React's commits (through the hook its developer tools use) and the gaps between frames.
Measured: no long task, no React commit, 60 frames a second, the longest gap 33.3 ms. Met. With a clip of 574 notes open, at a quarter of the processor's speed (2026-12-19): a play or a stop makes no task over 50 ms, where it made one of 130 to 190 ms; opening the clip takes tasks of at most about 190 ms, then 110, where it was one of 1040 (#1012, #1025). At full speed the first notes show within 50 ms and all of them within 300. A zoom of those notes while they play, at full speed: 31 to 37 frames a second, the longest gap 100 ms, where it was 15 and 570 to 770 ms. With the notes stretched through each step (#1028), measured in turn with the previous version on a loaded machine, the graphics card on: 30 to 55 frames a second where it made 22 to 32, the longest gap 50 to 83 ms where it was 100 to 150, and per step layout, pre-paint and paint about 13 ms where they took 28. Without the graphics card, the grid's lines, a background painted again at each step, take most of what is left: 27 to 39 frames a second with them, 47 to 59 without. Since the lines are on a layer the zoom stretches too, and a change of their step draws no note, key or row again (#1031): without the graphics card, 45 to 52 frames a second while the clip plays and 49 to 59 stopped, where the previous version made 28 to 37 and 39 to 43, the longest gap 50 ms; at rest the roll is the same as before to the pixel. With the playheads and the meters on animations the compositor runs (#1012), the same clip playing for 3 s, three runs each: the compositor's layer update takes 4 to 5 ms where it took 155 to 265, style 25 to 36 ms where it took 57 to 86, and the main thread is busy 9 to 13 % of the time where it was 15 to 24 %. A playhead zoomed in to 768 px a second keeps within 0.2 px of a straight line, setting out again 3 times in 2 s. With the meters measuring only the samples played since the last frame, a loudest-sample loop five times faster, the automation readouts found once and an automated parameter left alone when its value has not changed (#929), sebene playing at a quarter of the processor's speed, three runs each: the frame callbacks take 234 to 314 ms over 4 s where they took 427 to 759, and the main thread is busy 28 to 38 % of the time where it was 35 to 63 %. A zoom of the arrangement renders the playheads and the lanes once in ten steps where it rendered them at each step, and its script time over 64 steps is 552 to 693 ms where it was 682 to 818, the lanes the same to the pixel.
Test: apps/daw/test/browser/run.ts "PRF-007"

### PRF-008 Warp modes on the audio thread
A render quantum has 2.67 ms at 48 kHz, and a clip that stretches time stays inside it. Beats costs what Repitch costs. Tones lines each grain up on the last, on whole frames; each clip does that work at a moment of its own, so clips that start together do not spend it in one block.
Measure: `apps/www/src/registry/lib/engine/playback/render.bench.ts` (the renderer alone, under Bun, decoded or streamed), and `apps/daw/test/perf/run.ts "PRF-008"` (the app's load sets, each clip 1.12 times slower than recorded, through an equalizer and a compressor, 30 s per mode). Both are run when a phase is done, not on each change.
Measured, 30 s each, load mean and peak: Repitch 8 tracks 14 % and 21 %, 16 tracks 33 % and 45 %; Beats 8 tracks 15 % and 19 %, 16 tracks 30 % and 37 %; Tones 8 tracks 18 % and 23 %, 16 tracks 42 % and 68 %, with three underruns. At 32 tracks every mode falls behind: 24 underruns in Repitch, 70 in Beats, 382 in Tones, the peak from 91 to 99 %. Met at 16 tracks for Repitch and Beats; Tones is at its limit there. The renderer alone, on the previous version, 16 streamed tracks: median 0.33 ms in Repitch, 0.37 in Beats, 0.83 in Tones under Bun.
