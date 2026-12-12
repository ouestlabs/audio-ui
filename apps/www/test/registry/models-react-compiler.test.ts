import { describe, expect, test } from "bun:test";

const FILE = `${import.meta.dir}/../../src/registry/lib/models/react/index.ts`;

/** Babel, which runs the React Compiler as the site's build does; it ships no types, so its one call is typed here. */
const BABEL: string = "@babel/core";
const { transformAsync } = (await import(BABEL)) as {
  transformAsync: (
    code: string,
    options: Record<string, unknown>
  ) => Promise<{ code?: string | null } | null>;
};

/** What the React Compiler makes of `source`: the code it writes, which imports its memo cache when it memoizes anything. */
async function compiled(source: string) {
  const result = await transformAsync(source, {
    babelrc: false,
    configFile: false,
    filename: FILE,
    parserOpts: { plugins: ["typescript", "jsx"] },
    plugins: [["babel-plugin-react-compiler", {}]],
  });
  return result?.code ?? "";
}

const MEMO_CACHE = "react/compiler-runtime";

describe("the models' React bindings and the React Compiler", () => {
  test("would be memoized by it, a step grid keyed on its sequence alone, without the file's opt-out", async () => {
    const source = await Bun.file(FILE).text();
    expect(await compiled(source.replace('"use no memo";', ""))).toContain(
      MEMO_CACHE
    );
  });

  test("are left alone, so a view follows its model as it changes", async () => {
    const source = await Bun.file(FILE).text();
    expect(await compiled(source)).not.toContain(MEMO_CACHE);
  });
});
