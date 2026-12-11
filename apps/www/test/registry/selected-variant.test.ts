import { expect, test } from "bun:test";

/**
 * The primitives and ui-sdk mark a held or chosen part with a bare
 * `data-selected`, and `shadcn/tailwind.css` makes the `data-selected:`
 * variant match `[data-selected="true"]` only: a class written with it never
 * applies. `data-[selected]:` matches the attribute as they write it.
 */

const SELECTED_VARIANT = /\bdata-selected:/;

// The ui components' styles are shadcn's, for its own components.
const SHADCN_STYLE = /^registry\/styles\/style-[a-z]+\.css$/;

test("no style of ours uses the data-selected: variant", async () => {
  const root = `${import.meta.dir}/../../src`;
  const found: string[] = [];
  for await (const path of new Bun.Glob(
    "{registry,content}/**/*.{css,mdx,ts,tsx}"
  ).scan(root)) {
    if (SHADCN_STYLE.test(path)) {
      continue;
    }
    if (SELECTED_VARIANT.test(await Bun.file(`${root}/${path}`).text())) {
      found.push(path);
    }
  }
  expect(found).toEqual([]);
});
