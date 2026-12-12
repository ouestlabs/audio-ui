// Writes the glyphs: the pictures computed here into src/core/glyphs.ts, and audio.js's module icons
// (audiojs.json, read from audiojs.github.io and moved to the 24 grid) into src/core/audiojs.ts.
// Run: bun scripts/glyphs/build.ts, then the formatter on both files.
import { chrome } from "./chrome.ts";
import { controls } from "./controls.ts";
import { editors } from "./editors.ts";
import {
  COLUMNS,
  fitted,
  fromRaw,
  keyboard,
  MODULES,
  type Picture,
  type Raw,
  rectPath,
  type Spec,
  scalePath,
  spikes,
} from "./kit.ts";
import { mixing } from "./mixing.ts";
import { sound_ } from "./sound.ts";

/** audio.js's modules whose picture is one of ours: its amp, its compressor's curve, its reverb's tail, its waterfall, its waveform (ours is theirs, `theirs`). */
const MERGED = new Set([
  "amp",
  "dynamics",
  "gl-spectrogram",
  "gl-waveform",
  "mic",
  "reverb",
  "spatial",
  "web-audio-api",
]);

const LEVEL_TOP = /V(-?[\d.]+)/g;
const DASHED = /-([a-z0-9])/g;
const lower = (raw: Raw, k: number, base: number): Raw => ({
  ...raw,
  geo: {
    d: String(raw.geo.d).replace(
      LEVEL_TOP,
      (_, y) => `V${+(base - k * (base - Number(y))).toFixed(2)}`
    ),
  },
});
const moveRaw = (raw: Raw, k: number, tx: number, ty: number, ky = k): Raw => ({
  ...raw,
  geo: { d: scalePath(String(raw.geo.d), k, tx, ty, ky) },
});

/**
 * How each of audio.js's icons is brought to the spec, said by what changes: a body made soft, a fill or a shadow
 * taken out, a thick stroke made a line, a keyboard made shorter, a dense picture drawn again with fewer marks, a
 * pedal drawn with its treadle.
 */
