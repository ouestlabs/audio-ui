import { expect, test } from "bun:test";
import { REGISTRY_ALIASES } from "../scripts/aliases.mts";

/**
 * The demos in plain JavaScript, Vue and Svelte are out of the TypeScript
 * paths' reach, so what they import is found by the aliases of the Vite config
 * alone: one that leads nowhere breaks the build of the site, which no other
 * test runs.
 */

const REGISTRY = `${import.meta.dir}/../src/registry`;
const ALIAS_IMPORT = /(?:from|import)\s*\(?\s*["'](@\/[^"']+)["']/g;
// What an import may leave out of the name of the file it means.
const ENDINGS = ["", ".ts", ".tsx", ".js", "/index.ts", "/index.js"];

/** Where the aliases lead an import, as Vite applies them: the first that matches. */
function resolved(specifier: string) {
  const alias = REGISTRY_ALIASES.find(({ find }) =>
    typeof find === "string"
      ? specifier.startsWith(`${find}/`)
      : find.test(specifier)
  );
  return alias && specifier.replace(alias.find, alias.replacement);
}

test("what a demo in plain JavaScript, Vue or Svelte imports is a file the build finds", async () => {
  const files = [
    ...new Bun.Glob("**/*.{js,vue,svelte}").scanSync({ cwd: REGISTRY }),
  ];
  const lost = await Promise.all(
    files.map(async (file) => {
      const text = await Bun.file(`${REGISTRY}/${file}`).text();
      const found = await Promise.all(
        [...text.matchAll(ALIAS_IMPORT)].map(async ([, specifier = ""]) => {
          const path = resolved(specifier);
          const there = await Promise.all(
            path
              ? ENDINGS.map((ending) => Bun.file(`${path}${ending}`).exists())
              : []
          );
          return there.includes(true) ? [] : [`${file}: ${specifier}`];
        })
      );
      return found.flat();
    })
  );
  expect(files.length).toBeGreaterThan(0);
  expect(lost.flat()).toEqual([]);
});
