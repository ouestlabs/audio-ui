/**
 * A primitive as the registry ships it: one file written by hand,
 * `registry/primitives/<name>/core.ts`, with the files it reads beside it,
 * installed with each adapter in the same layout, `components/audio-ui/`
 * (`src/lib/components/audio-ui/` in Svelte). Its relative imports resolve as
 * written, with no alias and no package of ours.
 *
 * A file several primitives read (`primitive.ts`, `grid.ts`, `pitch.ts`…) is
 * the same file in each of their items, written at the same path with the
 * same content, which the CLI skips, so a project that installs two
 * primitives holds it once.
 */

const OUR_PACKAGES = /["'](?:@audio-ui\/core\/|@\/primitives\/)[^"']*["']/g;

/** The primitives written in the registry. A primitive listed here needs no package of ours. */
export const SHIPPED_PRIMITIVES = new Set([
  "envelope",
  "fader",
  "knob",
  "meter",
  "pad",
  "piano",
  "piano-roll",
  "plot",
  "sequencer",
  "timeline",
  "transport",
  "waveform",
  "xypad",
]);

/** The files a primitive reads beside its own, by subject, and the shared ones (`grid.ts`, `primitive.ts`…). */
const MORE_FILES: Record<string, string[]> = {
  envelope: [
    "envelope/geometry.ts",
    "adaptive-samples.ts",
    "measured-box.ts",
    "page-locale.ts",
  ],
  fader: ["measured-box.ts", "page-locale.ts"],
  knob: ["page-locale.ts"],
  meter: ["meter/levels.ts", "page-locale.ts"],
  piano: ["pitch.ts", "measured-box.ts", "source-watch.ts"],
  plot: ["adaptive-samples.ts", "assistive-inputs.ts"],
  sequencer: ["assistive-inputs.ts"],
  "piano-roll": [
    "assistive-inputs.ts",
    "pitch.ts",
    "grid.ts",
    "measured-box.ts",
    "source-watch.ts",
    "piano-roll/controller.ts",
    "piano-roll/edits.ts",
    "piano-roll/rows.ts",
    "piano-roll/scale.ts",
  ],
  timeline: [
    "primitive.ts",
    "assistive-inputs.ts",
    "frame.ts",
    "grid.ts",
    "ruling.ts",
    "source-watch.ts",
    "timeline/clip-controller.ts",
    "timeline/clip.ts",
    "timeline/clips.ts",
    "timeline/edge-scroll.ts",
    "timeline/layout.ts",
    "timeline/locators.ts",
    "timeline/meter.ts",
    "timeline/navigation.ts",
    "timeline/playhead.ts",
    "timeline/position.ts",
    "timeline/reads.ts",
    "timeline/region-controller.ts",
    "timeline/regions.ts",
    "timeline/ruler.ts",
    "timeline/scale.ts",
    "timeline/scrollbar.ts",
    "timeline/ticks.ts",
    "timeline/track-controller.ts",
    "timeline/window.ts",
  ],
  transport: ["transport/player.ts", "transport/time.ts"],
  waveform: [
    "primitive.ts",
    "assistive-inputs.ts",
    "grid.ts",
    "ruling.ts",
    "waveform/aim.ts",
    "waveform/audition.ts",
    "waveform/boxes.ts",
    "waveform/clip.ts",
    "waveform/clipping.ts",
    "waveform/cues.ts",
    "waveform/edge-scroll.ts",
    "waveform/edits.ts",
    "waveform/frequencies.ts",
    "waveform/gain-line.ts",
    "waveform/guides.ts",
    "waveform/length.ts",
    "waveform/levels.ts",
    "waveform/look.ts",
    "waveform/marker-gestures.ts",
    "waveform/markers.ts",
    "waveform/notes.ts",
    "waveform/paint-notes.ts",
    "waveform/paint-take.ts",
    "waveform/paint.ts",
    "waveform/picture.ts",
    "waveform/ruler.ts",
    "waveform/selections.ts",
    "waveform/size.ts",
    "waveform/track-settings.ts",
    "waveform/tracks.ts",
    "waveform/warp.ts",
    "waveform/window.ts",
  ],
  xypad: ["page-locale.ts"],
};

