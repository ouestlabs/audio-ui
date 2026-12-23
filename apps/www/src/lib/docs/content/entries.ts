import manifest from "@/lib/docs/content/entries.generated.json";
import { REACT_LIBS } from "@/lib/docs/content/framework-paths";
import packageModules from "@/lib/docs/content/package-modules.generated.json";
import { MODULE_SETS } from "@/registry/bases/modules";

/** A hook or a lib as its entry page heads it: what `scripts/build-entries.ts` reads from the registry and the sources. */
export type Entry = (typeof manifest)[number];

const byName = new Map(manifest.map((entry) => [entry.name, entry]));

/** The entry of a hook or a lib by its install name; a name the registry does not have throws, so a page never heads one that is gone. */
export function entryOf(name: string): Entry {
  const entry = byName.get(name);
  if (!entry) {
    throw new Error(`No hook or lib "${name}" in the registry.`);
  }
  return entry;
}

/** The address of an item's entry page, or nothing for an item that has none (a component, a device, a block). */
export function entryUrl(name: string): string | undefined {
  const entry = byName.get(name);
  return entry
    ? `/docs/${entry.kind === "hook" ? "hooks" : "lib"}/${entry.name}`
    : undefined;
}

const MODULE_ITEM = /^(engine|webgl|models)-(.+)$/;

/** Where an item the reader also copies is documented: a hook's or a lib's page, or a module's, which is its pieces' too (`engine-analysis-level`). */
export function itemUrl(name: string): string | undefined {
  const [, set, item = ""] = MODULE_ITEM.exec(name) ?? [];
  if (!set) {
    return entryUrl(name);
  }
  const module = Object.entries(
    MODULE_SETS[set as keyof typeof MODULE_SETS]
  ).find(
    ([each, { pieces }]) =>
      each === item || (pieces && item.startsWith(`${each}-`))
  );
  return module && `/docs/${set}/${module[0]}`;
}

/** At most this many names in an entry's import line: the exports table lists the rest. */
const IMPORTED_NAMES = 5;

/** The line a project imports an entry's values with, the first few by their order in the file. */
export function importLine(entry: Pick<Entry, "exports" | "from">): string {
  // A namespace's members, `Knob.Root`, come with one import of the namespace.
  const values = [
    ...new Set(
      entry.exports
        .filter((each) => each.kind !== "interface" && each.kind !== "type")
        .map((each) => each.name.split(".")[0] ?? each.name)
    ),
  ];
  const names =
    values.length > IMPORTED_NAMES
      ? [...values.slice(0, IMPORTED_NAMES), "/* … */"]
      : values;
  return `import { ${names.join(", ")} } from "${entry.from}";`;
}

/** A module of a published package as its page heads it: what `scripts/build-entries.ts` reads from the package and its sources. */
export type PackageModule = (typeof packageModules)[number];

const moduleByImport = new Map(packageModules.map((each) => [each.from, each]));

/** A module by what a project imports it from, such as `@/engine/time`; one the packages do not export throws. */
export function moduleOf(from: string): PackageModule {
  const found = moduleByImport.get(from);
  if (!found) {
    throw new Error(`No module "${from}" in the packages.`);
  }
  return found;
}

const MODULE_FROM = /^@\/lib\/(engine|webgl|models)\/([a-z-]+)$/;

/** The install of a module as its page shows it, from the registry's list of them: its packages, its files where they land, the item each is in when the module comes in pieces, and the items it needs. */
export function moduleInstall(from: string) {
  const [, set = "engine", module = ""] = MODULE_FROM.exec(from) ?? [];
  const spec = MODULE_SETS[set as keyof typeof MODULE_SETS][module];
  const name = `${set}-${module}`;
  return {
    dependencies: spec?.dependencies ?? [],
    files: (spec?.files ?? []).map((file) => `lib/${set}/${module}/${file}`),
    items: spec?.pieces
      ? spec.files.map((file) =>
          file === "index.ts" ? name : `${name}-${file.replace(".ts", "")}`
        )
      : undefined,
    name,
    needs: (spec?.modules ?? []).map((each) => `${set}-${each}`),
  };
}

/** An audio.js package's page on audio.js.org: `@audio/note` is at `/modules/note/`. */
export const audioJsUrl = (name: string) =>
  `https://audio.js.org/modules/${name.replace("@audio/", "")}/`;

const ENTRY_TAG = /<Entry\s+name="([^"]+)"\s*\/>/g;
const MODULE_TAG = /<Module\s+from="([^"]+)"\s*\/>/g;

/** How an item installs, as markdown: the shadcn CLI in React, ours in the other frameworks. */
function installMarkdown(name: string, reactOnly = false) {
  return [
    "```bash",
    `npx shadcn@latest add @audio-ui/${name}${reactOnly ? "" : "  # React"}`,
    ...(reactOnly ? [] : [`npx @audio-ui/cli add ${name}  # Vue, Svelte, web`]),
    "```",
  ];
}

/** An entry's head as markdown, for an agent: the install, the import, what it needs and what needs it, and its exports. */
export function entryMarkdown(entry: Entry): string {
  const list = (names: readonly string[]) =>
    names.map((name) => `\`${name}\``).join(", ") || "nothing";
  // A hook, or a lib that needs React, has no install in the other frameworks.
  const reactOnly = entry.kind === "hook" || REACT_LIBS.includes(entry.name);
  return [
    ...installMarkdown(entry.name, reactOnly),
    "",
    "```ts",
    importLine(entry),
    "```",
    "",
    `- Files: ${list(entry.files)}`,
    `- Depends on: ${list(entry.registryDependencies)}; npm: ${list(entry.dependencies)}`,
    `- Used by: ${list(entry.usedBy)}`,
    "",
    ...exportsMarkdown(entry.exports),
  ].join("\n");
}

function exportsMarkdown(exports: Entry["exports"]) {
  return [
    "| Export | Kind | What it is |",
    "| --- | --- | --- |",
    ...exports.map(
      (each) => `| \`${each.name}\` | ${each.kind} | ${each.summary} |`
    ),
  ];
}

/** A module's head as markdown, for an agent: the install, the import, what uses it, the audio.js it builds on and its exports. */
export function moduleMarkdown(packageModule: PackageModule): string {
  const list = (names: readonly string[]) =>
    names.map((name) => `\`${name}\``).join(", ") || "nothing";
  return [
    ...installMarkdown(moduleInstall(packageModule.from).name),
    "",
    "```ts",
    importLine(packageModule),
    "```",
    "",
    ...(packageModule.usedBy.length > 0
      ? [`- Used by: ${list(packageModule.usedBy)}`]
      : []),
    ...(packageModule.audiojs.length > 0
      ? [
          `- audio.js: ${packageModule.audiojs.map((name) => `[\`${name}\`](${audioJsUrl(name)})`).join(", ")}`,
        ]
      : []),
    "",
    ...exportsMarkdown(packageModule.exports),
  ].join("\n");
}

/** Each `<Entry name="…" />` and `<Module from="…" />` of a page as its head in markdown. */
export function expandEntries(content: string) {
  return content
    .replace(ENTRY_TAG, (_tag, name: string) => entryMarkdown(entryOf(name)))
    .replace(MODULE_TAG, (_tag, from: string) =>
      moduleMarkdown(moduleOf(from))
    );
}
