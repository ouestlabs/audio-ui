/**
 * Writes an app's ui components from shadcn's ui-sdk base, in the app's style,
 * as the shadcn CLI of this repository installs them: the components the app's
 * sources import and what those import. A component nothing imports goes.
 *
 * The CLI also writes the app's style sheet and the versions of the
 * dependencies the app already has: both are put back, so the app keeps its
 * theme and the repository's catalog.
 *
 *   bun run ui:sync      # in an app, or from the root for every app
 *
 * The site writes its own (`apps/www`, `bun run ui:sync`): shadcn's source with
 * its `cn-*` classes, which the sheet of every style resolves on its pages.
 */

import { $ } from "bun";

const APP = process.cwd();
const UI = `${APP}/src/components/ui`;
const MANIFEST = `${APP}/package.json`;
const UI_IMPORT = /["']@\/components\/ui\/([a-z-]+)["']/g;
const USE_CLIENT = /^"use client";?\s*/;
// How the CLI lists a file it wrote.
const WRITTEN = /^\s+- (\S+)$/gm;
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies"] as const;

type Manifest = Partial<
  Record<(typeof DEPENDENCY_FIELDS)[number], Record<string, string>>
>;

const config = await Bun.file(`${APP}/components.json`).json();
const css = `${APP}/${config.tailwind.css}`;
const { version } = await Bun.file(
  `${APP}/node_modules/shadcn/package.json`
).json();

/** The names of the ui components the given files import. */
async function importedUi(paths: string[]): Promise<Set<string>> {
  const texts = await Promise.all(paths.map((path) => Bun.file(path).text()));
  return new Set(
    texts.flatMap((text) =>
      [...text.matchAll(UI_IMPORT)].map(([, name]) => name as string)
    )
  );
}

async function scan(pattern: string, cwd: string): Promise<string[]> {
  const files = await Array.fromAsync(new Bun.Glob(pattern).scan(cwd));
  return files.map((file) => `${cwd}/${file}`);
}

const sources = (await scan("**/*.{ts,tsx,vue}", `${APP}/src`)).filter(
  (file) => !file.startsWith(`${UI}/`)
);
const names = [...(await importedUi(sources))].sort();
if (names.length === 0) {
  console.log("The app imports no ui component");
  process.exit(0);
}

const sheet = await Bun.file(css).text();
const manifest: Manifest = await Bun.file(MANIFEST).json();
// The CLI writes what the components import as well, such as a hook.
const written = new Set<string>();
try {
  const { stdout } =
    await $`bunx shadcn@${version} add ${names} --yes --overwrite`.cwd(APP);
  for (const [, path] of stdout.toString().matchAll(WRITTEN)) {
    written.add(`${APP}/${path}`);
  }
} finally {
  await Bun.write(css, sheet);
  const installed: Manifest = await Bun.file(MANIFEST).json();
  for (const field of DEPENDENCY_FIELDS) {
    Object.assign(installed[field] ?? {}, manifest[field]);
  }
  await Bun.write(MANIFEST, `${JSON.stringify(installed, null, 2)}\n`);
  await $`bun install`.cwd(APP).quiet();
}

/** Removes the ui components nothing imports, until none is left. */
async function dropUnused(): Promise<void> {
  const present = await scan("*.tsx", UI);
  const used = new Set([...names, ...(await importedUi(present))]);
  const unused = present.filter(
    (file) => !used.has(file.slice(UI.length + 1, -".tsx".length))
  );
  if (unused.length === 0) {
    return;
  }
  await Promise.all(unused.map((file) => Bun.file(file).delete()));
  await dropUnused();
}
await dropUnused();

// What the CLI wrote and is still there. It marks client files, which means
// nothing to an app of TanStack Start.
const kept = await Promise.all(
  [...written].map(async (file) =>
    (await Bun.file(file).exists()) ? file : ""
  )
);
const files = kept.filter(Boolean);
await Promise.all(
  files.map(async (file) => {
    const text = await Bun.file(file).text();
    if (USE_CLIENT.test(text)) {
      await Bun.write(file, text.replace(USE_CLIENT, ""));
    }
  })
);
// Formatted like the rest of the repository, so a sync shows what changed.
await $`bunx biome check --write ${files}`.cwd(APP).quiet().nothrow();
console.log(`Wrote ${files.length} files from shadcn ${version}`);
