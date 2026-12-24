import { expect, test } from "bun:test";
import { type LibModule, MODULE_SETS } from "@/registry/bases/modules";

/**
 * The items of the engine, of webgl and of the models list each module's files, the npm packages
 * they import and the other modules they reach: the folders decide, so a file
 * added, removed or importing something new shows here first.
 */

const LIB = `${import.meta.dir}/../src/registry/lib`;
// A static import or export, and a dynamic `import("…")`.
const SPECIFIER = /(?:from\s+"|import\(\s*")([^"]+)"/g;
const NOT_SHIPPED = /\.(?:test|bench)\.ts$/;
const TEST = /\.test\.tsx?$/;
const SCOPED = /^@[^/]+\/[^/]+/;
const BARE = /^[^/]+/;

type Modules = Readonly<Record<string, LibModule>>;

const cases = Object.entries(MODULE_SETS).flatMap(([set, listed]) => {
  const folder = `${LIB}/${set}`;
  const modules = [...new Bun.Glob("*/index.ts").scanSync({ cwd: folder })].map(
    (path) => path.split("/")[0] ?? ""
  );
  return [{ folder, listed, modules, set }];
});

test.each(cases)(
  "every module of $set has its item, and only those",
  ({ listed, modules }) => {
    expect(Object.keys(listed).toSorted()).toEqual(modules.toSorted());
  }
);

const each = cases.flatMap(({ folder, listed, modules, set }) =>
  modules.map((module) => ({
    folder,
    listed,
    module,
    name: `${set}-${module}`,
  }))
);

/** What a file imports: npm packages, and modules by name, a piece of one by its file (`analysis-level`). */
function importsOf(text: string, from: string, listed: Modules) {
  const packages = new Set<string>();
  const reached = new Set<string>();
  for (const [, specifier = ""] of text.matchAll(SPECIFIER)) {
    if (specifier.startsWith(".")) {
      const [module = "", file] = new URL(specifier, `file:///${from}`).pathname
        .split("/")
        .filter(Boolean);
      reached.add(
        file && listed[module]?.pieces ? `${module}-${file}` : module
      );
    } else if (!specifier.startsWith("@/")) {
      // An alias (`@/engine/time`, `@/registry/primitives/grid`) is the registry's own: the build gives the item that installs it.
      packages.add(
        (SCOPED.exec(specifier) ?? BARE.exec(specifier))?.[0] ?? specifier
      );
    }
  }
  return { packages: [...packages], reached: [...reached] };
}

test.each(each)(
  "$name lists its files, packages and modules",
  async ({ folder, listed, module }) => {
    const files = [
      ...new Bun.Glob("**/*.ts").scanSync({ cwd: `${folder}/${module}` }),
    ]
      .filter((file) => !NOT_SHIPPED.test(file))
      .toSorted();
    const texts = await Promise.all(
      files.map((file) => Bun.file(`${folder}/${module}/${file}`).text())
    );
    const imports = files.map((file, index) =>
      importsOf(texts[index] ?? "", `${module}/${file}`, listed)
    );
    const spec = listed[module];
    const own = (name: string) =>
      name === module || (spec?.pieces && name.startsWith(`${module}-`));
    const sorted = (names: string[]) => [...new Set(names)].toSorted();
    expect(spec?.files).toEqual(files);
    expect(spec?.dependencies).toEqual(
      sorted([
        ...imports.flatMap((found) => found.packages),
        ...(spec?.peers ?? []),
      ])
    );
    expect(spec?.modules).toEqual(
      sorted(imports.flatMap((found) => found.reached)).filter(
        (name) => !own(name)
      )
    );
    // What each piece installs with, since it installs alone.
    for (const [index, file] of files.entries()) {
      if (spec?.pieces && file !== "index.ts") {
        const piece = spec.pieces[file.replace(".ts", "")];
        const { packages = [], reached = [] } = imports[index] ?? {};
        expect([file, piece?.dependencies ?? []]).toEqual([
          file,
          sorted(packages),
        ]);
        expect([file, piece?.modules ?? []]).toEqual([file, sorted(reached)]);
      }
    }
  }
);

test("what the registry installs takes a module in pieces by the file, not whole", async () => {
  const whole = Object.entries(MODULE_SETS).flatMap(([set, listed]) =>
    Object.entries(listed)
      .filter(([, spec]) => spec.pieces)
      .map(([module]) => `"@/${set}/${module}"`)
  );
  const root = `${import.meta.dir}/../src/registry`;
  const files = [
    ...new Bun.Glob("**/*.{ts,tsx,js,vue,svelte}").scanSync({ cwd: root }),
  ].filter((file) => !TEST.test(file));
  const texts = await Promise.all(
    files.map((file) => Bun.file(`${root}/${file}`).text())
  );
  expect(
    files.filter((_, index) =>
      whole.some((specifier) => texts[index]?.includes(`from ${specifier}`))
    )
  ).toEqual([]);
});
