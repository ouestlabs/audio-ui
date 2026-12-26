/**
 * Build Static Registry
 *
 * Pre-compiles every registry item (the audio components, hooks and lib items,
 * and the catalog blocks and demos under `registry/bases/`) into
 * static JSON in `public/r/styles/`, so the registry is served from the CDN
 * edge with no serverless function in between.
 *
 * Output:
 *   public/r/styles/index.json             the styles on offer
 *   public/r/styles/{style}/{name}.json    one file per item per style
 *   public/r/styles/{style}/registry.json  the style's items, without file contents
 *
 * The `default` style is not written: the Worker redirects it to DEFAULT_STYLE.
 *
 * Run: bun run registry:build
 */

import { $ } from "bun";
import { transformStyleClassNames } from "../src/lib/code/code-utils.ts";
import { isCatalogItemName } from "../src/lib/registry/catalog/catalog-name.ts";
import { ENVELOPE_SHAKE } from "../src/registry/bases/audio-ui/_registry.ts";
import {
  envelopeParts,
  envelopeSizes,
} from "../src/registry/bases/audio-ui/elements/envelope-parts.ts";
import {
  faderParts,
  faderSizes,
} from "../src/registry/bases/audio-ui/elements/fader-parts.ts";
import {
  knobParts,
  knobSizes,
} from "../src/registry/bases/audio-ui/elements/knob-parts.ts";
import {
  meterParts,
  meterSizes,
} from "../src/registry/bases/audio-ui/elements/meter-parts.ts";
import { padParts } from "../src/registry/bases/audio-ui/elements/pad-parts.ts";
import {
  pianoParts,
  pianoSizes,
} from "../src/registry/bases/audio-ui/elements/piano-parts.ts";
import { pianoRollParts } from "../src/registry/bases/audio-ui/elements/piano-roll-parts.ts";
import { plotParts } from "../src/registry/bases/audio-ui/elements/plot-parts.ts";
import { sequencerParts } from "../src/registry/bases/audio-ui/elements/sequencer-parts.ts";
import { transportParts } from "../src/registry/bases/audio-ui/elements/transport-parts.ts";
import { waveformParts } from "../src/registry/bases/audio-ui/elements/waveform-parts.ts";
import {
  xypadParts,
  xypadSizes,
} from "../src/registry/bases/audio-ui/elements/xypad-parts.ts";
import { HARDWARE_CSS } from "../src/registry/bases/audio-ui/skins/hardware-css.ts";
import { NEU_CSS } from "../src/registry/bases/audio-ui/skins/neu-css.ts";
import { categories, rootSeo } from "../src/registry/bases/categories.ts";
import { HOOK_GROUPS, LIB_GROUPS } from "../src/registry/bases/items.ts";
import {
  moduleDependencies,
  rewriteModuleImports,
} from "../src/registry/bases/modules.ts";
import {
  rewriteAdapter,
  rewritePrimitiveImports,
  SHARED_ITEMS,
  SHIPPED_PRIMITIVES,
  sharedDependencies,
} from "../src/registry/bases/primitives.ts";
import { BASES } from "../src/registry/bases.ts";
import { THEMES } from "../src/registry/themes.ts";
import {
  type CssObject,
  type Parts,
  portableSheet,
  type Sizes,
  themeSheet,
} from "./portable-css.ts";
import {
  parameterFieldParts,
  parameterFieldSizes,
} from "./portable-parameter-field.ts";
import {
  actionFieldParts,
  actionFieldSizes,
  angleFieldParts,
  angleFieldSizes,
  choiceFieldParts,
  choiceFieldSizes,
  colorFieldParts,
  colorFieldPicker,
  colorFieldSizes,
  hintTip,
  monitorFieldParts,
  monitorFieldSizes,
  rangeFieldParts,
  rangeFieldSizes,
  selectFieldMenu,
  selectFieldParts,
  selectFieldSizes,
  settingsPanelParts,
  sliderFieldParts,
  sliderFieldSizes,
  switchFieldParts,
  switchFieldSizes,
  textFieldParts,
  textFieldSizes,
  vectorFieldParts,
  vectorFieldSizes,
  xyFieldParts,
  xyFieldSizes,
} from "./portable-setting-fields.ts";
import { plainSkinSheet, skinSheet } from "./skin-css.ts";
import { writeIfChanged } from "./write-if-changed.ts";

// ---------------------------------------------------------------------------
// Where things are
// ---------------------------------------------------------------------------

const PROJECT_ROOT = `${import.meta.dir}/..`;
const REGISTRY = `${PROJECT_ROOT}/src/registry`;
const BASES_DIR = `${REGISTRY}/bases`;
const OUTPUT_ROOT = `${PROJECT_ROOT}/public/r/styles`;

