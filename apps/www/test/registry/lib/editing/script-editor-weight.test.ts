import { describe, expect, test } from "bun:test";

/** What the first gesture on the audio editor's code may load, gzipped: CodeMirror and the script editor, minified as a page bundles them. */
const BUDGET = 160 * 1024;

/** An import a module runs as it loads: neither a type alone nor one made later with `import()`. */
const LOADED = /^import (?!type )[^;]*from "([^"]+)";/gm;

describe("script-editor's weight", () => {
  test("CodeMirror, as the first gesture on the code loads it, stays within its budget, gzipped", async () => {
    const built = await Bun.build({
      entrypoints: [
        new URL(
          "../../../../src/registry/lib/editing/script-editor.ts",
          import.meta.url
        ).pathname,
      ],
      minify: true,
      target: "browser",
    });
    expect(built.success).toBe(true);
    const [output] = built.outputs;
    const bytes = new Uint8Array((await output?.arrayBuffer()) ?? []);
    expect(bytes.length).toBeGreaterThan(0);
    expect(Bun.gzipSync(bytes).length).toBeLessThan(BUDGET);
  });

  test("the audio editor loads none of it before the code is reached for", async () => {
    const block = await Bun.file(
      new URL(
        "../../../../src/registry/bases/components/audio-editor/react/block-audio-editor.tsx",
        import.meta.url
      ).pathname
    ).text();
    const loaded = [...block.matchAll(LOADED)].map(([, from]) => from);
    expect(loaded.length).toBeGreaterThan(0);
    expect(
      loaded.filter(
        (from) =>
          from?.startsWith("@codemirror/") ||
          from?.startsWith("@lezer/") ||
          from?.endsWith("/script-editor")
      )
    ).toEqual([]);
    expect(block).toContain('import("@/registry/lib/editing/script-editor")');
  });
});
