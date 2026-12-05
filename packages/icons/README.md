# @audio-ui/icons

Icons for audio interfaces: a knob, a fader, a rack unit, a piano, the shape of a filter, the tools of an arrangement, what a codec, an analysis or a restoration does to a sound. One thin stroke on a 24 grid, in four weights, as React and Vue components, DOM elements and SVG.

```sh
npm install @audio-ui/icons
```

`@audio-ui/icons` is data and works with any framework, or none: the glyphs, the catalog, `toSvg` and `draw`. A provider turns the core's drawing into the elements of one framework, and lives in `src/providers/<name>`:

- `@audio-ui/icons/react`: the React 19 components
- `@audio-ui/icons/vue`: `iconVNode(glyph, options)`, a Vue node for a render function
- `@audio-ui/icons/dom`: `iconElement(glyph, options)`, an `<svg>` element, for a custom element or any code that writes the DOM

```tsx
import { KnobIcon } from "@audio-ui/icons/react";

<KnobIcon weight="bold" size={20} />;
```

```ts
import { glyphs } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";

button.append(iconElement(glyphs.loop, { className: "size-4", weight: "fill" }));
```

An icon takes the color of its text (`currentColor`), is `1em` wide unless `size` says otherwise, and is named for what it draws: `KnobIcon`, `TracksIcon`, `SineIcon`, `LowpassIcon`. `GlyphIcon` draws a glyph given as data, one of `glyphs` picked by name or one of an app's own: `<GlyphIcon glyph={glyphs.loop} />`. React and Vue are optional peer dependencies: without them, only the data is used.

A glyph can name a shape with `data-part`, as the metronome names its `needle`. Every provider takes `parts`, the attributes of those shapes, so an app can animate one:

```tsx
<MetronomeIcon parts={{ needle: { className: "origin-[12.1px_15.1px] rotate-12" } }} />
```

## Weights

`weight` picks how a glyph is drawn:

- `regular` (the default), a 1.5 line
- `bold`, a 2.25 line
- `duotone`, the line over a tint of the same color
- `fill`, the solid shape with its details cut out of it. A glyph made of lines only has no body to fill, so it is the bold line.

## Without React

```ts
import { catalog, draw, glyphs, toSvg } from "@audio-ui/icons";

toSvg(glyphs.knob, { weight: "fill", size: 24 }); // the text of an SVG file
catalog; // every icon, with its category and the words to find it by
draw(glyphs.knob, "bold", "knob"); // the same drawing as plain nodes, for Vue, Svelte or a custom element to render
```

`draw` returns `{ nodes, strokeWidth }`: each node is `{ tag, attrs, children? }`, and the SVG's own attributes (`viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, round caps and joins) are the same for every icon. The third argument names a mask when the weight needs one, so give each icon of a page its own.

The [Icons page](https://www.audio-ui.dev/icons) lets you search the catalog, pick a weight and a size, and copy or save the SVG of an icon.

## Adding a glyph

Draw it in `src/core/glyphs.ts` with `path`, `circle` and `rect`, on a 24 grid with a 2px margin, and add its entry to `src/core/catalog.ts` and its icon to the React provider (`src/providers/react/index.tsx`). Mark a closed shape `{ tint: true }` so it has a body in `duotone` and `fill`, a detail inside it `{ knock: true }` so `fill` cuts it out, and a shape that sits on a line `{ over: true }` so the line stops short of it. A shape in the quieter ink (an axis, a bound) is `{ soft: true }`, a shape that hides what is drawn before it, as a ground laid over it, is `{ cut: true }`, and `attrs` gives a shape attributes of its own (a stroke width, a dash). `bun test` draws every icon in every weight.

## Credits

The icons of the Files, Analysis, Restoration, Synthesis and DSP categories, and those of audio.js's modules in the others (`src/core/audiojs.ts`), are audio.js's (https://audio.js.org), drawn for its modules and utilities and brought to this set's grid.
