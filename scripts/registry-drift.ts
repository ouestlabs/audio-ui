/**
 * Names the files an app installed from the registry that differ from this
 * checkout's build of it (`apps/www/public/r`), and fails when there is one.
 *
 * An app has installed an item when every file the item writes is there, or
 * when an item it has installed asks for it: a file that one lacks, which the
 * item gained since, has drifted. The shadcn CLI of the repository writes the
 * others, in a dry run of the install from the build served here, and a file
 * it would overwrite has drifted when it still differs once both are formatted
 * as the repository formats them (the CLI does not sort imports). Only the
 * registry's own files are named, not shadcn's ui components (`ui:sync`).
 *
 *   bun run registry:drift           # every app that installs from the registry
 *   bun run registry:drift studio    # one
 *
 * An app brings a file back in step with `bun run registry:local <item>`.
 */

const ROOT = `${import.meta.dir}/..`;
const BUILD = `${ROOT}/apps/www/public`;
const DEPLOYED = "https://www.audio-ui.dev/r/{style}/{name}.json";
// A file the dry run would overwrite: `│ ~ src/components/audio-ui/knob.tsx  overwrite`.
const OVERWRITTEN = /^│ ~ (\S+)/gm;
// The lines of the file it shows (`--view <path>`): `│ │ ` before each.
const SHOWN = /^│ ┌─+\n((?:│ │[^\n]*\n)*)│ └/m;
const LINE_PREFIX = /^│ │ ?/gm;
// The CLI shows one file at a time: at most this many at once.
const AT_ONCE = 4;

interface Item {
  files?: { target?: string }[];
  name: string;
  registryDependencies?: string[];
}

const server = Bun.serve({
  fetch: async (request) => {
    const file = Bun.file(`${BUILD}${new URL(request.url).pathname}`);
    return (await file.exists())
      ? new Response(file)
      : new Response("Not found", { status: 404 });
  },
  port: 0,
});

/** Where the CLI writes a target in the app: under `src`, or from its root for `~/`. */
const pathOf = (target: string) =>
  target.startsWith("~/") ? target.slice(2) : `src/${target}`;

/** The registry's items an app has installed: those it has every file of, and those they ask for, each with the paths of its files and of the ones the app lacks. */
async function installed(app: string, style: string) {
  const dir = `${BUILD}/r/styles/${style}`;
  const names = await Array.fromAsync(new Bun.Glob("*.json").scan(dir));
  const items = new Map(
    await Promise.all(
      names.map(async (name) => {
        const item: Item = await Bun.file(`${dir}/${name}`).json();
        const paths = (item.files ?? []).flatMap((file) =>
          file.target ? [pathOf(file.target)] : []
        );
        const present = await Promise.all(
          paths.map((path) => Bun.file(`${app}/${path}`).exists())
        );
        const missing = paths.filter((_, index) => !present[index]);
        return [`@audio-ui/${item.name}`, { ...item, missing, paths }] as const;
      })
    )
  );
  const found = new Set(
    [...items.values()].filter(
      ({ missing, paths }) => paths.length > 0 && missing.length === 0
    )
  );
  // A set visits what is added to it as it is read: what an item asks for, then what that one does.
  for (const { registryDependencies = [] } of found) {
    for (const name of registryDependencies) {
      const item = items.get(name);
      if (item) {
        found.add(item);
      }
    }
  }
  return [...found];
}

/** A file's text as the repository formats it, imports sorted. */
async function formatted(app: string, path: string, text: string) {
  const result =
    await Bun.$`bunx biome check --write --stdin-file-path=${path} < ${new Response(text)}`
      .cwd(app)
      .quiet()
      .nothrow();
  return result.stdout.toString() || text;
}

/** Runs `task` on each value, `AT_ONCE` at a time, in order. */
async function inTurns<T, R>(
  values: T[],
  task: (value: T) => Promise<R>
): Promise<R[]> {
  const now = await Promise.all(values.slice(0, AT_ONCE).map(task));
  return values.length <= AT_ONCE
    ? now
    : [...now, ...(await inTurns(values.slice(AT_ONCE), task))];
}

/** The files of an app's installed items that differ from the build, and the items that write them. */
async function drift(
  app: string
): Promise<{ files: string[]; items: string[] }> {
  const config = `${app}/components.json`;
  const original = await Bun.file(config).text();
  const items = await installed(app, JSON.parse(original).style);
  const ownerOf = (path: string) =>
    items.find((item) => item.paths.includes(path))?.name ?? "";
  if (items.length === 0) {
    return { files: [], items: [] };
  }
  const own = new Set(items.flatMap((item) => item.paths));
  await Bun.write(
    config,
    original.replace(
      DEPLOYED,
      `http://localhost:${server.port}/r/styles/{style}/{name}.json`
    )
  );
  try {
    const { version } = await Bun.file(
      `${app}/node_modules/shadcn/package.json`
    ).json();
    const add = (names: string[], view: string[] = []) =>
      Bun.$`bunx shadcn@${version} add ${names} --dry-run ${view}`
        .cwd(app)
        .quiet()
        .text();
    const output = await add(items.map((item) => `@audio-ui/${item.name}`));
    const changed = [...output.matchAll(OVERWRITTEN)]
      .map(([, path]) => path as string)
      .filter((path) => own.has(path));
    // What the CLI would write, shown by the item that writes it.
    const differ = await inTurns(changed, async (path) => {
      const shown = (
        await add([`@audio-ui/${ownerOf(path)}`], ["--view", path])
      )
        .match(SHOWN)?.[1]
        ?.replace(LINE_PREFIX, "");
      if (shown === undefined) {
        return path;
      }
      const [mine, theirs] = await Promise.all([
        formatted(app, path, await Bun.file(`${app}/${path}`).text()),
        formatted(app, path, shown),
      ]);
      return mine === theirs ? null : path;
    });
    const files = [
      ...new Set([
        ...items.flatMap(({ missing }) => missing),
        ...differ.filter((path) => path !== null),
      ]),
    ];
    return { files, items: [...new Set(files.map(ownerOf))].sort() };
  } finally {
    await Bun.write(config, original);
  }
}

const asked = process.argv.slice(2);
const configs = await Array.fromAsync(
  new Bun.Glob("apps/*/components.json").scan(ROOT)
);
const registered = await Promise.all(
  configs.map(async (config) => {
    const app = config.slice("apps/".length, -"/components.json".length);
    const text = await Bun.file(`${ROOT}/${config}`).text();
    return text.includes(DEPLOYED) &&
      (asked.length === 0 || asked.includes(app))
      ? app
      : "";
  })
);
const apps = registered.filter(Boolean).sort();

/** Reports each app, one at a time, and how many files differ in all. */
async function report([app, ...rest]: string[]): Promise<number> {
  if (app === undefined) {
    return 0;
  }
  const { files, items } = await drift(`${ROOT}/apps/${app}`);
  console.log(
    files.length === 0
      ? `apps/${app}: in step with the registry`
      : [
          `apps/${app}: ${files.length} files differ from the registry`,
          ...files.map((file) => `  ${file}`),
          `  To install them again: (cd apps/${app} && bun run registry:local ${items.join(" ")})`,
        ].join("\n")
  );
  return files.length + (await report(rest));
}

try {
  if ((await report(apps)) > 0) {
    process.exitCode = 1;
  }
} finally {
  server.stop(true);
}
