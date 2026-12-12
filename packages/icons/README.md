# @audio-ui/icons

Icons for audio interfaces: a knob, a fader, a rack unit, a piano, the shape of a filter, the tools of an arrangement, what a codec, an analysis or a restoration does to a sound. One style on a 24 grid, in the color of the text, a soft ink and one accent, as React and Vue components, DOM elements and SVG.

```sh
npm install @audio-ui/icons
```

The package is data and works with any framework, or none. Each entry is its own module, so a bundler keeps what a file imports and nothing else:

- `@audio-ui/icons/glyphs`: every glyph, each a named export (`import { knob } from "@audio-ui/icons/glyphs"`)
- `@audio-ui/icons`: `toSvg`, `draw`, `curveGlyph` and the types
- `@audio-ui/icons/catalog`: every icon's name, category and search words, for a picker
- `@audio-ui/icons/audiojs`: the glyphs of audio.js's modules alone

`@audio-ui/icons` still exports `glyphs`, every glyph in one object, and the catalog: a glyph read from that object ships the whole set. A provider turns the core's drawing into the elements of one framework, and lives in `src/providers/<name>`:

- `@audio-ui/icons/react`: the React 19 components, each of which imports its own glyph alone
- `@audio-ui/icons/vue`: `iconVNode(glyph, options)`, a Vue node for a render function
- `@audio-ui/icons/dom`: `iconElement(glyph, options)`, an `<svg>` element, for a custom element or any code that writes the DOM

```tsx
import { KnobIcon } from "@audio-ui/icons/react";

<KnobIcon size={20} />;
```

```ts
import { loop } from "@audio-ui/icons/glyphs";
import { iconElement } from "@audio-ui/icons/dom";

button.append(iconElement(loop, { className: "size-4" }));
```

An icon takes the color of its text (`currentColor`), is `1em` wide unless `size` says otherwise, and is named for what it draws: `KnobIcon`, `TracksIcon`, `WaveSineIcon`, `LowpassIcon`. An icon's name is in kebab-case, as the common icon sets name the same picture (`chevron-right`, `x`, `fast-forward`), and audio.js's for its modules (`pcm-convert`): its glyph is the name in camelCase (`fastForward`), its component the name in PascalCase with `Icon` after (`FastForwardIcon`). `GlyphIcon` draws a glyph given as data, one of the set imported by its name or one of an app's own: `<GlyphIcon glyph={loop} />`. React and Vue are optional peer dependencies: without them, only the data is used.

A glyph can name a shape with `data-part`, as the metronome names its `needle`. Every provider takes `parts`, the attributes of those shapes, so an app can animate one:

```tsx
<MetronomeIcon parts={{ needle: { className: "origin-[12.1px_15.1px] rotate-12" } }} />
```

## Inks

Every glyph is drawn in one style: a 1.5 line, square ends where it draws a sound as bars, filled bodies, and three inks.

| Ink | Drawn in | For |
| --- | --- | --- |
| ink | `currentColor` | the figure |
| soft | `currentColor` at 45% opacity | what gives context: an axis, a bound, a slot |
| accent | `var(--icon-accent, currentColor)` | the one thing a glyph is about, at most once |
| record | `var(--icon-record, currentColor)` | recording only: the record button, a punch, armed automation |

```css
:root {
  --icon-accent: var(--primary);
  --icon-record: var(--destructive);
}
```

## Without React

```ts
import { draw, toSvg } from "@audio-ui/icons";
import { catalog } from "@audio-ui/icons/catalog";
import { knob } from "@audio-ui/icons/glyphs";

toSvg(knob, { size: 24 }); // the text of an SVG file
catalog; // every icon, with its category and the words to find it by
draw(knob, "knob"); // the same drawing as plain nodes, for Vue, Svelte or a custom element to render
```

