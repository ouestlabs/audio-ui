import { expect, test } from "bun:test";
import { MODULE_SETS } from "@/registry/bases/modules";
import { SHARED_ITEMS } from "@/registry/bases/primitives";

const SOURCE = `${import.meta.dir}`;
const NOT_SHIPPED = /\.(?:test|bench)\.ts$/;
// An alias, as written in the registry: `@/engine/time`, `@/registry/primitives/grid`.
const ALIAS = /from "(@\/[^"]+)"/g;
// A module of the engine or of webgl, or a file of one in pieces, which its own item installs.
const MODULE = /^@\/(engine|webgl)\/([a-z-]+)(\/[a-z-]+)?$/;
const PRIMITIVE_FILE = /^@\/registry\/primitives\/(.+)$/;

/** Whether an item of its own installs what `alias` names: a module whole, or a file of one that comes in pieces. */
function isModule(alias: string) {
  const [, set, module = "", file] = MODULE.exec(alias) ?? [];
  return (
    set !== undefined &&
    (!file ||
      MODULE_SETS[set as "engine" | "webgl"][module]?.pieces !== undefined)
  );
}

/** The files of the primitives an item of their own installs: the only ones a model may read. */
const shared = new Set(
  Object.values(SHARED_ITEMS).flatMap((item) =>
    item.files.map((file) => file.replace(".ts", ""))
  )
);

test("a model imports a module of the engine or of webgl, or a file of the primitives a shared item installs, and nothing else of the app", async () => {
  const files = [...new Bun.Glob("**/*.ts").scanSync(SOURCE)].filter(
    (file) => !NOT_SHIPPED.test(file)
  );
  const texts = await Promise.all(
    files.map((file) => Bun.file(`${SOURCE}/${file}`).text())
  );
  const wrong = files.flatMap((file, index) =>
    [...(texts[index] ?? "").matchAll(ALIAS)]
      .map(([, alias = ""]) => alias)
      .filter((alias) => {
        const primitive = PRIMITIVE_FILE.exec(alias)?.[1];
        return !(isModule(alias) || (primitive && shared.has(primitive)));
      })
      .map((alias) => `${file}: ${alias}`)
  );
  expect(wrong).toEqual([]);
});
