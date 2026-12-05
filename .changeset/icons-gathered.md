---
"@audio-ui/icons": minor
---

Icons: 117 new icons, 180 in all. The tools of an arrangement and their menus (`Split`, `Join`, `Fade`, `Takes`, `InsertTime`, `AddAudioTrack`, `Cut`, `Copy`, `Paste`, `Trash`, `Lock`…), the transport's (`Rewind`, `PunchIn`, `PunchOut`, `CountIn`, `AutomationArm`), and audio.js's icons of what its modules and utilities do to a sound, in five new categories: Files, Analysis, Restoration, Synthesis and DSP. `Loop` is two arrows going round, and `Metronome` has its needle, a shape named `needle` (`data-part`) that an app can swing.

Two providers: `@audio-ui/icons/vue` (`iconVNode`) and `@audio-ui/icons/dom` (`iconElement`), and `GlyphIcon` in React, which draws a glyph given as data. Every provider takes `parts`, the attributes of the shapes a glyph names. A shape can be `soft` (the quieter ink), `cut` (it hides what is drawn before it) and carry `attrs` of its own. `svgAttribute` names a drawn node's attribute as SVG spells it, and `toSvg` writes `maskUnits` as it should.