`draw` returns `{ nodes, strokeWidth }`: each node is `{ tag, attrs, children? }`, and the SVG's own attributes (`viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, round caps and joins) are the same for every icon. The second argument names the masks of a glyph that hides part of itself, so give each icon of a page its own.

The [Icons page](https://www.audio-ui.dev/icons) lets you search the catalog, pick a size, and copy or save the SVG of an icon.

## Adding a glyph

A glyph is computed from what it draws: a filter from its transfer function, a sound from its peaks, an oscillator from one period of its wave. Write its picture in `scripts/glyphs/` (`controls.ts`, `editors.ts`, `chrome.ts`, `mixing.ts`, `sound.ts`), under its name in camelCase, in the field 2 to 22 of the 24 grid, with the helpers of `kit.ts`, then run `bun scripts/glyphs/build.ts` and the formatter: it writes `src/core/glyphs.ts` and `src/core/audiojs.ts`, which are never edited by hand. Every shape of a written glyph is a call marked `/* @__PURE__ */`, so a bundler drops the glyphs a project does not import. Add the glyph's entry to `src/core/catalog.ts`, under its name in kebab-case, and its icon to the React provider (`src/providers/react/index.tsx`): its glyph imported by name, its icon `/* @__PURE__ */ createIcon(glyph, "NameIcon")`. `src/size.test.ts` bundles one icon with esbuild, from `dist` after `build:pkg`, and fails past 2 KB gzipped.

A shape is written with classes: `hl` a line, `br` a bar with square ends (`rn` keeps them round), `fl` a filled body, `ds` a dashed bound; `sf` the soft ink, `cy` the accent, `rd` red; `dk` a ground laid over the shapes before it, which hides what passes behind (`ground` leaves a gap along a curve); `ha` a point a line runs through, the ground cut around it so the line stops short of it; `part:<name>` names it for `parts`. In the core, a shape is `{ tag, attrs, ink?, kind?, cut? }`, built with `path`, `circle` and `rect`.

### The spec

Every glyph keeps the rules of `scripts/glyphs/style-spec.json`, and `bun test` measures each one against them (`scripts/glyphs/spec.ts`, from its shapes, without a browser):

| Rule | Value |
| --- | --- |
| Grid and field | a 24 square, the figure from 2 to 22, its ink (the stroke included) from 1.25 to 22.75 |
| Strokes | 1.5 for every line, 1.25 only in the soft ink (an axis, a lane, a bound), 1.75 only for the one curve that is the subject (a filter's response, a wave) |
| Dots | 2.5 or 3.5 across; a bar wider than a line is a filled body, not a thick stroke |
| Corners | a radius of 1 for a small part, 2 for a container, or a pill |
| Weight | between 10% and 26% of the square inked (a mark, a plus or a chevron, from 3%), its box centred within 1, its weight within 3.5 |
| Accent | one, on the part a control sets or a tool does (the value of a knob, the cut of a split, the lines a finer grid puts in), none on an object or on a symbol drawn whole (Play, Clip, Mic, the phase sign) |
| Red | the record ink, only where something records |

`scripts/glyphs/spec.test.ts` fails on a glyph that breaks one, naming the rule. The build sets every picture on the grid (its box centred, brought in until its ink keeps the margin), turns a stroke wider than a line into the bar it draws, and brings dots, corners and numbers to the spec, so a picture is drawn for what it shows; audio.js's icons go through the same helpers, adapted where a rule asks it (`ADAPTED` in `scripts/glyphs/build.ts`). `bun scripts/glyphs/preview.ts` writes `scripts/glyphs/preview.html`: every glyph at 24 and 48, on light and dark, with the rules it breaks under it.

## Credits

The icons of audio.js's modules (`src/core/audiojs.ts`), most of the Files, Analysis, Restoration, Synthesis and DSP categories and a few in the others, are audio.js's (https://audio.js.org), drawn for its modules and utilities and brought to this set's grid. The style of the whole set, its field, its inks and its bars, is the style of audio.js's module icons.
