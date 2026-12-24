# Performance

The components are played by hand, so a frame that comes late is felt. Their work on the main thread stays under 8.3 ms a frame at full speed, which holds 120 frames a second, and holds 60 on a processor slowed 4 times.

## Measure first

| Tool | What it says |
| --- | --- |
| `bun run test:perf` in `apps/www` | The work of each frame while a hand plays the component, on the docs' own pages, in Chrome, slowed to a modest laptop. It fails when one frame in twenty takes more than 16.7 ms. Page names measure those alone (`bun run test:perf arrangement pad`), `SITE_URL` measures another address, and two with a comma compare them. Measure with nothing else running: a figure moves by a fifth from one run to the next. |
| The indicator in the corner | The frames of the last half second, on any page: the rate, the work of the heavy ones against what the display leaves them, how much of it was scripts and how much drawing, and the last frame over 50 ms with the script behind it. In development, and in production with `?fps`. |
| Render budgets in the tests | What React renders for a press, a drag or a zoom: `test/primitives/press-renders-react.test.tsx`, `test/registry/arrangement-renders.test.tsx`. |

The scenarios are in `apps/www/test/perf/scenarios.ts`. A new component that is dragged, zoomed or played gets one there, and a render budget in a test.

## In a primitive

The kernel (`@ui-sdk/core`) renders a part when what it reads changed. These say what that is.

**A key that changes every frame is `live`.** No part renders for a key listed in the primitive's `live`. The slot that shows it writes its attributes itself, with `live()`, and returns the same ones from `attrs` for the first render:

```ts
live: ["pressed"],
// in the slot of a key
attrs: (state, { props }) => ({ ...soundingOf(state, props.pitch), type: "button" }),
live: live((state, { props }) => soundingOf(state, props.pitch)),
```

**`selects` names what a part reads.** Without it, every part reads every change to know whether it concerns it.

```ts
selects: selects({
  // Never read by this part.
  camera: [],
  // Read when this pitch comes or goes.
  activeNotes: ({ props }) => [Number(props.pitch)],
  // `moved` tells the parts concerned, by the names `values` gives them.
  focused: { moved: focusMoved, values: ({ props }) => [String(props.pitch)] },
}),
```

A primitive that holds many things with a controller each (the timeline's clips) counts their changes by name, not in one number that wakes every part: `timeline/reads.ts`.

**What changes on a press is not a part's prop.** When a prop of one part changes, the kernel asks every part of the primitive for its attributes again. A source given to the Root (`zoomSource`, `selectedClipsSource`, `selectionSource`) tells the parts concerned alone, and React renders none.

**An attribute that changes on a press is `direct`.** `direct(["data-selected"])` has the kernel write it on the element, and a change of it alone renders nothing: the piano roll's notes, bars and rows.

**`attrs` and `state` are pure and cheap.** React calls `attrs` about three times a render. Work out what they share once per state, as `viewOf` does in `piano/core.ts`.

**One flat key per option in `sync`.** An object made at each call is a change at each render, and a change of option renders every part.

**A state of the whole is said once.** `data-gesture` is on the Root of the piano roll, and a part's class reads it with `in-data-[gesture=move]:`. Written on every part, a press writes to each note, handle and bar there is.

## In a component

**What moves every frame goes through a source**, never `setState`: `createSource`, then a node's `data`, a transform or a canvas.

**One component for each item of a list, memoized**, given only what is its own: `LaneClip` in `panels/arrangement.tsx`. An item that did not change stays the same object from one state to the next (`tracksOf` in `lib/models/sequence`), and the list does not depend on the selection: the timeline follows it through `selectedClipsSource`, so a press renders no clip and no row.

**What a view reads is all it renders for.** A snapshot stays the same object while nothing in it changed, as the transport's does through a seek. A value that a zoom changes a few times on its way, such as the step of a grid, is written on its element rather than rendered: `GridLane` in `panels/arrangement.tsx`.

**A model that changes in place is read through its snapshot.** The React Compiler memoizes a component on the model's identity, which never changes: read as it renders, it shows an old value, in production alone. `lib/models/react` opts out with `"use no memo"`.

**What costs to make is kept**: an `Intl.NumberFormat`, a colour ramp, a gradient. A formatter made for each number costs 25 times one that is kept.

## In a gesture

**Read, then write.** A press reads its boxes, its styles and takes the focus before it changes any state. The other way round, the browser lays the page out in the middle of the handler to answer.

**Measure once.** `measuredBox` reads an element's box at the press and again only after a scroll. A move reads nothing.

**A change is told once.** Every listener of a store reads it again at each `set`: two keys that change together go in one, and a key that did not change is left out. A press that selects, sounds and begins a gesture tells the three at once: `atOnce` in `piano-roll/controller.ts`.

**What can wait a frame does.** The frame a wheel zooms in has the lanes to lay out, and the next has little to do: the clips' canvases, stretched with them meanwhile, are drawn in that one, and at once only where a blank would show (`clip-content.ts`).

**One write a frame**, in `requestAnimationFrame`, by transform where the thing only moves.

## In what is drawn

**Dense lines are a canvas**: a grid, a ruler and its labels, on `primitives/ruling.ts`. A waveform and a spectrogram are WebGL, in `lib/webgl`.

**No inherited custom property on a large subtree**: a change restyles everything under it. Set it on the element that uses it.

**A selector names what it styles.** `in-data-dragging:` does. With `group-data-dragging/name:` or `.x > *`, a change of the attribute restyles the whole subtree.

**No explicit `inherit`** on what is restyled in a gesture (`after:rounded-[inherit]`): Chrome then styles every child of an element whose own style changed. Give the value itself.

**`X:is(G *)` with an attribute in a `:where()` or a `:has()` in G** restyles all G holds. The site's build writes it `G X` (`apps/www/scripts/has-descendants.mts`), shadcn's style sheets included.

**A `:has()` says first what it is asked of.** Chrome asks `.group > :has(…)` of every element of the page, and marks each: from then on, a press or a focus styles them all again. `:is(.group > *):has(…)`, or a class on the element, is asked of the group's children alone. The site's build writes the first form as the second.

**No attribute asked for a part under it.** After `[data-selected] [data-slot=label]`, every part with a `data-slot` under whatever is selected is styled again. Set a custom property on the element that has the attribute, when little is under it, and read it in the part.

**An observer of the page reads what was added**, not the document: an editor adds and removes parts at every frame of a zoom.

**What is around the component counts too.** Chrome compares each layer of a gesture with every scroller, effect and SVG of the page, out of view ones too: a page's long blocks have `content-visibility: auto`, and an icon at rest has no `filter`, `scale` nor `will-change`.

**`contain` what is laid out apart**, so a readout that changes its text does not lay out the panel.

## When a scenario goes over

Record the gesture in Chrome's Performance panel with the processor slowed 4 times, and open the heaviest frame:

1. A Layout or a Recalculate style marked as a forced reflow is a read after a write: its call stack names it.
2. A Recalculate style over hundreds of elements is a selector or an inherited property.
3. Several React commits in a frame, or parts that did not change in one, are a missing `selects`, a new object or a list without memoized items.
4. Long Paint or Layerize is what has its own layer: count them in the Layers panel.
