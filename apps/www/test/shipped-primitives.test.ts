import { expect, test } from "bun:test";
import {
  primitiveFiles,
  SHIPPED_PRIMITIVES,
} from "@/registry/bases/primitives";

const PRIMITIVES = `${import.meta.dir}/../src/registry/primitives`;
const ALIAS = /"@\/primitives\/([a-z-]+)": \[\s*"([^"]+)"/g;
const BESIDE = /from "(\.[^"]+)"/g;

test("a primitive written in the registry is shipped and aliased, and only those", async () => {
  const written = [
    ...new Bun.Glob("*/*.ts").scanSync({ cwd: PRIMITIVES }),
  ].flatMap((path) => {
    const [folder, file] = path.split("/");
    return file === "core.ts" ? [folder] : [];
  });
  const tsconfig = await Bun.file(`${import.meta.dir}/../tsconfig.json`).text();
  const aliased = new Map(
    [...tsconfig.matchAll(ALIAS)].map((match) => [match[1], match[2]])
  );
  expect([...SHIPPED_PRIMITIVES].sort()).toEqual(written.sort());
  for (const name of written) {
    expect(aliased.get(name)).toBe(`./src/registry/primitives/${name}/core.ts`);
  }
  expect([...aliased.keys()].sort()).toEqual(written.sort());
});

test("a primitive ships every file its files import by a relative path", async () => {
  const missing = await Promise.all(
    [...SHIPPED_PRIMITIVES].map(async (name) => {
      const files = primitiveFiles(name);
      const read = await Promise.all(
        files.map(async (file) => {
          const source = await Bun.file(`${PRIMITIVES}/${file}`).text();
          return [...source.matchAll(BESIDE)].map(([, path]) =>
            new URL(`${path}.ts`, `file:///${file}`).pathname.slice(1)
          );
        })
      );
      return read.flat().filter((file) => !files.includes(file));
    })
  );
  expect(missing.flat()).toEqual([]);
});
