import { expect, test } from "bun:test";

/**
 * A registry component installs to `components/audio-ui/<name>.tsx` and is
 * imported as `@/components/audio-ui/<name>`. These checks fail when an import
 * in the registry's own code, the docs or the shipped skill points at a file
 * the registry doesn't install, or when an icon is written in a way the shadcn
 * CLI can't turn into an import.
 */

const ROOT = `${import.meta.dir}/../../..`;
// A Vue or Svelte component is a file named in PascalCase, imported with its extension.
const AUDIO_UI_IMPORT =
  /@\/components\/audio-ui\/([A-Za-z0-9/-]+(?:\.(?:vue|svelte))?)/g;
// `import { A, B as C } from "@/components/audio-ui/<file>"`, possibly over several lines.
const NAMED_IMPORT =
  /import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+"@\/components\/audio-ui\/([a-z0-9/-]+)"/g;
const EXPORTED_DECLARATION =
  /^export\s+(?:async\s+)?(?:function|const|class|type|interface)\s+([A-Za-z0-9_]+)/gm;
const EXPORT_LIST = /^export\s+(?:type\s+)?\{([^}]+)\}/gm;
// An `@audio-ui/<name>` or `@shadcn/<name>` registry dependency.
const AUDIO_UI_DEPENDENCY = /^@audio-ui\/([a-z0-9-]+)$/;
const SHADCN_DEPENDENCY = /^@shadcn\/([a-z0-9-]+)$/;
// Every `from "@/…"` specifier in a built file.
const ALIAS_IMPORT = /from\s+"(@\/[^"]+)"/g;
const SHADCN_IMPORT = /^@\/components\/ui\/([a-z0-9-]+)$/;
// Where an alias import lands in the user's project.
const INSTALL_FOLDERS: Record<string, string> = {
  "@/components/audio-ui/": "components/audio-ui/",
  "@/components/examples/": "components/examples/",
  "@/hooks/": "hooks/",
  "@/lib/": "lib/",
};
// Not ours to install: the `cn` helper shadcn's init writes, and the icon
// import the shadcn CLI rewrites to the project's icon library.
const PROVIDED_BY_SHADCN = new Set([
  "@/components/icon-placeholder",
  "@/lib/utils",
]);
// Every `from "<package>"` specifier in a built file.
const PACKAGE_IMPORT = /from\s+"([^".@/][^"]*|@[^"/]+\/[^"/]+[^"]*)"/g;
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
const LINE_COMMENT = /^\s*\/\/.*$/gm;
// `@scope/name@^1.2.3` or `name@1.2.3`: a dependency with its version pinned.
const PINNED_DEPENDENCY = /(?<=.)@[\^~]?\d/;
// What a shadcn project already has, or that every shadcn component brings.
const PROVIDED_PACKAGES = new Set([
  "class-variance-authority",
  "clsx",
  "next",
  "react",
  "react-dom",
  "tailwind-merge",
]);
// `A as B` in an import or export list.
const ALIAS = /\s+as\s+/;
// The folder components were installed to before `audio-ui`.
const OLD_FOLDER = /components\/audio\/[a-z]/g;
// `lucide={playing ? "PauseIcon" : "PlayIcon"}` and its siblings: an expression
// where the CLI needs a string (`lucide={"Check"}` is fine).
const ICON_EXPRESSION =
  /\b(?:lucide|tabler|hugeicons|phosphor|remixicon)=\{(?!\s*["'`])/;

// A relative import in an installed file: `./parts`, `../core`.
const RELATIVE_IMPORT = /(?:from|import)\s*\(?\s*["'](\.\.?\/[^"']+)["']/g;
// Every import of a project's file, by an alias, SvelteKit's `$lib` or a relative path.
const FILE_IMPORT =
  /(?:from|import)\s*\(?\s*["']((?:@\/|\$lib\/|\.\.?\/)[^"']+)["']/g;
// The start of a relative path: `./parts`, `../core`.
const DOT_START = /^\.\.?\//;
const INDEX_FILE = /\/index$/;
const WEB = /-web$/;
// A piece of a module of the engine, `engine-analysis-level`, and the module.
const PIECE = /^(engine-[a-z]+)-/;
// Every import of a package: `from "react"`, `import "@ui-sdk/web/menu"`, `import("@audio/encode")`.
const PACKAGE_READ =
  /(?:from|import)\s*\(?\s*["']((?:@[a-z][^"'/]*\/)?[a-z][^"']*)["']/g;
// What another package of the item asks its project for: the framework, the kernel, and what stands in for a page's `AudioBuffer`.
const PEER_PACKAGE = /^(?:audio-buffer|react|vue|svelte|@ui-sdk\/.+)$/;
// `@/components/audio-ui/<name>/<name>`, which the shadcn CLI shortens to `@/components/audio-ui/<name>`.
const REPEATED_IMPORT = /["']@\/components\/audio-ui\/([a-z-]+)\/\1["']/g;

interface BuiltItem {
  dependencies?: string[];
  description?: string;
  files?: { content?: string; target?: string }[];
  name?: string;
  registryDependencies?: string[];
}

// An item installs the same files in every style: nova's stand for all.
const served = new Map<string, string>();
for (const style of ["ui-sdk-nova"]) {
  const dir = `${import.meta.dir}/../public/r/styles/${style}`;
  for (const name of new Bun.Glob("*.json").scanSync(dir)) {
    if (!served.has(name)) {
      served.set(name, `${dir}/${name}`);
    }
  }
}
const items: BuiltItem[] = await Promise.all(
  [...served.values()].map((path) => Bun.file(path).json())
);
// The extension of an installed file.
const EXTENSION = /\.[a-z]+$/;
const installed = new Set(
  items.flatMap((item) =>
    (item.files ?? []).map((file) => (file.target ?? "").replace(EXTENSION, ""))
  )
);

const byName = new Map(items.map((item) => [item.name ?? "", item]));

// The item that installs `components/audio-ui/<path>`, by that path: most are
// named after their file, a device's files sit in a folder of their own.
/** The items that install a path under `components/audio-ui/`: a primitive's own files come with each of its adapters. */
const installedBy = new Map<string, string[]>();
for (const item of items) {
  for (const file of item.files ?? []) {
    const path = (file.target ?? "")
      .replace("components/audio-ui/", "")
      .replace(EXTENSION, "");
    installedBy.set(path, [...(installedBy.get(path) ?? []), item.name ?? ""]);
  }
}

/**
 * An item and everything `shadcn add` installs with it: our items by name, and
 * the shadcn items they ask for as `shadcn:<name>`.
 */
function withDependencies(name: string, seen = new Set<string>()) {
  if (seen.has(name)) {
    return seen;
  }
  seen.add(name);
  for (const dependency of byName.get(name)?.registryDependencies ?? []) {
    const [, audioUi] = dependency.match(AUDIO_UI_DEPENDENCY) ?? [];
    const [, shadcn] = dependency.match(SHADCN_DEPENDENCY) ?? [];
    if (audioUi) {
      withDependencies(audioUi, seen);
    }
    if (shadcn) {
      seen.add(`shadcn:${shadcn}`);
    }
  }
  return seen;
}

const imports = (text: string) =>
  [...text.matchAll(AUDIO_UI_IMPORT)].map((match) => match[1] ?? "");
const missing = (names: string[]) =>
  [...new Set(names)].filter(
    // A component file keeps its extension in an import (`Knob.vue`), never in a target.
    (name) =>
      !installed.has(`components/audio-ui/${name.replace(EXTENSION, "")}`)
  );

async function readAll(pattern: string, cwd: string) {
  const paths = await Array.fromAsync(
    new Bun.Glob(pattern).scan({ absolute: true, cwd })
  );
  return (await Promise.all(paths.map((path) => Bun.file(path).text()))).join(
    "\n"
  );
}

test("registry code imports only components the registry installs", () => {
  const code = items
    .flatMap((item) => (item.files ?? []).map((file) => file.content ?? ""))
    .join("\n");
  expect(missing(imports(code))).toEqual([]);
});

test("the docs import only components the registry installs", async () => {
  const docs = await readAll("**/*.mdx", `${import.meta.dir}/../src/content`);
  expect(missing(imports(docs))).toEqual([]);
});

test("the skill imports only components the registry installs", async () => {
  const skill = await readAll("**/*.md", `${ROOT}/skills`);
  expect(missing(imports(skill))).toEqual([]);
});

test("nothing points at the old components/audio folder", async () => {
  const text = [
    await readAll("**/*.mdx", `${import.meta.dir}/../src/content`),
    await readAll("**/*.md", `${ROOT}/skills`),
    ...items.flatMap((item) =>
      (item.files ?? []).map((file) => `${file.target}\n${file.content}`)
    ),
  ].join("\n");
  expect(text.match(OLD_FOLDER) ?? []).toEqual([]);
});

/** Names a built file exports: declarations and `export { … }` lists. */
function exportsOf(content: string): Set<string> {
  const names = [...content.matchAll(EXPORTED_DECLARATION)].map(
    (match) => match[1] ?? ""
  );
  for (const [, list = ""] of content.matchAll(EXPORT_LIST)) {
    for (const part of list.split(",")) {
      const name = part.trim().split(ALIAS).pop()?.replace("type ", "");
      if (name) {
        names.push(name.trim());
      }
    }
  }
  return new Set(names);
}

test("named imports from @/components/audio-ui exist in the installed file", async () => {
  const contentByTarget = new Map(
    items.flatMap((item) =>
      (item.files ?? []).map(
        (file) =>
          [
            (file.target ?? "").replace(EXTENSION, ""),
            file.content ?? "",
          ] as const
      )
    )
  );
  const text = [
    await readAll("**/*.mdx", `${import.meta.dir}/../src/content`),
    await readAll("**/*.md", `${ROOT}/skills`),
  ].join("\n");
  const missingNames: string[] = [];
  for (const [, list = "", file] of text.matchAll(NAMED_IMPORT)) {
    const exported = exportsOf(
      contentByTarget.get(`components/audio-ui/${file}`) ?? ""
    );
    for (const part of list.split(",")) {
      const [name] = part.trim().replace("type ", "").split(ALIAS);
      if (name && !exported.has(name)) {
        missingNames.push(`${file}: ${name}`);
      }
    }
  }
  expect(missingNames).toEqual([]);
});

/**
 * The pages whose item is not their name: the arrangement page installs
 * `arrangement-editor`, and the device chain page puts devices in its chain,
 * which its block brings with the chain and the library.
 */
const PAGE_ITEM: Record<string, string> = {
  arrangement: "block-timeline",
  "device-chain": "block-device-chain",
  rack: "rack-panel",
};

const ADAPTER = /^([a-z-]+)\/(react|svelte|vue|web)$/;
/** An adapter's item, `knob-vue`: what the page's headless section installs for another framework. */
const ADAPTER_ITEM = /^[a-z-]+-(react|svelte|vue|web)$/;

/** The adapter of a primitive for another framework, which the page's headless section shows: its own item installs it, `knob-vue`. */
const adapter = (used: string) => {
  const match = ADAPTER.exec(used);
  return Boolean(
    match && items.some((item) => item.name === `${match[1]}-${match[2]}`)
  );
};

test("a component's docs page only imports what installing it brings", async () => {
  const pages = await Array.fromAsync(
    new Bun.Glob("**/*.mdx").scan({
      absolute: true,
      cwd: `${import.meta.dir}/../src/content/docs/components/base`,
    })
  );
  const unbrought = await Promise.all(
    pages.map(async (page) => {
      const component = page.split("/").pop()?.replace(".mdx", "") ?? "";
      // The page of a block is installed as `block-<name>`.
      const own = PAGE_ITEM[component] ?? component;
      const itemName = items.some((item) => item.name === own)
        ? own
        : `block-${component}`;
      const brought = withDependencies(itemName);
      return [...new Set(imports(await Bun.file(page).text()))]
        .filter(
          (used) =>
            !(
              (installedBy.get(used) ?? [used]).some(
                (owner) => brought.has(owner) || ADAPTER_ITEM.test(owner)
              ) || adapter(used)
            )
        )
        .map((used) => `${component}: ${used}`);
    })
  );
  expect(unbrought.flat()).toEqual([]);
});

test("an item's own imports come with it when it is installed", () => {
  // The items that install a path: `components/audio-ui/knob` -> ["knob"].
  // A primitive's own files come with each of its adapters.
  const owners = new Map<string, string[]>();
  for (const item of items) {
    for (const file of item.files ?? []) {
      const target = (file.target ?? "").replace(EXTENSION, "");
      owners.set(target, [...(owners.get(target) ?? []), item.name ?? ""]);
    }
  }
  const problems: string[] = [];
  for (const item of items) {
    const brought = withDependencies(item.name ?? "");
    for (const file of item.files ?? []) {
      const specifiers = new Set(
        [...(file.content ?? "").matchAll(ALIAS_IMPORT)].map(
          (match) => match[1] ?? ""
        )
      );
      for (const specifier of specifiers) {
        if (PROVIDED_BY_SHADCN.has(specifier)) {
          continue;
        }
        const [, shadcn] = specifier.match(SHADCN_IMPORT) ?? [];
        // A ui component the registry has an item for, such as the toolbar, comes from that item.
        const owned = shadcn && owners.get(`components/ui/${shadcn}`);
        if (owned) {
          if (!owned.some((owner) => brought.has(owner))) {
            problems.push(
              `${item.name}: ${specifier} (add @audio-ui/${owned[0]})`
            );
          }
          continue;
        }
        if (shadcn) {
          if (!brought.has(`shadcn:${shadcn}`)) {
            problems.push(`${item.name}: ${specifier} (add @shadcn/${shadcn})`);
          }
          continue;
        }
        const folder = Object.keys(INSTALL_FOLDERS).find((prefix) =>
          specifier.startsWith(prefix)
        );
        const target = folder
          ? INSTALL_FOLDERS[folder] + specifier.slice(folder.length)
          : "";
        // A folder is imported by its index: `@/lib/engine/time`.
        const needed =
          owners.get(target) ??
          owners.get(`${target}/index`) ??
          owners.get(target.replace(EXTENSION, ""));
        if (!needed) {
          problems.push(`${item.name}: ${specifier} is installed by no item`);
        } else if (!needed.some((owner) => brought.has(owner))) {
          problems.push(
            `${item.name}: ${specifier} (add @audio-ui/${needed[0]})`
          );
        }
      }
    }
  }
  expect(problems).toEqual([]);
});

test("icons are string literals, so the shadcn CLI can turn them into imports", () => {
  // The CLI rewrites `<IconPlaceholder lucide="Check" />` into an import of
  // `Check`. Given an expression it writes `import { {playing ? … } }`.
  const expressions = items.flatMap((item) =>
    (item.files ?? [])
      .filter((file) => ICON_EXPRESSION.test(file.content ?? ""))
      .map((file) => `${item.name}: ${file.target}`)
  );
  expect(expressions).toEqual([]);
});

/** `name@version` declares `name`. */
const VERSION_SUFFIX = /(.)@.*$/;

/** `@scope/pkg/sub` or `pkg/sub` to the name npm installs. */
function packageOf(specifier: string) {
  const [first = "", second = ""] = specifier.split("/");
  return specifier.startsWith("@") ? `${first}/${second}` : first;
}

test("every package a registry file imports is declared by it or by what it installs", () => {
  const undeclared: string[] = [];
  for (const item of items) {
    const declared = new Set<string>();
    for (const name of withDependencies(item.name ?? "")) {
      for (const dependency of byName.get(name)?.dependencies ?? []) {
        declared.add(packageOf(dependency.replace(VERSION_SUFFIX, "$1")));
      }
    }
    for (const file of item.files ?? []) {
      // An import in a comment (a usage example) is not an import.
      const code = (file.content ?? "")
        .replace(BLOCK_COMMENT, "")
        .replace(LINE_COMMENT, "");
      for (const [, specifier = ""] of code.matchAll(PACKAGE_IMPORT)) {
        const name = packageOf(specifier);
        if (
          !(
            specifier.startsWith("node:") ||
            // SvelteKit's alias of the project's library folder.
            specifier.startsWith("$lib/") ||
            PROVIDED_PACKAGES.has(name) ||
            declared.has(name)
          )
        ) {
          undeclared.push(`${item.name}: ${name}`);
        }
      }
    }
  }
  expect([...new Set(undeclared)]).toEqual([]);
});

test("every item says what it is", () => {
  // The catalog's search, the shadcn CLI's and the MCP server's all read it.
  // `registry.json`, the style's index, is read with the items and has no files.
  expect(
    items
      .filter((item) => item.files && !item.description?.trim())
      .map((item) => item.name)
  ).toEqual([]);
});

test("no item pins the version of a package it asks for", () => {
  // The user's own range decides: the CLI installs what is missing and leaves
  // a version an app already has, and the docs say how to update it. The UI
  // SDK is the exception while it is a beta: npm's `latest` is an older beta
  // than the one the primitives are written for, so a bare name installs the
  // wrong kernel.
  expect(
    items.flatMap((item) =>
      (item.dependencies ?? [])
        .filter(
          (dependency) =>
            PINNED_DEPENDENCY.test(dependency) &&
            !dependency.startsWith("@ui-sdk/")
        )
        .map((dependency) => `${item.name}: ${dependency}`)
    )
  ).toEqual([]);
});

/** A path with its `.` and `..` segments resolved. */
function normalize(path: string) {
  const segments: string[] = [];
  for (const segment of path.split("/")) {
    if (segment === "..") {
      segments.pop();
    } else if (segment !== "." && segment !== "") {
      segments.push(segment);
    }
  }
  return segments.join("/");
}

/** The folder of the project's aliases a path lands in: `components/audio-ui`, `components/examples`, `hooks`, `lib`. */
function aliasFolder(path: string) {
  const segments = path.split("/");
  const components = segments.indexOf("components");
  return components === -1
    ? (segments[0] ?? "")
    : segments.slice(0, components + 2).join("/");
}

test("no installed file imports by a relative path that leaves its alias folder", () => {
  const leaving = items.flatMap((item) =>
    (item.files ?? []).flatMap((file) => {
      const target = normalize(file.target ?? "");
      const folder = target.slice(0, target.lastIndexOf("/"));
      return [...(file.content ?? "").matchAll(RELATIVE_IMPORT)]
        .map((match) => match[1] ?? "")
        .filter(
          (path) =>
            aliasFolder(normalize(`${folder}/${path}`)) !== aliasFolder(target)
        )
        .map((path) => `${item.name}: ${target} imports ${path}`);
    })
  );
  expect(leaving).toEqual([]);
});

test("a file an item installs brings the files it imports beside it", () => {
  // Where each item writes: `components/audio-ui/envelope/geometry` for its files, without their extension.
  const pathsOf = new Map(
    items.map((item) => [
      item.name ?? "",
      (item.files ?? []).map((file) =>
        normalize(file.target ?? "").replace(EXTENSION, "")
      ),
    ])
  );
  const lost = items.flatMap((item) => {
    const brought = new Set(
      [...withDependencies(item.name ?? "")].flatMap(
        (name) => pathsOf.get(name) ?? []
      )
    );
    return (item.files ?? []).flatMap((file) => {
      const target = normalize(file.target ?? "");
      const folder = target.slice(0, target.lastIndexOf("/"));
      return [...(file.content ?? "").matchAll(RELATIVE_IMPORT)]
        .map((match) => normalize(`${folder}/${match[1]}`))
        .filter(
          (path) =>
            !(
              brought.has(path) ||
              brought.has(`${path}/index`) ||
              brought.has(path.replace(EXTENSION, ""))
            )
        )
        .map((path) => `${item.name}: ${target} imports ${path}`);
    });
  });
  expect(lost).toEqual([]);
});

test("an item asks for no item of ours that none of its files uses", () => {
  const idle = items.flatMap((item) => {
    const files = item.files ?? [];
    const imported = new Set(
      files.flatMap((file) => {
        const target = normalize(file.target ?? "");
        const folder = target.slice(0, target.lastIndexOf("/"));
        return [...(file.content ?? "").matchAll(FILE_IMPORT)].map((match) =>
          normalize(
            (match[1] ?? "")
              .replace(DOT_START, `${folder}/$&`)
              .replace("@/", "")
              .replace("$lib/", "~/src/lib/")
          ).replace(EXTENSION, "")
        );
      })
    );
    const uses = (name: string) =>
      (byName.get(name)?.files ?? []).some((file) => {
        const target = normalize(file.target ?? "").replace(EXTENSION, "");
        return (
          imported.has(target) || imported.has(target.replace(INDEX_FILE, ""))
        );
      }) ||
      // A web element makes another by its tag, `audio-ui-piano`, which `piano-web` defines.
      files.some((file) =>
        file.content?.includes(`"audio-ui-${name.replace(WEB, "")}`)
      );
    // An item with no file of its own, a whole device, is the items it names; a module in pieces names each of them.
    return files.length === 0
      ? []
      : (item.registryDependencies ?? []).flatMap((each) => {
          const name = each.match(AUDIO_UI_DEPENDENCY)?.[1] ?? "";
          return !name || name.match(PIECE)?.[1] === item.name || uses(name)
            ? []
            : [`${item.name}: ${name}`];
        });
  });
  expect(idle).toEqual([]);
});

test("an item asks for no npm package that none of its files imports", () => {
  const idle = items.flatMap((item) => {
    const imported = new Set(
      (item.files ?? []).flatMap((file) =>
        [...(file.content ?? "").matchAll(PACKAGE_READ)].map((match) =>
          packageOf(match[1] ?? "")
        )
      )
    );
    return (item.files ?? []).length === 0
      ? []
      : (item.dependencies ?? [])
          .map((each) => packageOf(each.replace(VERSION_SUFFIX, "$1")))
          .filter((name) => !(imported.has(name) || PEER_PACKAGE.test(name)))
          .map((name) => `${item.name}: ${name}`);
  });
  expect(idle).toEqual([]);
});

test("no installed file imports a path the shadcn CLI shortens to another file", () => {
  const shortened = items.flatMap((item) =>
    (item.files ?? []).flatMap((file) =>
      [...(file.content ?? "").matchAll(REPEATED_IMPORT)].map(
        (match) => `${item.name}: ${match[0]}`
      )
    )
  );
  expect(shortened).toEqual([]);
});