const NAMESPACE = "@audio-ui";
const HOMEPAGE = "https://www.audio-ui.dev";
const DEFAULT_STYLE = "ui-sdk-nova";

/** The folders at the registry root: a file path that starts with one is read from there, the others from `bases/`. */
const ROOT_FOLDERS = ["lib", "primitives"];
const isRootPath = (path: string) =>
  ROOT_FOLDERS.some((folder) => path.startsWith(`${folder}/`));

// Style names only: `registry/styles.tsx` also holds inline JSX icon SVGs that
// can't be evaluated here, and the set is `registry/styles/style-*.css`.
const STYLES = ["vega", "nova", "maia", "lyra", "mira", "luma", "rhea", "sera"];

// The folders that hold registry items. Each `_registry.ts` exports
// an array named after its folder, in camel case (`audioUi` for `audio-ui`); a later folder wins on a repeated name.
const REGISTRY_FOLDERS = [
  "audio-ui",
  "devices",
  "hooks",
  "components",
  "lib",
  "primitives",
];

// A folder a registry file imports from, and where it lands in a project. The longest first: `audio-ui/` is every folder of audio.
const INSTALL_PREFIXES: [prefix: string, installed: string][] = [
  ["audio-ui/elements/", "@/components/audio-ui/"],
  ["audio-ui/panels/", "@/components/audio-ui/"],
  ["audio-ui/", "@/components/audio-ui/"],
  ["hooks/", "@/hooks/"],
  ["lib/", "@/lib/"],
  ["components/", "@/components/examples/"],
];

