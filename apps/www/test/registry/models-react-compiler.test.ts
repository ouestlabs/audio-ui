import { describe, expect, test } from "bun:test";

const REGISTRY = `${import.meta.dir}/../../src/registry`;
const FILE = `${REGISTRY}/lib/models/react/index.ts`;
const PANELS = `${REGISTRY}/bases/audio-ui/panels`;

/** Babel, which runs the React Compiler as the site's build does; it ships no types, so its one call is typed here. */
const BABEL: string = "@babel/core";
const { transformAsync } = (await import(BABEL)) as {
  transformAsync: (
    code: string,
    options: Record<string, unknown>
  ) => Promise<{ code?: string | null } | null>;
};

/** What the React Compiler makes of `source`: the code it writes, which imports its memo cache when it memoizes anything, and the functions it memoized. */
async function compile(source: string) {
  const memoized: string[] = [];
  const logger = {
    logEvent: (_: unknown, event: { fnName?: string; kind: string }) => {
      if (event.kind === "CompileSuccess" && event.fnName) {
        memoized.push(event.fnName);
      }
    },
  };
  const result = await transformAsync(source, {
    babelrc: false,
    configFile: false,
    filename: FILE,
    parserOpts: { plugins: ["typescript", "jsx"] },
    plugins: [["babel-plugin-react-compiler", { logger }]],
  });
  return { code: result?.code ?? "", memoized };
}

const MEMO_CACHE = "react/compiler-runtime";

describe("the models' React bindings and the React Compiler", () => {
  test("would be memoized by it, a step grid keyed on its sequence alone, without the file's opt-out", async () => {
    const source = await Bun.file(FILE).text();
    const { code } = await compile(source.replace('"use no memo";', ""));
    expect(code).toContain(MEMO_CACHE);
  });

  test("are left alone, so a view follows its model as it changes", async () => {
    const { code } = await compile(await Bun.file(FILE).text());
    expect(code).not.toContain(MEMO_CACHE);
  });

  // Each reads a model that changes in place as it renders: the arrangement and its clip view, the tracks a device can listen to.
  test.each([
    ["arrangement", "Arrangement"],
    ["arrangement", "ClipPanel"],
    ["arrangement", "ClipSound"],
    ["track-chain", "KeyFrom"],
  ])(
    "in %s, %s is left alone, the rest of the file memoized",
    async (panel, view) => {
      const source = await Bun.file(`${PANELS}/${panel}.tsx`).text();
      expect(source).toContain(`function ${view}(`);
      const { memoized } = await compile(source);
      expect(memoized.length).toBeGreaterThan(0);
      expect(memoized).not.toContain(view);
    }
  );

  test("a roll it memoizes takes its tools from what they tell, not from the model", async () => {
    const { code } = await compile(
      await Bun.file(`${PANELS}/note-roll.tsx`).text()
    );
    expect(code).toContain(MEMO_CACHE);
    expect(code).not.toContain("tools.roll(");
  });

  test("a view it memoizes takes its snap step from the axis's hook, not from the axis", async () => {
    const { code } = await compile(
      await Bun.file(`${PANELS}/note-roll.tsx`).text()
    );
    expect(code).toContain(MEMO_CACHE);
    expect(code).not.toContain("axis.snapStep(");
  });

  test("a channel it memoizes takes its parameters through a subscription, not from the tracks as it renders", async () => {
    const source = await Bun.file(`${PANELS}/mixer.tsx`).text();
    const { code, memoized } = await compile(source);
    expect(memoized).toContain("Strip");
    expect(code.includes("= tracks.parameters(")).toBe(false);
  });
});
