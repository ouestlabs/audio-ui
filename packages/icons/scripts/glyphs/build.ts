// Writes the glyphs: the pictures computed here into src/core/glyphs.ts, and audio.js's module icons
// (audiojs.json, read from audiojs.github.io and moved to the 24 grid) into src/core/audiojs.ts.
// Run: bun scripts/glyphs/build.ts, then the formatter on both files.
import { controls } from "./controls.ts";
import { editors } from "./editors.ts";
import { fitted, MODULES, type Picture, type Spec, theirs } from "./kit.ts";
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

const codeOf = (spec: Spec) => {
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

const glyphOf = (name: string, { about, shapes }: Picture) =>
  `/** ${about} */\nexport const ${name}: Glyph = [\n${shapes.map((each) => `  ${codeOf(each)},`).join("\n")}\n];\n`;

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
  Object.entries({ ...controls, ...editors, ...sound_ }).map(([name, each]) => [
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

const converted = Object.entries(MODULES)
  .filter(([key]) => !MERGED.has(key))
  .map(
    ([key, each]) =>
      [
        each.name.toLowerCase(),
        { about: each.about, shapes: fitted(theirs(key)) } satisfies Picture,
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
