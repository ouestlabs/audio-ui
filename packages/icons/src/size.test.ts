import { describe, expect, test } from "bun:test";
import { build } from "esbuild";

/** What a project ships for one icon, gzipped, at most: the glyph and what draws it, never the rest of the set. */
const BUDGET = 2048;

/** A project's entry, bundled and minified as an app's build does it, from the package as published (`dist`, after `build:pkg`). */
async function gzipped(contents: string) {
  const { outputFiles } = await build({
    bundle: true,
    external: ["react", "react/jsx-runtime"],
    format: "esm",
    minify: true,
    stdin: { contents, loader: "js", resolveDir: `${import.meta.dir}/..` },
    tsconfigRaw: {},
    write: false,
  });
  return Bun.gzipSync(outputFiles[0]?.text ?? "").byteLength;
}

describe("one icon ships one glyph", () => {
  test("a glyph and GlyphIcon", async () => {
    const size = await gzipped(
      'import { play } from "@audio-ui/icons/glyphs";\nimport { GlyphIcon } from "@audio-ui/icons/react";\nconsole.log(GlyphIcon, play);'
    );
    expect(size).toBeLessThan(BUDGET);
  });

  test("a named React icon", async () => {
    const size = await gzipped(
      'import { PlayIcon } from "@audio-ui/icons/react";\nconsole.log(PlayIcon);'
    );
    expect(size).toBeLessThan(BUDGET);
  });

  test("a glyph drawn as SVG text", async () => {
    const size = await gzipped(
      'import { toSvg } from "@audio-ui/icons";\nimport { play } from "@audio-ui/icons/glyphs";\nconsole.log(toSvg(play));'
    );
    expect(size).toBeLessThan(BUDGET);
  });
});