// A module of a source tree, by what follows its root: `bases/`, or `lib/` and `primitives/` at the registry root. One pass finds every import of a file, where a pattern for each file of the registry read it a thousand times over.
const SOURCE_MODULE =
  /@\/registry\/(?:bases\/|(?=(?:lib|primitives)\/))([^"'`\s]*)/g;

// A lib or a hook written in a group folder installs beside the others: `lib/notes/note-edits` is `@/lib/note-edits`.
const GROUP_MODULE = new RegExp(
  `^(lib/(?:${Object.keys(LIB_GROUPS).join("|")})|hooks/(?:${Object.keys(HOOK_GROUPS).join("|")}))/([^/]+)$`
);

const CSS_COMMENT = /\/\*[\s\S]*?\*\//g;
const STYLE_WRAPPER = /\.style-[a-z]+\s*\{([\s\S]*)\}\s*$/;
const APPLY_RULE = /\.([a-zA-Z0-9_-]+)\s*\{\s*@apply\s+([^;]+);\s*\}/g;
const CN_CLASS = /\bcn-[a-zA-Z0-9_-]+\b/;
const CN_CLASSES = new RegExp(CN_CLASS.source, "g");
// The color and surface of menus made in TypeScript (`MENU_LOOK`): the customizer's on the site, the theme's popover in a project, since the shadcn CLI writes `menuColor` in JSX alone.
const MENU_LOOK = '"cn-menu-target cn-menu-translucent"';
const EXPORT_DEFAULT = /export default/g;
// What a file installed beside it is imported as, `@/components/audio-ui/…`: `$lib/…` in Svelte.
const INSTALLED_AUDIO_UI = /"@\/components\/audio-ui\//g;
// The state attributes the style hooks are written against, and the ones ui-sdk's parts carry instead.
const GROUP_ORIENTATION = /group-data-(horizontal|vertical)\//g;
const ORIENTATION = /(?<![\w\]-])data-(horizontal|vertical):/g;
const ACTIVE = /(?<![\w-])data-active\b/g;
// The same attribute as a bracket variant, `in-data-[active]:` or `group-data-[active]/cursor:`, which the audio hooks use for a primitive's part: renamed with it.
const ACTIVE_VARIANT = /\bdata-\[active\]/g;
const POPUP_OPEN = /\bdata-popup-open\b/g;
// input-otp marks its active slot `data-active="true"`, ui-sdk with a bare `data-active`.
const ACTIVE_TRUE = /\bdata-\[active=true\]/g;
// vaul names a drawer's edge `data-vaul-drawer-direction`, ui-sdk `data-side`.
const DRAWER_DIRECTION = /\bdata-\[vaul-drawer-direction=/g;
const DEMO_METADATA =
  /^\s*\/\/\s*(?:Description|Order|GridSize|PreviewHeight):.*$\n?/gm;

// Checks of the verification pass.
const MAX_LINE_LENGTH = 2000;
const SVG_PATH_DATA = /^\s*d ?=/;
// A bundle the engine ships as a string (`bun run engine:worklet` writes it): one long line by design.
const BUNDLED_SOURCE = /-source\.ts$/;
const STYLE_TOKEN = new RegExp(`\\bstyle-(?:${STYLES.join("|")}):`);
const REGISTRY_IMPORT = /@\/registry\/(?:bases|lib|primitives)\//;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SourceFile {
  path: string;
  target?: string;
  type: string;
}

/** An item as `_registry.ts` declares it. */
interface SourceItem {
  categories?: string[];
  css?: Record<string, unknown>;
  cssVars?: Record<string, unknown>;
  dependencies?: string[];
  description?: string;
  devDependencies?: string[];
  docs?: string;
  files?: SourceFile[];
  name: string;
  registryDependencies?: string[];
  title?: string;
  type: string;
}

interface BuiltFile {
  content: string;
  path: string;
  target: string;
  type: string;
}

/** An item as the registry serves it, keys in the order they are written. */
interface BuiltItem {
  $schema: string;
  css?: Record<string, unknown>;
  cssVars?: Record<string, unknown>;
  dependencies?: string[];
  description?: string;
  devDependencies?: string[];
  docs?: string;
  files: BuiltFile[];
  name: string;
  registryDependencies?: string[];
  title?: string;
  type: string;
}

/** One style of one base, with the `cn-*` classes it defines. */
interface StyleBuild {
  cnClasses: Map<string, string>;
  name: string;
}

const DASH_LETTER = /-([a-z])/g;

interface Problem {
  detail: string;
  kind: string;
}

// ---------------------------------------------------------------------------
// cn-* class expansion, mirrors how ui.shadcn.com serves its own registry:
// components reference placeholder classes like `cn-fader-track`, defined in
// registry/styles/audio/style-{style}.css (a `.style-{name} { .cn-x { @apply
// ...; } }` block). The official registry never ships that placeholder text,
// it's resolved to real utility classes before the JSON is served, so the
// shadcn CLI never meets a `cn-*` token it has no definition for and would
// silently strip.
// ---------------------------------------------------------------------------

async function readCnClasses(style: string): Promise<Map<string, string>> {
  const classes = new Map<string, string>();
  // The hooks of the audio components, then those of the ui components: `registry/styles` is the shadcn-derived set the `ui-sdk` base's own components use.
  const files = await Promise.all(
    [
      `${REGISTRY}/styles/audio/style-${style}.css`,
      `${REGISTRY}/styles/style-${style}.css`,
    ].map(async (path) => {
      const css = Bun.file(path);
      return (await css.exists()) ? await css.text() : "";
    })
  );
  for (const css of files) {
    const source = css.replace(CSS_COMMENT, "");
    const rules = source.match(STYLE_WRAPPER)?.[1] ?? source;
    for (const [, className, utilities] of rules.matchAll(APPLY_RULE)) {
      if (!classes.has(className)) {
        classes.set(className, utilities.trim());
      }
    }
  }
  return classes;
}

/** The hooks of a style name the attributes of the parts they were written for: ui-sdk's parts carry others. */
function toUiSdkAttributes(content: string): string {
  return content
    .replace(ACTIVE, "data-selected")
    .replace(ACTIVE_VARIANT, "data-[selected]")
    .replace(GROUP_ORIENTATION, "group-data-[orientation=$1]/")
    .replace(ORIENTATION, "data-[orientation=$1]:")
    .replace(POPUP_OPEN, "data-open")
    .replace(ACTIVE_TRUE, "data-[active]")
    .replace(DRAWER_DIRECTION, "data-[side=");
}

function expandCnClasses(
  content: string,
  cnClasses: Map<string, string>
): string {
  if (cnClasses.size === 0) {
    return content;
  }
  return content.replace(CN_CLASSES, (token) => cnClasses.get(token) ?? token);
}

// ---------------------------------------------------------------------------
// Items of a base
// ---------------------------------------------------------------------------

const camelCase = (name: string) =>
  name.replace(DASH_LETTER, (_, letter: string) => letter.toUpperCase());

async function loadFolder(folder: string): Promise<SourceItem[]> {
  const path = `${ROOT_FOLDERS.includes(folder) ? REGISTRY : BASES_DIR}/${folder}/_registry.ts`;
  if (!(await Bun.file(path).exists())) {
    return [];
  }
  const registry: Record<string, SourceItem[] | undefined> = await import(path);
  return registry[camelCase(folder)] ?? [];
}

async function loadItems(): Promise<Map<string, SourceItem>> {
  const folders = await Promise.all(REGISTRY_FOLDERS.map(loadFolder));
  return new Map(folders.flat().map((item) => [item.name, item]));
}

// ---------------------------------------------------------------------------
// Manifests: components.json, registry.json and seo.json are DERIVED from
// the components/_registry.ts files (items) and categories.ts (curated editorial).
// Category counts are computed, never hand-summed. Item tags not listed in
// categories.ts are free-form search tags and are left alone; a curated
// category with zero items fails the build.
// ---------------------------------------------------------------------------

/** An item without a title is named by its slug, read as words: `block-delay` is `Block delay`. */
function readableTitle(name: string) {
  const words = name.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

async function buildManifests(): Promise<void> {
  const items = await loadFolder("components");

  const catalog = items.map((item) => ({
    categories: item.categories ?? [],
    description: item.description ?? "",
    name: item.name,
    title: item.title ?? readableTitle(item.name),
  }));

  const categoryEntries = categories.map((category) => {
    const count = items.filter((item) =>
      (item.categories ?? []).includes(category.name)
    ).length;
    if (count === 0) {
      throw new Error(
        `Category "${category.name}" in categories.ts has no catalog items, remove it from categories.ts or tag items with it.`
      );
    }
    return {
      count,
      description: category.description,
      label: category.label,
      name: category.name,
    };
  });

  const seo: Record<string, unknown> = {
    root: {
      description: rootSeo.description,
      intro: rootSeo.intro,
      keywords: rootSeo.keywords,
      title: rootSeo.title,
    },
  };
  for (const category of categories) {
    seo[category.name] = {
      description:
        category.seo?.description ??
        `${category.description} {{count}} components.`,
      intro:
        category.seo?.intro ??
        `Browse {{count}} ${category.label.toLowerCase()} components for Audio UI, built on top of shadcn/ui.`,
      title: category.seo?.title ?? category.label,
    };
  }

  const manifests = {
    "components.json": catalog,
    "registry.json": {
      categories: categoryEntries,
      totalComponents: items.length,
    },
    "seo.json": seo,
  };
  await Promise.all(
    Object.entries(manifests).map(async ([file, data]) => {
      const text = `${JSON.stringify(data, null, 2)}\n`;
      // Formatted as the repo's Biome formats it, so build then lint is idempotent.
      const formatted =
        await $`bunx biome check --write --stdin-file-path=${`src/registry/bases/${file}`} < ${new Response(text)}`
          .cwd(PROJECT_ROOT)
          .quiet()
          .text()
          .catch(() => {
            console.warn(
              `  Manifests: biome could not format ${file} (non-fatal)`
            );
            return text;
          });
      await writeIfChanged(`${BASES_DIR}/${file}`, formatted);
    })
  );

  console.log(
    `  Manifests: components.json (${catalog.length} items), registry.json (${categoryEntries.length} categories, counts derived), seo.json`
  );
}

// ---------------------------------------------------------------------------
// One item, in one style
// ---------------------------------------------------------------------------

/** Each import of a source tree becomes where it installs: a file that says where it lands (`explicitTargets`) by its own address, any other by its folder. */
function rewriteSourceImports(code: string): string {
  return code.replace(
    SOURCE_MODULE,
    (module, path: string, offset: number, text: string) => {
      // Only a whole address, closed by its quote, is a file's own.
      const installed =
        text[offset + module.length] === '"'
          ? explicitTargets.get(path)
          : undefined;
      if (installed !== undefined) {
        return installed;
      }
      const flat = GROUP_MODULE.exec(path);
      if (flat) {
        return `@/${flat[1]?.split("/")[0]}/${flat[2]}`;
      }
      for (const [prefix, folder] of INSTALL_PREFIXES) {
        if (path.startsWith(prefix)) {
          return folder + path.slice(prefix.length);
        }
      }
      return module;
    }
  );
}

function transformImportPaths(code: string): string {
  return rewriteSourceImports(code).replace(DEMO_METADATA, "").trimStart();
}

/** Where a file lands in a project when its item doesn't say. */
function defaultTarget(item: SourceItem, file: SourceFile, fileName: string) {
  if (isCatalogItemName(item.name)) {
    return `components/examples/${fileName}`;
  }
  switch (file.type) {
    // Every Audio UI component lands in one folder named after the library,
    // imported as `@/components/audio-ui/<name>`.
    case "registry:ui":
      return `components/audio-ui/${fileName}`;
    case "registry:hook":
      return `hooks/${fileName}`;
    case "registry:lib":
      return `lib/${fileName}`;
    default:
      return `components/${fileName}`;
  }
}

async function buildFile(
  file: SourceFile,
  item: SourceItem,
  build: StyleBuild
): Promise<BuiltFile | null> {
  const source = isRootPath(file.path)
    ? `src/registry/${file.path}`
    : `src/registry/bases/${file.path}`;
  let content: string;
  try {
    content = await Bun.file(`${PROJECT_ROOT}/${source}`).text();
  } catch {
    console.error(`  Failed to read: ${source}`);
    return null;
  }

  // 1. Style-specific classNames (style-vega:bg-white becomes bg-white)
  content = transformStyleClassNames(content, build.name);
  // 2. cn-* placeholder classes become their utility classes
  content = expandCnClasses(
    content.replaceAll(MENU_LOOK, '""'),
    build.cnClasses
  );
  content = toUiSdkAttributes(content);
  // 3. Import paths become the paths the files land at
  content = transformImportPaths(content);
  // 4. export default becomes a named export
  if (file.type !== "registry:page") {
    content = content.replace(EXPORT_DEFAULT, "export");
  }
  // 5. An adapter of a primitive written in the registry imports it by a relative path
  const adapter = ADAPTER_ITEM.exec(item.name);
  if (adapter?.[1] && SHIPPED_PRIMITIVES.has(adapter[1])) {
    content = rewriteAdapter(adapter[2] ?? "", content);
  } else {
    // 6. Any other file imports such a primitive where its adapter installs it
    content = rewritePrimitiveImports(
      content,
      file.path.includes("/svelte/") || file.path.endsWith(".svelte")
    );
  }
  // 7. A Svelte file, or one that installs beside it, reads what is there under `$lib`, where shadcn-svelte puts it, and `cn` too.
  if (file.path.endsWith(".svelte") || SVELTE_ROOT.test(file.target ?? "")) {
    content = content
      .replace(INSTALLED_AUDIO_UI, '"$$lib/components/audio-ui/')
      .replaceAll('"@/lib/utils"', '"$$lib/utils"');
  }

  // 8. A module of the engine or of webgl is imported where it installs, `@/lib/engine/<module>`
  content = rewriteModuleImports(content);
  content = content.trim();
  // 9. A React component is one of the client, which a page of Next.js is told: the sources say nothing of it, and shadcn's CLI leaves it out of a project with no server components
  if (file.path.endsWith(".tsx")) {
    content = `"use client"\n\n${content}`;
  }

  const fileName = file.path.slice(file.path.lastIndexOf("/") + 1);
  const target = file.target || defaultTarget(item, file, fileName);
  return {
    content,
    path: fileName,
    target,
    type: file.type,
  };
}

/**
 * The item's own dependencies, and the shared items that install what its
 * files import from the primitives (`pitch`, `piano-roll-edits`…): the
 * import is the declaration, so it cannot be left out. An item that ships a
 * file itself does not ask for it.
 */
function withSharedItems(item: SourceItem, files: BuiltFile[]) {
  const own = new Set(files.map((file) => file.target));
  const needed = files
    .flatMap((file) => [
      ...sharedDependencies(file.content),
      ...moduleDependencies(file.content),
    ])
    .filter((name) => {
      const shared = SHARED_ITEMS[name];
      // A module of the engine or of webgl is installed by its own item, never shipped by another.
      if (!shared) {
        return name !== item.name;
      }
      const targets = shared.files.map((file) => `components/audio-ui/${file}`);
      return !targets.every((target) => own.has(target)) && name !== item.name;
    });
  if (needed.length === 0) {
    return item.registryDependencies;
  }
  return [...new Set([...(item.registryDependencies ?? []), ...needed])];
}

async function buildItem(
  item: SourceItem,
  build: StyleBuild
): Promise<BuiltItem | null> {
  const files = (
    await Promise.all(
      (item.files ?? []).map((file) => buildFile(file, item, build))
    )
  ).filter((file) => file !== null);

  // A barrel item (`@audio-ui/ui`, `@audio-ui/hooks`) has no files of its own,
  // it only aggregates registryDependencies for a one-shot install, and an
  // alias for a lib that moved into a package only installs that package, and
  // a skin is its `css` alone. Still emit them; skip only when there is
  // nothing to serve at all.
  if (
    files.length === 0 &&
    !item.registryDependencies?.length &&
    !item.dependencies?.length &&
    !item.css
  ) {
    return null;
  }

  return {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    css: item.css,
    cssVars: item.cssVars,
    dependencies: item.dependencies,
    description: item.description,
    devDependencies: item.devDependencies,
    docs: item.docs,
    files,
    name: item.name,
    // Our own items are served under the @audio-ui namespace.
    registryDependencies: withSharedItems(item, files)?.map((dependency) =>
      itemNames.has(dependency) ? `${NAMESPACE}/${dependency}` : dependency
    ),
    title: item.title,
    type: item.type,
  };
}

/** An item as `registry.json` lists it: no `$schema`, no file contents. */
function indexEntry(item: BuiltItem) {
  const { $schema: _schema, ...entry } = item;
  return {
    ...entry,
    files: item.files.map(({ path, target, type }) => ({ path, target, type })),
  };
}

// ---------------------------------------------------------------------------
// One style: build every item, write it, list it
// ---------------------------------------------------------------------------

/** The files this build writes under `OUTPUT_ROOT`, so the ones it no longer writes can go. */
const outputs = new Set<string>();

/** Writes a file of `OUTPUT_ROOT` if its content changed: `true` when it did. */
function emit(path: string, content: string) {
  outputs.add(path);
  return writeIfChanged(`${OUTPUT_ROOT}/${path}`, content);
}

async function emitItem(name: string, build: StyleBuild) {
  const item = sourceItems.get(name);
  const built = item ? await buildItem(item, build) : null;
  if (!built) {
    return null;
  }
  const text = JSON.stringify(built);
  const changed = await emit(`${build.name}/${name}.json`, text);
  return { built, bytes: Buffer.byteLength(text), changed };
}

async function buildStyle(build: StyleBuild) {
  const names = [...itemNames];
  const outcomes = await Promise.allSettled(
    names.map((name) => emitItem(name, build))
  );

  const emitted = outcomes.flatMap((outcome) =>
    outcome.status === "fulfilled" && outcome.value ? [outcome.value] : []
  );
  const failures = outcomes.flatMap((outcome, index) =>
    outcome.status === "rejected"
      ? [{ name: names[index], reason: outcome.reason }]
      : []
  );
  for (const { name, reason } of failures) {
    console.error(`  Error building ${build.name}/${name}:`, reason);
  }

  // registry.json lists the style's items for `shadcn search` and `list`.
  await emit(
    `${build.name}/registry.json`,
    JSON.stringify({
      $schema: "https://ui.shadcn.com/schema/registry.json",
      homepage: HOMEPAGE,
      items: emitted.map(({ built }) => indexEntry(built)),
      name: "audio-ui",
    })
  );

  return {
    bytes: emitted.reduce((total, { bytes }) => total + bytes, 0),
    changed: emitted.filter(({ changed }) => changed).length,
    errors: failures.length,
    files: emitted.length,
    name: build.name,
  };
}

// ---------------------------------------------------------------------------
// Verification pass: read back every generated JSON and check its integrity
// ---------------------------------------------------------------------------

function contentProblems({ content, path }: BuiltFile): Problem[] {
  const problems: Problem[] = [];

  // Collapsed code: a line this long is a minified or unformatted file. SVG
  // path data is legitimately long.
  const lines = content.split("\n");
  const collapsed = BUNDLED_SOURCE.test(path)
    ? -1
    : lines.findIndex(
        (line) => line.length > MAX_LINE_LENGTH && !SVG_PATH_DATA.test(line)
      );
  if (collapsed !== -1) {
    problems.push({
      detail: `line ${collapsed + 1} is ${lines[collapsed]?.length} chars (file "${path}")`,
      kind: "COLLAPSED CODE",
    });
  }
  // Everything below must have been resolved while building.
  if (STYLE_TOKEN.test(content)) {
    problems.push({
      detail: "still contains style-*: tokens",
      kind: "UNTRANSFORMED STYLE",
    });
  }
  if (CN_CLASS.test(content)) {
    problems.push({
      detail: "still contains cn-* tokens",
      kind: "UNEXPANDED CN CLASS",
    });
  }
  if (REGISTRY_IMPORT.test(content)) {
    problems.push({
      detail: "still contains registry import paths",
      kind: "UNTRANSFORMED IMPORT",
    });
  }
  return problems;
}

function findProblems(data: Partial<BuiltItem>): Problem[] {
  if (!(data.name && data.type && Array.isArray(data.files))) {
    return [{ detail: "missing name, type, or files", kind: "INVALID SCHEMA" }];
  }

  // The files before an empty one are checked, the ones after are not.
  const emptyAt = data.files.findIndex(
    (file) => !file.content || typeof file.content !== "string"
  );
  const checked = emptyAt === -1 ? data.files : data.files.slice(0, emptyAt);
  const problems = checked.flatMap(contentProblems);

  const empty = data.files[emptyAt];
  if (empty) {
    problems.push({
      detail: `file "${empty.path}" has no content`,
      kind: "EMPTY CONTENT",
    });
  }
  return problems;
}

/** Reads a style's folder back and returns what it found, printable. */
async function verifyStyle(styleName: string) {
  const dir = `${OUTPUT_ROOT}/${styleName}`;
  const entries = (
    await Array.fromAsync(new Bun.Glob("*.json").scan({ cwd: dir }))
  )
    .filter((entry) => entry !== "registry.json")
    .sort();

  const problems = await Promise.all(
    entries.map(async (entry) => {
      const label = `${styleName}/${entry}`;
      try {
        const data = await Bun.file(`${dir}/${entry}`).json();
        return findProblems(data).map(({ detail, kind }) => ({
          label,
          message: `${kind}: ${label}, ${detail}`,
        }));
      } catch (error) {
        return [{ label, message: `INVALID JSON: ${label}: ${error}` }];
      }
    })
  );

  return { checked: entries.length, problems: problems.flat() };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

// Every item, by its name: those of `bases/`, then `lib/` and `primitives/`.
const sourceItems = await loadItems();
// A file that says where it installs (`target`) is imported from there: its
// source module becomes that path, before the folder rules above apply.
const SOURCE_EXTENSION = /\.tsx?$/;
const INDEX_FILE = /\/index$/;
const ADAPTER_ITEM = /^([a-z-]+)-(react|vue|svelte|web)$/;
const SVELTE_ROOT = /^~\/src\/lib\//;
const explicitTargets = new Map<string, string>();
for (const item of sourceItems.values()) {
  for (const file of item.files ?? []) {
    // A shared file a Svelte item ships under `$lib` keeps the address its own item gives it: a Svelte file reads it there anyway.
    if (
      !file.target ||
      (SVELTE_ROOT.test(file.target) && !file.path.includes("/svelte/"))
    ) {
      continue;
    }
    // A Svelte file lands under `$lib/components` (shadcn-svelte).
    const svelte = file.path.includes("/svelte/");
    const target = file.target.replace(SOURCE_EXTENSION, "");
    const installed = svelte
      ? `$lib/${target.replace(SVELTE_ROOT, "").replace(INDEX_FILE, "")}`
      : `@/${target}`;
    const source = file.path.replace(SOURCE_EXTENSION, "");
    // A folder's index is imported as the folder. A path two items write goes where the first says.
    for (const from of INDEX_FILE.test(source)
      ? [source, source.replace(INDEX_FILE, "")]
      : [source]) {
      if (!explicitTargets.has(from)) {
        explicitTargets.set(from, installed);
      }
    }
  }
}
// Every item name, once, in the order the registry lists them.
const itemNames = new Set(sourceItems.keys());

const startedAt = Date.now();
console.log("Building static registry...");
await buildManifests();
await writeIfChanged(
  `${REGISTRY}/styles/skins/hardware.css`,
  skinSheet(HARDWARE_CSS, "hardware-css.ts")
);
await writeIfChanged(
  `${REGISTRY}/styles/skins/neu.css`,
  skinSheet(NEU_CSS, "neu-css.ts")
);
// The skins outside Tailwind: what Vue, Svelte, custom elements and the CLI read, as they are.
await writeIfChanged(
  `${PROJECT_ROOT}/public/css/skins/hardware.css`,
  plainSkinSheet(HARDWARE_CSS, "hardware-css.ts")
);
await writeIfChanged(
  `${PROJECT_ROOT}/public/css/skins/neu.css`,
  plainSkinSheet(NEU_CSS, "neu-css.ts")
);
console.log(`  Internal registry namespace: ${NAMESPACE}`);

const cnClassesByStyle = new Map(
  await Promise.all(
    STYLES.map(async (style) => [style, await readCnClasses(style)] as const)
  )
);
// A hook one style leaves out (lyra has no `cn-dialog-footer`) is empty there, not left in the file.
const everyHook = new Set(
  [...cnClassesByStyle.values()].flatMap((classes) => [...classes.keys()])
);
for (const classes of cnClassesByStyle.values()) {
  for (const hook of everyHook) {
    if (!classes.has(hook)) {
      classes.set(hook, "");
    }
  }
}
// The default theme's tokens, for a page with no shadcn theme.
const NEUTRAL = THEMES.find((theme) => theme.name === "neutral");
if (NEUTRAL?.cssVars) {
  await writeIfChanged(
    `${PROJECT_ROOT}/public/css/theme.css`,
    await themeSheet("neutral", NEUTRAL.cssVars)
  );
}
// The elements as plain CSS on their parts, one sheet a style: what Vue, Svelte and custom elements read.
const PORTABLE: [
  name: string,
  parts: Parts,
  sizes: Sizes,
  extra?: CssObject,
  merged?: boolean,
][] = [
  ["knob", knobParts, knobSizes],
  ["fader", faderParts, faderSizes],
  ["meter", meterParts, meterSizes],
  ["xypad", xypadParts, xypadSizes],
  ["envelope", envelopeParts, envelopeSizes, ENVELOPE_SHAKE],
  ["pad", padParts, {}],
  ["piano", pianoParts, pianoSizes],
  ["plot", plotParts, {}],
  ["waveform", waveformParts, {}],
  ["sequencer", sequencerParts, {}],
  ["piano-roll", pianoRollParts, {}],
  ["transport", transportParts, {}],
  // Its input and its buttons wear the input group's classes over shadcn's own.
  ["parameter-field", parameterFieldParts, parameterFieldSizes, {}, true],
  ["slider-field", sliderFieldParts, sliderFieldSizes, hintTip],
  ["choice-field", choiceFieldParts, choiceFieldSizes, hintTip],
  ["switch-field", switchFieldParts, switchFieldSizes, hintTip],
  [
    "select-field",
    selectFieldParts,
    selectFieldSizes,
    { ...selectFieldMenu, ...hintTip },
  ],
  ["range-field", rangeFieldParts, rangeFieldSizes, hintTip],
  ["text-field", textFieldParts, textFieldSizes, hintTip],
  [
    "color-field",
    colorFieldParts,
    colorFieldSizes,
    { ...colorFieldPicker, ...hintTip },
  ],
  ["action-field", actionFieldParts, actionFieldSizes, hintTip],
  ["vector-field", vectorFieldParts, vectorFieldSizes, hintTip],
  ["xy-field", xyFieldParts, xyFieldSizes, hintTip],
  ["angle-field", angleFieldParts, angleFieldSizes, hintTip],
  ["monitor-field", monitorFieldParts, monitorFieldSizes, hintTip],
  ["settings-panel", settingsPanelParts, {}],
];
await Promise.all(
  STYLES.flatMap((style) =>
    PORTABLE.map(async ([name, parts, sizes, extra, merged]) =>
      writeIfChanged(
        `${PROJECT_ROOT}/public/css/${style}/${name}.css`,
        await portableSheet(
          name,
          parts,
          sizes,
          cnClassesByStyle.get(style) ?? new Map(),
          extra,
          merged
        )
      )
    )
  )
);
// What the CLI reads to know which elements have a sheet, in which styles, and which skins it serves.
await writeIfChanged(
  `${PROJECT_ROOT}/public/css/index.json`,
  `${JSON.stringify({ elements: PORTABLE.map(([name]) => name), skins: ["hardware", "neu"], styles: STYLES }, null, 2)}\n`
);
const builds: StyleBuild[] = BASES.flatMap(({ name: base }) =>
  STYLES.map((style) => ({
    cnClasses: cnClassesByStyle.get(style) ?? new Map(),
    name: `${base}-${style}`,
  }))
);

console.log(`  Styles: ${builds.length}`);
console.log(`  Items: ${itemNames.size}`);
console.log(`  Total files to generate: ${builds.length * itemNames.size}`);
console.log(`  Default style: ${DEFAULT_STYLE} (served via redirect)`);
console.log();

const styles = await Promise.all(builds.map(buildStyle));
for (const { changed, files, name } of styles) {
  console.log(`  ${name}: ${files} files, ${changed} changed`);
}

// The `default` style is a redirect to DEFAULT_STYLE, not a copy.
await emit(
  "index.json",
  JSON.stringify(
    [
      { label: "Default", name: "default" },
      ...builds.map(({ name }) => ({
        label: name
          .split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" "),
        name,
      })),
    ],
    null,
    2
  )
);

// An item or a style that was removed leaves no file behind.
const stale = (
  await Array.fromAsync(new Bun.Glob("**/*").scan({ cwd: OUTPUT_ROOT }))
).filter((path) => !outputs.has(path));
await Promise.all(
  stale.map((path) => Bun.file(`${OUTPUT_ROOT}/${path}`).delete())
);
if (stale.length > 0) {
  console.log(`  Stale files removed: ${stale.length}`);
}

console.log();
console.log("Verifying generated files...");
const verification = await Promise.all(
  builds.map(({ name }) => verifyStyle(name))
);
const problems = verification.flatMap((style) => style.problems);
for (const { message } of problems) {
  console.error(`  ${message}`);
}
console.log(
  `  Verified: ${verification.reduce((total, { checked }) => total + checked, 0)} files`
);
if (problems.length > 0) {
  const affected = [...new Set(problems.map(({ label }) => label))];
  console.error(
    `  Verification FAILED: ${problems.length} issues in ${affected.length} files`
  );
  console.error(`  Affected: ${affected.join(", ")}`);
  process.exit(1);
}
console.log("  All files passed verification");

const totalFiles = styles.reduce((total, { files }) => total + files, 0);
const totalBytes = styles.reduce((total, { bytes }) => total + bytes, 0);
const errors = styles.reduce((total, style) => total + style.errors, 0);

console.log();
console.log(`Done in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
console.log(`  Total files: ${totalFiles}`);
console.log(`  Total size: ${(totalBytes / 1024 / 1024).toFixed(1)} MB`);
if (errors > 0) {
  console.log(`  Build errors: ${errors}`);
  process.exit(1);
}