const ADAPTED: Record<string, (shapes: Raw[]) => Raw[]> = {
  "a-weighting": ([, levels, curve]) =>
    [levels && { ...levels, width: 1.5 }, curve].filter(
      (each) => each !== undefined
    ),
  "audio-type": (): Raw[] => [
    {
      cls: "hl sf",
      geo: { d: "M5.5 2.75H14.5L18.5 6.75V21.25H5.5ZM14.5 2.75V6.75H18.5" },
      tag: "path",
      width: 1.25,
    },
    {
      cls: "br rn",
      geo: { d: spikes([9, 12, 15], [1.25, 2.5, 1.75], 8.25) },
      tag: "path",
      width: 1.5,
    },
    { cls: "dk", geo: { d: rectPath(1.75, 12.5, 13, 7.5) }, tag: "path" },
    {
      cls: "hl cy",
      geo: { height: 5.5, rx: 1, width: 11, x: 2.75, y: 13.5 },
      tag: "rect",
    },
  ],
  auditory: () => [
    {
      cls: "hl sf",
      geo: {
        d: "M2 21H22M2 21L3.15 3.5L5.05 21M3.15 21L5.05 3.5L8.19 21M5.05 21L8.19 3.5L13.39 21",
      },
      tag: "path",
      width: 1.25,
    },
    { cls: "hl cy", geo: { d: "M8.19 21L13.39 3.5L22 21" }, tag: "path" },
  ],
  beat: (shapes) =>
    shapes.map((each, i) => (i === 1 ? { ...each, width: 3.5 } : each)),
  decode: ([file, ...rest]) => [
    ...(file ? [{ ...file, cls: "hl sf" }] : []),
    ...rest,
  ],
  denoise: (): Raw[] => [
    {
      cls: "br sf rn",
      geo: { d: "M2.75 6h0M12 3.25h0M21 4.75h0M5.5 20.25h0M20.25 18.75h0" },
      tag: "path",
      width: 1.5,
    },
    {
      cls: "br rn cy",
      geo: { d: spikes([5, 8.5, 12, 15.5, 19], [3.5, 7, 5, 8, 3]) },
      tag: "path",
      width: 1.5,
    },
  ],
  effect: (): Raw[] => [
    {
      cls: "hl",
      geo: { height: 18, rx: 2, width: 12.5, x: 5.75, y: 3 },
      tag: "rect",
    },
    {
      cls: "br rn",
      geo: { d: "M9 6.75h0M15 6.75h0" },
      tag: "path",
      width: 2.5,
    },
    { cls: "br cy rn", geo: { d: "M12 6.75h0" }, tag: "path", width: 2.5 },
    {
      cls: "fl sf",
      geo: { height: 8.5, rx: 1, width: 8.5, x: 7.75, y: 10.5 },
      tag: "rect",
    },
  ],
  encode: ([, ...bytes]) => [
    {
      cls: "br sf rn",
      geo: {
        d: spikes([4, 8, 12, 16, 20], [1.25, 3.5, 2.5, 3, 1.75], 7),
      },
      tag: "path",
      width: 1.5,
    },
    ...bytes,
  ],
  loudness: ([levels, ...rest]) => [
    ...(levels ? [{ ...lower(levels, 0.85, 22), width: 1.5 }] : []),
    ...rest,
  ],
  measure: ([bands, ...rest]) => [
    ...(bands ? [moveRaw(bands, 1, 0, 2.4, 0.8)] : []),
    ...rest,
  ],
  midi: ([line, notes]) => [
    ...(line ? [line] : []),
    ...(notes
      ? [
          {
            ...notes,
            geo: { d: "M3.25 18H8.75M3.25 10H8.75M15.25 14H16.75" },
            width: 3,
          },
          { ...notes, cls: "br rn cy", geo: { d: "M19.25 6H20.75" }, width: 3 },
        ]
      : []),
  ],
  note: (): Raw[] => {
    const { black, lit, white } = keyboard(
      2.5,
      6.25,
      19,
      11.5,
      5,
      [0, 1, 2],
      6.75,
      2
    );
    return [
      { cls: "fl sf", geo: { d: white }, tag: "path" },
      { cls: "fl cy", geo: { d: lit }, tag: "path" },
      { cls: "fl", geo: { d: black }, tag: "path" },
    ];
  },
  "pcm-convert": (): Raw[] => [
    {
      cls: "hl sf",
      geo: { d: "M9.75 8L14.25 16M19.5 8V16" },
      tag: "path",
      width: 1.25,
    },
    { cls: "hl cy", geo: { d: "M4.5 8V16M14.25 8L9.75 16" }, tag: "path" },
    {
      cls: "br rn",
      geo: { d: "M4.5 4.5h0M14.5 4.5h0M4.5 19.5h0M9.5 19.5h0" },
      tag: "path",
      width: 3.5,
    },
    {
      cls: "br sf rn",
      geo: { d: "M9.5 4.5h0M19.5 4.5h0M14.5 19.5h0M19.5 19.5h0" },
      tag: "path",
      width: 3.5,
    },
  ],
  spectral: ([, ...rest]) => rest,
  test: ([shadow, ...rest]) => [
    ...(shadow ? [{ ...moveRaw(shadow, 1, 0, 2.5), width: 1.25 }] : []),
    ...rest,
  ],
  vocals: (): Raw[] => [
    {
      cls: "br sf",
      geo: {
        d: spikes(
          COLUMNS.map(([x]) => x),
          COLUMNS.map(([, all]) => all)
        ),
      },
      tag: "path",
      width: 1.5,
    },
    {
      cls: "br cy",
      geo: {
        d: spikes(
          COLUMNS.map(([x]) => x),
          COLUMNS.map(([, , middle]) => middle)
        ),
      },
      tag: "path",
      width: 1.5,
    },
  ],
  voice: ([, ...rest]) => rest,
  wavefont: (shapes) =>
    shapes.map((each, i) => {
      const h = [3.6, 9, 18, 7.2, 1.8][i] ?? 0;
      return { ...each, geo: { ...each.geo, height: h, y: 21 - h } };
    }),
  window: ([windows, ...rest]) => [
    ...(windows ? [{ ...windows, cls: "hl sf", width: 1.25 }] : []),
    ...rest,
  ],
};

