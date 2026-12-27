# Engine

The audio engine's state, and the line of the interface that reports it.

### ENG-001 The engine line
A line of the interface shows the engine's state (running, suspended, closed or interrupted), its sample rate, its output latency in milliseconds, and whether the project is saved. Where the browser measures them, it also shows the render load, the share of each render quantum's time spent rendering (`renderCapacity`), and how many times the sound went short since the engine started (`playbackStats`), lit once there is one. A browser that measures neither shows neither.
Test: apps/daw/test/browser/run.ts "ENG-001"

### ENG-002 Waking up
Browsers keep audio asleep until the page is used: the engine starts suspended, says so, and wakes on the first press of a key or a pointer, without that press being lost (a Space that wakes it also starts playback).
Test: none yet (#999)

### ENG-003 Interrupted
When the system takes the audio away (another app, a call), the line says so and playback stops; the engine comes back when it can, and playback does not restart by itself. A change of output, which puts the audio to sleep an instant, stops nothing.
Test: apps/daw/test/browser/run.ts "ENG-003"

### ENG-004 One clock
The audio clock is the only clock of playback: the playhead, the notes and the clips all read it, never a timer of the page.
Test: apps/www/src/registry/lib/engine/playback/render.test.ts "ENG-004"; apps/www/src/registry/lib/engine/playback/transport.test.ts "TRN-009"
