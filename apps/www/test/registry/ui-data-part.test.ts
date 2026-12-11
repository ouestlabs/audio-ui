import { expect, test } from "bun:test";
import { Glob } from "bun";
import { builtItems, inBuiltFiles, uiNames, uiTags } from "./ui-tags";

/**
 * On the ui-sdk base, a ui component's part writes its own `data-slot` over the
 * one it is given: ui-sdk keeps it, since the part's behavior reads it. A
 * registry element that names a ui component it renders gives it `data-part`,
 * which both bases leave alone, so what looks it up finds it on either.
 */

// An attribute of a tag, read where its own attributes are: `data-slot=`.
const DATA_SLOT = /(?:^|\s)data-slot=/;

test("the registry names a ui component it renders with data-part, never data-slot", () => {
  expect(builtItems.length).toBeGreaterThan(0);
  const given = inBuiltFiles((content) =>
    [...uiTags(content, uiNames(content))]
      .filter((tag) => DATA_SLOT.test(tag.attributes))
      .map((tag) => `<${tag.name} data-slot>`)
  );
  expect(given).toEqual([]);
});

test("the site names a ui component it renders with data-part, never data-slot", async () => {
  const given: string[] = [];
  for await (const path of new Glob("src/components/**/*.tsx").scan(".")) {
    if (path.startsWith("src/components/ui/")) {
      continue;
    }
    const content = await Bun.file(path).text();
    for (const tag of uiTags(content, uiNames(content))) {
      if (DATA_SLOT.test(tag.attributes)) {
        given.push(`${path}: <${tag.name} data-slot>`);
      }
    }
  }
  expect(given).toEqual([]);
});