const callOf = (spec: Spec) => {
  const options = [
    spec.part ? `attrs: { "data-part": ${JSON.stringify(spec.part)} }` : "",
    spec.cut ? "cut: true" : "",
    spec.ink ? `ink: "${spec.ink}"` : "",
    spec.kind ? `kind: "${spec.kind}"` : "",
    spec.width === undefined ? "" : `width: ${spec.width}`,
  ].filter(Boolean);
  const tail = options.length > 0 ? `, { ${options.join(", ")} }` : "";
  const g = spec.geo;
  if (spec.tag === "path") {
    return `path(${JSON.stringify(g.d)}${tail})`;
  }
  if (spec.tag === "circle") {
    return `circle(${g.cx}, ${g.cy}, ${g.r}${tail})`;
  }
  return `rect(${g.x}, ${g.y}, ${g.width}, ${g.height}, ${"rx" in g ? g.rx : 0}${tail})`;
};

/**
 * A shape's call, marked pure: a bundler then keeps only the glyphs a project imports, where a call it cannot
 * prove free of side effects would keep every glyph of the module.
 */
const codeOf = (spec: Spec) => `/* @__PURE__ */ ${callOf(spec)}`;

/**
 * Names a glyph is not declared under, so it is declared under another and exported under its own (`glyphs.package`):
 * a reserved word, or `window`, which a module importing the glyph would hide from the code a dev server adds to it (React's refresh reads `window.$RefreshReg$`).
 */
const RESERVED = new Set(["package", "window"]);
const glyphOf = (name: string, { about, shapes }: Picture) => {
  const declared = RESERVED.has(name) ? `${name}Glyph` : name;
  const body = `/** ${about} */\n${RESERVED.has(name) ? "" : "export "}const ${declared}: Glyph = [\n${shapes.map((each) => `  ${codeOf(each)},`).join("\n")}\n];\n`;
  return RESERVED.has(name)
    ? `${body}\nexport { ${declared} as ${name} };\n`
    : body;
};

const used = (pictures: Picture[]) => {
  const tags = new Set(
    pictures.flatMap((each) => each.shapes.map((s) => s.tag))
  );
  return [
    tags.has("circle") ? "circle" : "",
    "type Glyph",
    tags.has("path") ? "path" : "",
    tags.has("rect") ? "rect" : "",
  ]
    .filter(Boolean)
    .join(", ");
};

const ours = Object.fromEntries(
  Object.entries({
    ...controls,
    ...editors,
    ...chrome,
    ...mixing,
    ...sound_,
  }).map(([name, each]) => [
    name,
    { about: each.about, shapes: fitted(each.shapes) },
  ])
);
const root = new URL("../../src/core/", import.meta.url);
await Bun.write(
  new URL("glyphs.ts", root),
  `/**
 * The glyphs, in one style: a figure in the field 2 to 22 of the 24 grid, drawn in the ink, the soft ink and
 * at most one accent, each computed from what it draws (scripts/glyphs, the style of audio.js's module icons).
 * Written by \`bun scripts/glyphs/build.ts\`: change the pictures there, not this file.
 */
import { ${used(Object.values(ours))} } from "./glyph.ts";

${Object.entries(ours)
  .map(([name, each]) => glyphOf(name, each))
  .join("\n")}
export * from "./audiojs.ts";
`
);

/** audio.js's names for its modules, but where one of ours already has the name for another picture. */
const TAKEN: Record<string, string> = {
  midi: "midi-notes",
  note: "note-keys",
  speaker: "volume",
};
/** A glyph's name in code: `pcm-convert` is `pcmConvert`. */
const camel = (name: string) =>
  name.replace(DASHED, (_, letter: string) => letter.toUpperCase());

const converted = Object.entries(MODULES)
  .filter(([key]) => !MERGED.has(key))
  .map(
    ([key, each]) =>
      [
        camel(TAKEN[key] ?? key),
        {
          about: each.about,
          shapes: fitted(fromRaw(ADAPTED[key]?.(each.shapes) ?? each.shapes)),
        } satisfies Picture,
      ] as const
  );
await Bun.write(
  new URL("audiojs.ts", root),
  `/**
 * The icons of audio.js's modules, drawn by audio.js (https://audio.js.org) on a 32 square, seen through
 * its middle, and brought to the 24 grid of the rest of the set, in its inks: the soft one, its accent
 * (\`--icon-accent\`) and its red (\`--icon-record\`). Written by \`bun scripts/glyphs/build.ts\`.
 */
import { ${used(converted.map(([, each]) => each))} } from "./glyph.ts";

${converted.map(([name, each]) => glyphOf(name, each)).join("\n")}`
);
console.log(Object.keys(ours).length, converted.length);
