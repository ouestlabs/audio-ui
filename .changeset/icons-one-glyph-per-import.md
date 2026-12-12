---
"@audio-ui/icons": minor
---

One icon ships one glyph. Each glyph is a named export of `@audio-ui/icons/glyphs` (`import { play } from "@audio-ui/icons/glyphs"`), and the package is built as its own modules, so a bundler keeps only the glyphs a file imports: one glyph and `GlyphIcon` weigh about 1 KB gzipped, where `glyphs.play` shipped the whole set (49 KB). A named React icon (`PlayIcon`) imports its own glyph alone. The catalog and the glyphs of audio.js's modules have entries of their own, `@audio-ui/icons/catalog` and `@audio-ui/icons/audiojs`. `glyphs` and `catalog` are still exported by `@audio-ui/icons`, so existing imports keep working.