/** The files of a primitive, by path from `registry/primitives/`. */
export const primitiveFiles = (name: string) => [
  `${name}/core.ts`,
  ...(MORE_FILES[name] ?? []),
];

/**
 * An adapter's file, with the packages of ours it imports written as the path
 * to its primitive: beside it (`audio-ui/knob/react.tsx` imports `./core`), or
 * one folder up from Svelte's parts (`audio-ui/knob/svelte/`).
 */
export function rewriteAdapter(framework: string, content: string) {
  const path = `${framework === "svelte" ? ".." : "."}/core`;
  return content.replace(OUR_PACKAGES, `"${path}"`);
}

const PRIMITIVE_IMPORT = /(["'])@\/primitives\/([a-z-]+)\1/g;

/**
 * Any other file of the registry (a demo, a block) that imports a primitive
 * written in the registry, as `@/primitives/<name>`, imports it where
 * the primitive's adapter installs it: `$lib/components/audio-ui/<name>/core`
 * in Svelte, `@/components/audio-ui/<name>/core` elsewhere.
 */
export function rewritePrimitiveImports(content: string, svelte: boolean) {
  return content.replace(
    PRIMITIVE_IMPORT,
    (match, quote: string, name: string) =>
      SHIPPED_PRIMITIVES.has(name)
        ? `${quote}${svelte ? "$lib" : "@"}/components/audio-ui/${name}/core${quote}`
        : match
  );
}

/**
 * What the rest of the registry reads of the primitives: a few files with no
 * view in them, each shipped by an item of its own that the libs, the hooks
 * and the blocks import from, so none of them needs a package of ours. A
 * primitive ships the files it reads itself, beside its adapter, so it needs
 * no item. The first item to list a file is the one an import of it asks for.
 */
export const SHARED_ITEMS: Record<
  string,
  { description: string; files: string[]; uiSdk: boolean }
> = {
  grid: {
    description:
      "The grid a timeline snaps to, and the ranges it moves: nearest snap point, snapped moves, a range moved by one edge or whole.",
    files: ["grid.ts"],
    uiSdk: true,
  },
  primitive: {
    description:
      "What every Audio UI primitive shares: the parts named in kebab case, a value reported as a change and a commit, one pointer gesture at a time, sources and stores you push to.",
    files: ["primitive.ts"],
    uiSdk: true,
  },
  "typed-value": {
    description:
      "What a number field adds to the number input under it: a value typed in its unit (2k, 2 kHz), refused with the range it takes and said so, and a return to its default on a double click on its name or its unit.",
    files: ["typed-value.ts"],
    uiSdk: true,
  },
  "page-locale": {
    description:
      "The language a value is written and read back in: the one given, else the page's, the same on the server and in the browser that takes the page over, and a typed number read with a comma or a point for its decimals.",
    files: ["page-locale.ts"],
    uiSdk: true,
  },
  pitch: {
    description:
      "Note names and black keys from a MIDI pitch: C4 for 60, C# for the pitch class, whether a pitch is a black key.",
    files: ["pitch.ts"],
    uiSdk: false,
  },
  frame: {
    description:
      "A task that runs on animation frames only while it has something to animate, and a watch on whether an element is in view.",
    files: ["frame.ts"],
    uiSdk: false,
  },
  "piano-roll-edits": {
    description:
      "The notes of a piano roll and what edits them, with no view: move, resize, quantize, stretch, split, join, fit to a scale, humanize, delete and insert time, find, and the rows of a pitch range.",
    files: ["grid.ts", "piano-roll/edits.ts", "piano-roll/rows.ts"],
    uiSdk: true,
  },
  "timeline-clips": {
    description:
      "A clip on a timeline and what edits it, with no view: move, trim, split, duplicate, fade shapes and gain, copy and remove time, and the locators around a position.",
    files: ["grid.ts", "timeline/clip.ts", "timeline/locators.ts"],
    uiSdk: true,
  },
  "envelope-geometry": {
    description:
      "The points of a breakpoint envelope and how a segment between two of them bends, with no view: the level at a point, where a point is added, the polyline that draws it.",
    files: ["envelope/geometry.ts", "adaptive-samples.ts"],
    uiSdk: true,
  },
  "meter-levels": {
    description:
      "How a level in dB is placed along a meter (linear, IEC or VU), one reading of a meter, and the VU and PPM ballistics that give a needle its swing.",
    files: ["meter/levels.ts", "meter/ballistics.ts"],
    uiSdk: false,
  },
  "timeline-meter": {
    description:
      "A timeline's meter, with no view: its time signatures and tempo changes, the bars and sections they make, and the seconds at a beat and back.",
    files: ["timeline/meter.ts"],
    uiSdk: false,
  },
  "timeline-layout": {
    description:
      "Where a timeline places what it draws, with no view: the CSS properties of a beat's width and a part's offset and length, the stretch in view, the scroll at its edges during a drag, and where its ruler puts its ticks and numbers.",
    files: [
      "frame.ts",
      "timeline/layout.ts",
      "timeline/meter.ts",
      "timeline/ruler.ts",
      "timeline/window.ts",
      "timeline/edge-scroll.ts",
    ],
    uiSdk: false,
  },
  "waveform-edits": {
    description:
      "The edits of a waveform and its markers, with no view: the pieces a cut, a gain, a fade or a warp leaves, the boxes of a spectral edit, the cues and the notes found in a sound.",
    files: [
      "waveform/boxes.ts",
      "waveform/clip.ts",
      "waveform/cues.ts",
      "waveform/edits.ts",
      "waveform/frequencies.ts",
      "waveform/gain-line.ts",
      "waveform/length.ts",
      "waveform/markers.ts",
      "waveform/notes.ts",
      "waveform/warp.ts",
    ],
    uiSdk: false,
  },
  "waveform-look": {
    description:
      "How a waveform looks, with no view: its wave and its spectrogram, their colours and their scales, and the ruler beside them.",
    files: ["waveform/look.ts", "waveform/ruler.ts"],
    uiSdk: false,
  },
  "waveform-take": {
    description:
      "A take being recorded drawn as it comes in: its samples' peaks on a canvas of its own, growing at its end.",
    files: ["waveform/paint-take.ts"],
    uiSdk: false,
  },
  "waveform-editing": {
    description:
      "The waveform as an editor reads it, with no view and no framework: its edits and markers, the guides it snaps to, its tracks and their settings, what is auditioned, its look and its ruler, and the painter of its rows.",
    files: [
      "waveform/audition.ts",
      "waveform/boxes.ts",
      "waveform/clip.ts",
      "waveform/cues.ts",
      "waveform/edits.ts",
      "waveform/frequencies.ts",
      "waveform/gain-line.ts",
      "waveform/guides.ts",
      "waveform/length.ts",
      "waveform/look.ts",
      "waveform/markers.ts",
      "waveform/notes.ts",
      "waveform/paint-take.ts",
      "waveform/paint.ts",
      "waveform/ruler.ts",
      "waveform/track-settings.ts",
      "waveform/tracks.ts",
      "waveform/warp.ts",
    ],
    uiSdk: false,
  },
};

const INSTALLED_IMPORT = /from "@\/components\/audio-ui\/([a-z/-]+)"/g;

/** The shared item that installs a file of `registry/primitives/`, if there is one. */
const sharedItemOf = (file: string) =>
  Object.entries(SHARED_ITEMS).find(([, item]) =>
    item.files.includes(file)
  )?.[0];

/**
 * The shared items a file needs: those that install what it imports, by the
 * path they land at, so an item never has to list them itself.
 */
export function sharedDependencies(content: string) {
  const needed = new Set<string>();
  for (const [, path] of content.matchAll(INSTALLED_IMPORT)) {
    const item = sharedItemOf(`${path}.ts`);
    if (item) {
      needed.add(item);
    }
  }
  return needed;
}
