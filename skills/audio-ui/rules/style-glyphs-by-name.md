---
title: Import a glyph by its name
impact: MEDIUM
impactDescription: a page ships the icons it draws, not the whole set
tags: icons, glyphs, bundle
---

## Import a glyph by its name

`@audio-ui/icons/glyphs` exports each glyph under its own name, and a bundler keeps only those a file imports. The `glyphs` object of `@audio-ui/icons` holds the whole set: one glyph read from it ships all of them, about 130 KB minified for a play button.

**Incorrect:**

```tsx
import { glyphs } from "@audio-ui/icons";
import { GlyphIcon } from "@audio-ui/icons/react";

<GlyphIcon className="size-4" glyph={glyphs.loop} />
```

**Correct:**

```tsx
import { loop } from "@audio-ui/icons/glyphs";
import { GlyphIcon, PlayIcon } from "@audio-ui/icons/react";

<GlyphIcon className="size-4" glyph={loop} />
<PlayIcon className="size-4" /> {/* a named icon imports its glyph alone */}
```

A name the file already uses takes an alias: `import { loop as loopGlyph } from "@audio-ui/icons/glyphs"`.
