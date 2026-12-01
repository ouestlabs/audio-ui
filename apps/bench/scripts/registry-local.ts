/**
 * Installs registry items from this checkout's build of the registry instead
 * of the deployed one: what the bench needs to put a change to the registry on
 * its bench before it is merged. It serves `apps/www/public` (run
 * `bun run registry:build` in apps/www first), points `components.json` at it
 * for the time of one `shadcn add`, then puts it back as it was.
 *
 *   bun run registry:local knob fader
 *
 * The registry pins the ui-sdk version its items are built with, and the
 * install writes it over the bench's, which is ahead of it: the bench's
 * versions are put back afterwards.
 *
 * The registry's ui components install at \`components/ui\`, where the
 * bench's own are (they come from ui-lab). What it writes there moves to
 * \`components/audio-ui/ui\`, the files that import it follow, and the bench's
 * come back.
 *
 * Once the fix is deployed, `bunx shadcn@latest add @audio-ui/<name>` from
 * production must write the same files.
 */
const PORT = 4100;
const ROOT = `${import.meta.dir}/../../www/public`;
const CONFIG = `${import.meta.dir}/../components.json`;
const MANIFEST = `${import.meta.dir}/../package.json`;
const SOURCE = `${import.meta.dir}/../src`;
/** The bench's own ui components. The registry's go beside them, in their own folder. */
const UI = `${SOURCE}/components/ui`;
const REGISTRY_UI = `${SOURCE}/components/audio-ui/ui`;
const UI_IMPORT = "@/components/ui/";
const REGISTRY_UI_IMPORT = "@/components/audio-ui/ui/";
const DEPLOYED = "https://www.audio-ui.dev/r/{style}/{name}.json";

const names = process.argv.slice(2);
if (names.length === 0) {
  console.error("Name the items to install: bun run registry:local <name>…");
  process.exit(1);
}

const server = Bun.serve({
  fetch: async (request) => {
    const file = Bun.file(`${ROOT}${new URL(request.url).pathname}`);
    return (await file.exists())
      ? new Response(file)
      : new Response("Not found", { status: 404 });
  },
  port: PORT,
});
/** The ui-sdk packages of the app and their versions. */
async function sdkVersions(): Promise<Record<string, string>> {
  const { dependencies } = await Bun.file(MANIFEST).json();
  return Object.fromEntries(
    Object.entries(dependencies as Record<string, string>).filter(([name]) =>
      name.startsWith("@ui-sdk/")
    )
  );
}

/** The text of each of the bench's ui components, by file name. */
async function ownUi(): Promise<Map<string, string>> {
  const files = await Array.fromAsync(new Bun.Glob("*.tsx").scan(UI));
  return new Map(
    await Promise.all(
      files.map(
        async (name) =>
          [name, await Bun.file(`${UI}/${name}`).text()] as [string, string]
      )
    )
  );
}

/** Moves one file the registry wrote over a ui component of the bench's, which gets its own text back. */
async function moveUi(name: string, kept: Map<string, string>) {
  const path = `${UI}/${name}`;
  const text = await Bun.file(path).text();
  const before = kept.get(name);
  if (text === before) {
    return;
  }
  await Bun.write(`${REGISTRY_UI}/${name}`, text);
  if (before === undefined) {
    await Bun.file(path).delete();
  } else {
    await Bun.write(path, before);
  }
}

/** Points the ui imports of an installed file at the registry's folder. */
async function followUi(path: string) {
  const text = await Bun.file(path).text();
  const moved = text.replaceAll(UI_IMPORT, REGISTRY_UI_IMPORT);
  if (moved !== text) {
    await Bun.write(path, moved);
  }
}

/** The files under a folder of the source, or none when it doesn't exist. */
async function filesUnder(root: string): Promise<string[]> {
  try {
    const found = await Array.fromAsync(
      new Bun.Glob("**/*.{ts,tsx}").scan(`${SOURCE}/${root}`)
    );
    return found.map((file) => `${SOURCE}/${root}/${file}`);
  } catch {
    return [];
  }
}

/** Moves what the registry wrote over the bench's ui components, gives them back theirs, and points the installed files at the new place. */
async function moveRegistryUi(kept: Map<string, string>) {
  const written = await Array.fromAsync(new Bun.Glob("*.tsx").scan(UI));
  await Promise.all(written.map((name) => moveUi(name, kept)));
  const roots = await Promise.all(
    ["components/audio-ui", "hooks", "lib"].map(filesUnder)
  );
  await Promise.all(roots.flat().map(followUi));
}

const pinned = await sdkVersions();
const own = await ownUi();
const original = await Bun.file(CONFIG).text();
if (!original.includes(DEPLOYED)) {
  console.error(`components.json does not name ${DEPLOYED}`);
  process.exit(1);
}
await Bun.write(
  CONFIG,
  original.replace(
    DEPLOYED,
    `http://localhost:${PORT}/r/styles/{style}/{name}.json`
  )
);
try {
  const items = names.map((name) =>
    name.startsWith("@") ? name : `@audio-ui/${name}`
  );
  await Bun.$`bunx shadcn@latest add ${items} --yes --overwrite`.cwd(
    `${import.meta.dir}/..`
  );
} finally {
  await Bun.write(CONFIG, original);
  server.stop(true);
}

await moveRegistryUi(own);
const manifest = await Bun.file(MANIFEST).json();
Object.assign(manifest.dependencies, pinned);
await Bun.write(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
await Bun.$`bun install`.cwd(`${import.meta.dir}/..`).quiet();
