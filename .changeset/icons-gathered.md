---
"@audio-ui/icons": minor
---

Icons: one style for every glyph, the style of audio.js's module icons, and 114 new icons, 177 in all.

**Breaking:** `weight` is removed, with `IconWeight` and `WEIGHTS`. Every glyph is drawn once: a 1.5 line in the field 2 to 22 of the 24 grid, square ends where it draws a sound as bars, filled bodies, the soft ink (the text's color at 45% opacity) for what gives context, and at most one accent. The accent takes `--icon-accent`, and red, for recording only, takes `--icon-record`; both fall back to the text's color. `draw(glyph, id)` takes the name of the masks as its second argument, and a shape is `{ tag, attrs, ink?, kind?, cut? }`. The glyphs are computed from what they draw (a filter from its transfer function, a sound from its peaks) by `scripts/glyphs`, which writes `src/core/glyphs.ts`, and every one keeps the set's spec (`scripts/glyphs/style-spec.json`: the ink within 1.25 to 22.75, three stroke widths, two dot sizes, corners of 1 or 2, a weight band, a centred box), which the tests measure.

New: the tools of an arrangement and their menus (`Split`, `Join`, `Fade`, `Takes`, `InsertTime`, `AddAudioTrack`, `Cut`, `Copy`, `Paste`, `Trash`, `Lock`…), the transport's (`Rewind`, `PunchIn`, `PunchOut`, `CountIn`, `AutomationArm`), and audio.js's icons of what its modules and utilities do to a sound, in five new categories: Files, Analysis, Restoration, Synthesis and DSP. `Loop` is two arrows going round, `Metronome` has its needle, a shape named `needle` (`data-part`) that an app can swing, and `Mic`, `MicOn` and `MicSlash` are one microphone in three states.

Two providers: `@audio-ui/icons/vue` (`iconVNode`) and `@audio-ui/icons/dom` (`iconElement`), and `GlyphIcon` in React, which draws a glyph given as data. Every provider takes `parts`, the attributes of the shapes a glyph names. `svgAttribute` names a drawn node's attribute as SVG spells it, and `toSvg` writes `maskUnits` as it should.
