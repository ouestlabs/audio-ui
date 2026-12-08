/**
 * Writes the site's ui components: shadcn's own for the ui-sdk base, as
 * `shadcn add` writes them in a `ui-sdk-nova` project with the site's
 * `components.json`, and from this registry what shadcn publishes none of.
 *
 * The CLI runs in a project of its own, in a temporary folder, so it changes
 * none of the site's files but the ones copied back. Its icon library is one
 * it does not know, so it leaves each `IconPlaceholder` in place: the site's
 * draws the library the customizer picks.
 *
 * Run after `bun run registry:build`: `bun run ui:sync`.
 */

import { $ } from "bun";

const WEB = `${import.meta.dir}/..`;
const ROOT = `${WEB}/../..`;
const PUBLISHED = `${WEB}/public/r/styles/ui-sdk-nova`;

// What the site imports, as shadcn publishes it: the CLI adds what they need,
// such as the label of a field.
const SHADCN = [
  "accordion",
  "alert",
  "alert-dialog",
  "aspect-ratio",
  "badge",
  "button",
  "button-group",
  "checkbox",
  "code-block",
  "collapsible",
  "command",
  "context-menu",
  "dialog",
  "dropdown-menu",
  "empty",
  "field",
  "input",
  "input-group",
  "item",
  "kbd",
  "popover",
  "select",
  "separator",
  "sheet",
  "sidebar",
  "skeleton",
  "slider",
  "spinner",
  "tabs",
  "toast",
  "toggle",
  "toggle-group",
  "tooltip",
];

// What shadcn's code block brings that the site leaves out: its hook over
// Shiki, since the site highlights with TanStack Highlight
// (`use-tanstack-highlighted-code`).
const LEFT_OUT = {
  dependencies: new Set(["shiki"]),
  files: new Set([
    "src/hooks/use-highlighted-code.ts",
    "src/lib/highlighter.tsx",
  ]),
};

// What this registry publishes for ui-sdk: what shadcn has none of, or what
// must be ui-sdk's own. Written after shadcn's, so it wins.
const OWN = ["label", "toolbar"];

const ICON_PLACEHOLDER = '"@/app/(create)/components/icon-placeholder"';
// The CLI keeps it even with `rsc: false`, and it means nothing to the site.
const USE_CLIENT = /^"use client";?\s*/;

interface Manifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

// The project the CLI writes into: the site's dependencies, at the versions
// the catalog gives them, since the CLI reads Tailwind's to pick its classes.
const project = (await $`mktemp -d`.text()).trim();
const site: Manifest = await Bun.file(`${WEB}/package.json`).json();
const catalog: Record<string, string> = (
  await Bun.file(`${ROOT}/package.json`).json()
).workspaces.catalog;
const dependencies = Object.fromEntries(
  Object.entries({ ...site.dependencies, ...site.devDependencies }).map(
    ([name, range]) => [name, range === "catalog:" ? catalog[name] : range]
  )
);
const config = await Bun.file(`${WEB}/components.json`).json();
await Bun.write(
  `${project}/package.json`,
  JSON.stringify({ dependencies, name: "site-ui", private: true })
);
await Bun.write(
  `${project}/components.json`,
  JSON.stringify({
    ...config,
    iconLibrary: "placeholder",
    tailwind: { ...config.tailwind, css: "src/globals.css" },
  })
);
await Bun.write(
  `${project}/tsconfig.json`,
  JSON.stringify({ compilerOptions: { paths: { "@/*": ["./src/*"] } } })
);
await Bun.write(`${project}/src/globals.css`, '@import "tailwindcss";\n');

await $`${WEB}/node_modules/.bin/shadcn add ${SHADCN} --yes --overwrite --silent`
  .cwd(project)
  .quiet();

const added: Manifest = await Bun.file(`${project}/package.json`).json();
const missing = Object.keys(added.dependencies ?? {}).filter(
  (name) => !(name in dependencies || LEFT_OUT.dependencies.has(name))
);
if (missing.length > 0) {
  throw new Error(`The site lacks what shadcn's ui needs: ${missing}`);
}

const written = await Array.fromAsync(
  new Bun.Glob("src/**/*.{ts,tsx}").scan({ cwd: project })
);
const fromShadcn = await Promise.all(
  written.map(async (file) => {
    if (LEFT_OUT.files.has(file)) {
      return [];
    }
    if (!file.startsWith("src/components/ui/")) {
      // A hook or a lib the ui uses: the site has its own.
      if (!(await Bun.file(`${WEB}/${file}`).exists())) {
        throw new Error(
          `shadcn's ui needs ${file}, which the site has none of`
        );
      }
      return [];
    }
    const content = await Bun.file(`${project}/${file}`).text();
    await Bun.write(
      `${WEB}/${file}`,
      content
        .replace(USE_CLIENT, "")
        .replaceAll(ICON_PLACEHOLDER, '"@/components/icon-placeholder"')
    );
    return [file];
  })
);
await $`rm -rf ${project}`.quiet();

const ours = await Promise.all(
  OWN.map(async (name) => {
    const item: { files: { content: string; target: string }[] } =
      await Bun.file(`${PUBLISHED}/${name}.json`).json();
    return Promise.all(
      item.files.map(async ({ content, target }) => {
        await Bun.write(`${WEB}/src/${target}`, `${content}\n`);
        return `src/${target}`;
      })
    );
  })
);

const paths = [...fromShadcn.flat(), ...ours.flat()];
// Formatted like the rest of the repository, so a sync shows what changed.
await $`bunx biome check --write ${paths}`.cwd(WEB).quiet().nothrow();
console.log(`Wrote ${paths.length} files`);
