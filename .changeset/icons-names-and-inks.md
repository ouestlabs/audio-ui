---
"@audio-ui/icons": minor
---

**Breaking:** an icon takes the name other sets give the same picture, so a name found in one finds the glyph here: Lucide's where it has the icon, else Phosphor's, and audio.js's for the icons of its modules. A catalog entry's `name` is in kebab-case (`fast-forward`), its `glyph` in camelCase (`glyphs.fastForward`, where it was `glyphs.fastforward`), and its new `component` names its React component (`FastForwardIcon`). Renamed: `Chevron` to `ChevronRight`, `Cut` to `Scissors`, `Paste` to `Clipboard`, `Drop` to `Droplet`, `More` to `Ellipsis`, `Unlock` to `LockOpen`, `Restore` to `RotateCcw`, `Grid` to `LayoutGrid`, `Rewind` to `SkipBack`, `End` to `SkipForward`, `Sparkle` to `Sparkles`, `MicSlash` to `MicOff`, `Sine`, `Square`, `Sawtooth` and `Triangle` to `WaveSine`, `WaveSquare`, `WaveSawtooth` and `WaveTriangle`, `Peak` to `Peaking`, `Signature` to `TimeSignature`, `Tape` to `CassetteTape`, `Vinyl` to `VinylRecord`, `XYPad` to `XyPad`, `WaveArea` to `Wavearea`, and `Fourier`, `Periodic` and `Overlap` to audio.js's `FourierTransform`, `PeriodicFunction` and `Window`.

New: `ChevronUp`, `ChevronDown`, `ChevronLeft`, `ArrowLeft` and `ArrowRight`; `Legato`, `Invert`, `Chance`, `Select` and `Fold` for the notes of a piano roll; and `Simplify` for the points of an automation lane.

The inks: every glyph has its accent, on the part it is about, but the marks of an interface (a check, a plus, a minus, an x, the ellipsis, the arrows and the chevrons), which draw none. The chrome of an app (Files and Interface) is drawn in lines, with no filled body but a point, like a slider's thumb, and a bar at most 3 thick: `SlidersHorizontal` fills its thumbs. A line that runs through a point stops short of it, with the ground cut around the point.
