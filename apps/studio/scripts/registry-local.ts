/**
 * Installs registry items from this checkout's build of the registry instead
 * of the deployed one: what the studio needs to put a change to the registry on
 * its bench before it is merged. It serves `apps/www/public` (run
 * `bun run registry:build` in apps/www first), points `components.json` at it
 * for the time of one `shadcn add`, then puts it back as it was.
 *
 *   bun run registry:local knob fader
 *
 * The registry pins the ui-sdk version its items are built with, and the
 * install writes it over the studio's, which is ahead of it: the studio's
 * versions are put back afterwards.
 *
 * The registry's ui components install at \`components/ui\`, where the
 * studio's own are (they come from ui-lab). Its own keep their place: the ones
 * the studio already has are put back, and the others stay.
 *
 * Once the fix is deployed, `bunx shadcn@latest add @audio-ui/<name>` from
 * production must write the same files.
 */
const PORT = 4100;
const ROOT = `${import.meta.dir}/../../www/public`;
const CONFIG = `${import.meta.dir}/../components.json`;
const MANIFEST = `${import.meta.dir}/../package.json`;
const UI = `${import.meta.dir}/../src/components/ui`;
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

/** The text of each of the studio's ui components, by file name. */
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

/** Gives the studio's own ui components back their text. */
async function keepOwnUi(kept: Map<string, string>) {
  await Promise.all(
    [...kept].map(async ([name, text]) => {
      const path = `${UI}/${name}`;
      if ((await Bun.file(path).text()) !== text) {
        await Bun.write(path, text);
      }
    })
  );
}

/** The text of every source file of the app. */
async function sourceTexts(): Promise<string[]> {
  const files = await Array.fromAsync(
    new Bun.Glob("**/*.{ts,tsx}").scan(`${import.meta.dir}/../src`)
  );
  return await Promise.all(
    files.map((file) => Bun.file(`${import.meta.dir}/../src/${file}`).text())
  );
}

/** Removes the ui components an install brought that nothing imports, until none is left. */
async function dropUnusedUi(kept: Map<string, string>): Promise<void> {
  const files = await Array.fromAsync(new Bun.Glob("*.tsx").scan(UI));
  const brought = files.filter((name) => !kept.has(name));
  const texts = await sourceTexts();
  const unused = brought.filter(
    (name) =>
      !texts.some((text) =>
        text.includes(`"@/components/ui/${name.replace(".tsx", "")}"`)
      )
  );
  if (unused.length === 0) {
    return;
  }
  await Promise.all(unused.map((name) => Bun.file(`${UI}/${name}`).delete()));
  await dropUnusedUi(kept);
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

await keepOwnUi(own);
await dropUnusedUi(own);
const manifest = await Bun.file(MANIFEST).json();
Object.assign(manifest.dependencies, pinned);
await Bun.write(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
await Bun.$`bun install`.cwd(`${import.meta.dir}/..`).quiet();
