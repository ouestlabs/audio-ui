# @audio-ui/icons

## 0.3.0

### Minor Changes

- 7616510: Icons: one style for every glyph, the style of audio.js's module icons, and 160 new icons, 223 in all.
  
  **Breaking:** `weight` is removed, with `IconWeight` and `WEIGHTS`. Every glyph is drawn once: a 1.5 line in the field 2 to 22 of the 24 grid, square ends where it draws a sound as bars, filled bodies, the soft ink (the text's color at 45% opacity) for what gives context, and at most one accent. The accent takes `--icon-accent`, and red, for recording only, takes `--icon-record`; both fall back to the text's color. `draw(glyph, id)` takes the name of the masks as its second argument, and a shape is `{ tag, attrs, ink?, kind?, cut? }`. The glyphs are computed from what they draw (a filter from its transfer function, a sound from its peaks) by `scripts/glyphs`, which writes `src/core/glyphs.ts`, and every one keeps the set's spec (`scripts/glyphs/style-spec.json`: the ink within 1.25 to 22.75, three stroke widths, two dot sizes, corners of 1 or 2, a weight band, a centred box), which the tests measure.
  
  **Breaking:** the Docs category is removed, its icons filed by what they draw: `Dial` in Controls, `Note` in MIDI, `Insert` in Effects, `TuningFork` in Analysis, `Crate` in Files, and `Shapes`, `Braces`, `Grid` and `Contrast` in Interface. `Midi` moves to MIDI.
  
  New: the tools of an arrangement (`Split`, `Join`, `Fade`, `Takes`, `InsertTime`, `AddAudioTrack`, `Reverse`…), the transport's (`Rewind`, `PunchIn`, `PunchOut`, `CountIn`, `AutomationArm`), and audio.js's icons of what its modules and utilities do to a sound, in five new categories: Files, Analysis, Restoration, Synthesis and DSP. Three more new categories: Mixing (`Solo`, `Mute`, `Arm`, `Monitor`, `Pan`, `Volume`, `Send`, `Bus`, `Group`, `Master`, `Phase`, `Width`, `Freeze`, `Bounce`), MIDI (`Velocity`, `Quantize`, `Chord`, `Scale`, `Arpeggiator`, `PitchBend`, `ModWheel`, `Sustain`) and Interface, the marks of any interface (`Check`, `Cut`, `Copy`, `Paste`, `Trash`, `Lock`, `Plus`, `Chevron`…); effects (`Limiter`, `Gate`, `DeEsser`, `Chorus`, `Flanger`, `Phaser`, `Tremolo`, `Bitcrusher`, `Vocoder`, `Lfo`, `Sidechain`), instruments (`Sampler`, `DrumMachine`), the transport's `FastForward`, `End`, `PreviousMarker` and `NextMarker`, and `Locator`, `Signature`, `Compare`, `AddRack`, `Process`, `ZoomIn`, `ZoomOut`, `ImportAudio`, `ExportAudio` and `MidiToAudio` beside `AudioToMidi`. `Loop` is two arrows going round, `Metronome` has its needle, a shape named `needle` (`data-part`) that an app can swing, and `Mic`, `MicOn` and `MicSlash` are one microphone in three states.
  
  Two providers: `@audio-ui/icons/vue` (`iconVNode`) and `@audio-ui/icons/dom` (`iconElement`), and `GlyphIcon` in React, which draws a glyph given as data. Every provider takes `parts`, the attributes of the shapes a glyph names. `svgAttribute` names a drawn node's attribute as SVG spells it, and `toSvg` writes `maskUnits` as it should.

## 0.2.1

### Patch Changes

- 34db45a: The npm pages link to the docs on www.audio-ui.dev instead of the source folders on GitHub, and their keywords say what the packages hold: knobs, faders, meters, waveforms, piano rolls, MIDI and Web Audio. `@audio-ui/react` describes itself by its primitives.

## 0.2.0

### Minor Changes

- 0c18239: Icons: `curveGlyph` and `CurveIcon` draw a function. `curveGlyph(fn, { from, to, min, max })` returns the glyph of a curve on the 24 grid, with the margin of the other icons; `CurveIcon` (from `@audio-ui/icons/react`) renders it with a `weight` and a `size`, so a button can draw what a device's own function does, in the style of the rest of the set.

## 0.1.0

### Minor Changes

- 1e69581: Icons: the first release. 63 glyphs for audio interfaces (a knob, a fader, a rack unit, a piano, the shape of a filter, a wave that dies away), one thin stroke on a 24 grid, in four weights (`regular`, `bold`, `duotone`, `fill`). `@audio-ui/icons` is data for any framework: the glyphs, the `catalog` with each icon's category and the words to find it by, `toSvg` for the text of an SVG file and `draw` for the same drawing as plain nodes. `@audio-ui/icons/react` is the React components, named for what they draw (`KnobIcon`, `LowpassIcon`).
