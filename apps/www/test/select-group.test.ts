import { expect, test } from "bun:test";

/**
 * A shadcn Select lists its items in a `SelectGroup` inside its
 * `SelectContent`, never straight in the content: the site's selects, the
 * registry's and the DAW's alike. shadcn's own ui components are left as
 * they come.
 */
const ROOTS = [
  "src/components",
  "src/routes",
  "src/registry/bases",
  "../daw/src/components/daw",
];
const UI = /\/components\/ui\/|\/bases\/[^/]+\/ui\//;
const CONTENT = /<SelectContent[^>]*>([\s\S]*?)<\/SelectContent>/g;

const files = ROOTS.flatMap((root) =>
  [
    ...new Bun.Glob("**/*.tsx").scanSync({
      cwd: `${import.meta.dir}/../${root}`,
    }),
  ].map((path) => `${root}/${path}`)
).filter((path) => !UI.test(path));

test("every select lists its items in a group", async () => {
  const texts = await Promise.all(
    files.map((path) => Bun.file(`${import.meta.dir}/../${path}`).text())
  );
  const ungrouped = files.filter((_, index) =>
    [...(texts[index] ?? "").matchAll(CONTENT)].some(
      ([, inner = ""]) =>
        inner.includes("SelectItem") && !inner.includes("<SelectGroup")
    )
  );
  expect(files.length).toBeGreaterThan(0);
  expect(ungrouped).toEqual([]);
});
