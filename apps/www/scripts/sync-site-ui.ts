/**
 * Writes the site's ui components: shadcn's own source for the ui-sdk base,
 * at the version of its CLI here, as shadcn's own preview runs it, and
 * shadcn's style sheets beside the registry's (`registry/styles`). The
 * components keep their `cn-*` classes, which the sheet of the style the
 * customizer picks resolves on the page: the whole site takes the style, the
 * menu and the rest of what the customizer picks.
 *
 * Their imports are rewritten as the CLI writes them. Their icons stay
 * `IconPlaceholder`s: the site's draws the library the customizer picks.
 *
 * Run after `bun run registry:build`: `bun run ui:sync`.
 */

import { $ } from "bun";

const WEB = `${import.meta.dir}/..`;
const UI = "src/components/ui";

// What the site and the registry import. What they import comes with them.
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
  "skeleton",
  "slider",
  "spinner",
  "switch",
  "tabs",
  "toggle",
  "toggle-group",
  "tooltip",
];
const STYLES = ["vega", "nova", "maia", "lyra", "mira", "luma", "sera", "rhea"];

const ICON_PLACEHOLDER = '"@/app/(create)/components/icon-placeholder"';
// shadcn's site marks its client files, which means nothing to this one.
const USE_CLIENT = /^"use client";?\s*/;
const UI_IMPORT = /"@\/registry\/bases\/ui-sdk\/ui\/([a-z-]+)"/g;
// A hook or a lib of shadcn's site: the site has its own, at the same name.
const SITE_IMPORT = /"@\/registry\/bases\/ui-sdk\/(hooks|lib)\/([a-z-]+)"/g;
const LEFT_OVER = /"@\/(?:registry|app)\//;
// A class a style has nothing to say of.
const EMPTY_RULE = /\n\s*\.[\w-]+ \{\s*\}/g;
// The last of a button group, whose outer corners are rounded: not the hidden input ui-sdk puts after a select's trigger.
const LAST_IN_GROUP = "[&>[data-slot]:not(:has(~[data-slot]))]";
const LAST_SHOWN_IN_GROUP =
  "[&>[data-slot]:not([data-slot=select-form-input]):not(:has(~[data-slot]:not([data-slot=select-form-input])))]";
// The input group's states of what it holds, which a popup drawn inside it has too: shadcn's registry leaves the popup's out since this release, and the projects that install get it so. The next release has it.
const INPUT_GROUP = /\.cn-input-group \{[^}]*\}/;
const HELD_STATE =
  /has-(?:(disabled)|\[(\[data-slot\S*?)\]):(?=(?:bg|border|opacity|ring)-)/g;
const outsidePopups = (rule: string) =>
  rule.replace(
    HELD_STATE,
    (held, disabled, selector) =>
      `${held}[&:not(:has([popover]_${disabled ? ":disabled" : selector}))]:`
  );
const PACKAGE_IMPORT = /from "((?:@[^/"]+\/)?[^/".@][^/"]*)/g;

const { version } = await Bun.file(
  `${WEB}/node_modules/shadcn/package.json`
).json();
const SOURCE = `https://raw.githubusercontent.com/shadcn-ui/ui/shadcn@${version}/apps/v4/registry`;

async function fromSource(path: string) {
  const response = await fetch(`${SOURCE}/${path}`);
  if (!response.ok) {
    throw new Error(`shadcn ${version} has no ${path} (${response.status})`);
  }
  return response.text();
}

/** The sources of `names` and of what they import, fetched a level at a time. */
async function withImports(
  names: Iterable<string>,
  found = new Map<string, string>()
): Promise<Map<string, string>> {
  const fresh = [...new Set(names)].filter((name) => !found.has(name));
  if (fresh.length === 0) {
    return found;
  }
  const fetched = await Promise.all(
    fresh.map((name) => fromSource(`bases/ui-sdk/ui/${name}.tsx`))
  );
  const imported: string[] = [];
  for (const [index, name] of fresh.entries()) {
    const source = fetched[index] as string;
    found.set(name, source);
    for (const [, dependency] of source.matchAll(UI_IMPORT)) {
      imported.push(dependency as string);
    }
  }
  return withImports(imported, found);
}

const sources = await withImports(SHADCN);

// What shadcn's ui needs, the site must have.
const site = await Bun.file(`${WEB}/package.json`).json();
const installed = new Set([
  ...Object.keys(site.dependencies ?? {}),
  ...Object.keys(site.devDependencies ?? {}),
]);
const missing = new Set<string>();
for (const source of sources.values()) {
  for (const [, specifier] of source.matchAll(PACKAGE_IMPORT)) {
    const name = (specifier as string).startsWith("@")
      ? (specifier as string).split("/").slice(0, 2).join("/")
      : (specifier as string).split("/")[0];
    if (name && !installed.has(name)) {
      missing.add(name);
    }
  }
}
const siteModules = new Set(
  [...sources.values()].flatMap((source) =>
    [...source.matchAll(SITE_IMPORT)].map(
      ([, folder, name]) => `${folder}/${name}`
    )
  )
);
const lacking = await Promise.all(
  [...siteModules].map(async (module) => {
    const [ts, tsx] = await Promise.all([
      Bun.file(`${WEB}/src/${module}.ts`).exists(),
      Bun.file(`${WEB}/src/${module}.tsx`).exists(),
    ]);
    return ts || tsx ? null : `@/${module}`;
  })
);
for (const module of lacking) {
  if (module) {
    missing.add(module);
  }
}
if (missing.size > 0) {
  throw new Error(`The site lacks what shadcn's ui needs: ${[...missing]}`);
}

const uiPaths = await Promise.all(
  [...sources].map(async ([name, source]) => {
    const content = source
      .replace(USE_CLIENT, "")
      .replaceAll(ICON_PLACEHOLDER, '"@/components/icon-placeholder"')
      .replace(UI_IMPORT, '"@/components/ui/$1"')
      .replace(SITE_IMPORT, '"@/$1/$2"');
    if (LEFT_OVER.test(content)) {
      throw new Error(`shadcn's ${name} imports a file of its own site`);
    }
    const path = `${UI}/${name}.tsx`;
    await Bun.write(`${WEB}/${path}`, content);
    return path;
  })
);
// A component the site no longer imports goes.
const present = await Array.fromAsync(
  new Bun.Glob("*.tsx").scan(`${WEB}/${UI}`)
);
await Promise.all(
  present
    .filter((file) => !sources.has(file.slice(0, -".tsx".length)))
    .map((file) => Bun.file(`${WEB}/${UI}/${file}`).delete())
);

// shadcn's style sheets, which resolve the `cn-*` classes by style, here and
// in the registry's own items.
const stylePaths = await Promise.all(
  STYLES.map(async (style) => {
    const path = `src/registry/styles/style-${style}.css`;
    await Bun.write(
      `${WEB}/${path}`,
      (await fromSource(`styles/style-${style}.css`))
        .replace(EMPTY_RULE, "")
        .replaceAll(LAST_IN_GROUP, LAST_SHOWN_IN_GROUP)
        .replace(INPUT_GROUP, outsidePopups)
    );
    return path;
  })
);

const paths = [...uiPaths, ...stylePaths];
// Formatted like the rest of the repository, so a sync shows what changed.
await $`bunx biome check --write ${paths}`.cwd(WEB).quiet();
console.log(`Wrote ${paths.length} files from shadcn ${version}`);
