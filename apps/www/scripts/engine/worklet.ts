/**
 * Bundles the code that runs off the main thread into one minified module
 * each, written as a string: the clip player's processor
 * (`src/playback/worklet.ts` to `worklet-source.ts`), what a context
 * loads with `audioWorklet.addModule`, and the loader of streamed recordings
 * (`loader-worker.ts` to `loader-worker-source.ts`), what a page starts a
 * Worker from, whatever bundler the project that installs the package uses;
 * the scrub's processor (`scrub/worklet.ts` to `worklet-source.ts`); and the
 * jobs audio.js shares out to threads (`jobs-worker.ts`, here, to
 * `sound/jobs-worker-source.ts`).
 *
 * Each file also keeps a hash of the sources its bundle was made from. A test
 * hashes them again and fails when they changed without `bun run
 * engine:worklet`: the bundle itself can differ from one Bun to the next, the
 * sources cannot.
 */

const ENGINE = `${import.meta.dir}/../../src/registry/lib/engine`;
const PLAYBACK = `${ENGINE}/playback`;

/** A bundle: its entry, the file it is written to, the constant that holds it and what that constant says; the packages whose code must be the page's own, hashed with its sources. */
interface Bundle {
  readonly constant: string;
  readonly doc: string;
  readonly entry: string;
  readonly output: string;
  readonly packages?: readonly string[];
}

export const BUNDLES: readonly Bundle[] = [
  {
    constant: "CLIP_PLAYER_WORKLET",
    doc: `The clip player's processor, as the source of a module: load it into a
 * context with \`audioWorklet.addModule\` (from a Blob URL), then make a player
 * with \`new AudioWorkletNode(context, CLIP_PLAYER_PROCESSOR)\`.`,
    entry: `${PLAYBACK}/worklet.ts`,
    output: `${PLAYBACK}/worklet-source.ts`,
  },
  {
    constant: "RECORDING_LOADER_WORKER",
    doc: `The loader of streamed recordings, as the source of a module: start it
 * with \`new Worker(url, { type: "module" })\` (from a Blob URL), then post it
 * \`RecordingLoaderMessage\`s.`,
    entry: `${PLAYBACK}/loader-worker.ts`,
    output: `${PLAYBACK}/loader-worker-source.ts`,
  },
  {
    constant: "SCRUB_WORKLET",
    doc: `The scrub's processor, with \`@audio/scrub\` in it, as the source of a
 * module: \`createScrub\` loads it into its context with \`loadWorklet\`.`,
    entry: `${ENGINE}/scrub/worklet.ts`,
    output: `${ENGINE}/scrub/worklet-source.ts`,
  },
  {
    constant: "JOBS_WORKER",
    doc: `The jobs audio.js shares out to threads, with the rebuild of
 * \`@audio/denoise-declip\` in it, as the source of a module: \`createThreads\`
 * starts its workers from it, for \`audio.worker\`.`,
    entry: `${import.meta.dir}/jobs-worker.ts`,
    output: `${ENGINE}/sound/jobs-worker-source.ts`,
    packages: ["@audio/denoise-declip", "audio/parallel"],
  },
];

const IMPORT = /from "(\.{1,2}\/[^"]+)"/g;

/** The files the entry imports, itself included, following its relative imports. */
async function inputsOf(entry: string): Promise<string[]> {
  const seen = new Set<string>();
  const visit = async (path: string) => {
    if (seen.has(path)) {
      return;
    }
    seen.add(path);
    const source = await Bun.file(path).text();
    const folder = path.slice(0, path.lastIndexOf("/"));
    await Promise.all(
      [...source.matchAll(IMPORT)].map(async ([, specifier = ""]) => {
        const target = new URL(specifier, `file://${folder}/`).pathname;
        // An import names a file without its extension, or a folder by its index.
        const file = (await Bun.file(`${target}.ts`).exists())
          ? `${target}.ts`
          : `${target}/index.ts`;
        await visit(file);
      })
    );
  };
  await visit(new URL(`file://${entry}`).pathname);
  return [...seen].sort();
}

/** A hash of a bundle's sources: their paths from the engine's folder and their text, then the text of its `packages`. */
export async function inputsHash({
  entry,
  packages = [],
}: Pick<Bundle, "entry" | "packages">): Promise<string> {
  const root = `${new URL(`file://${ENGINE}/`).pathname}`;
  const hasher = new Bun.CryptoHasher("sha256");
  const paths = await inputsOf(entry);
  const texts = await Promise.all(paths.map((path) => Bun.file(path).text()));
  for (const [index, path] of paths.entries()) {
    hasher.update(path.slice(root.length));
    hasher.update(texts[index] as string);
  }
  const installed = await Promise.all(
    packages.map((name) =>
      Bun.file(Bun.resolveSync(name, import.meta.dir)).text()
    )
  );
  for (const text of installed) {
    hasher.update(text);
  }
  return hasher.digest("hex");
}

/** An entry, bundled and minified, with none of what a package keeps for Node: it runs in a page. */
async function bundle(entry: string): Promise<string> {
  const result = await Bun.build({
    define: { process: "undefined" },
    entrypoints: [entry],
    format: "esm",
    minify: true,
    target: "browser",
  });
  const [output] = result.outputs;
  if (!(result.success && output)) {
    throw new Error(result.logs.map(String).join("\n"));
  }
  return (await output.text()).trim();
}

if (import.meta.main) {
  await Promise.all(
    BUNDLES.map(async ({ constant, doc, entry, output, packages }) => {
      const [code, hash] = await Promise.all([
        bundle(entry),
        inputsHash({ entry, packages }),
      ]);
      const name = entry.slice(entry.lastIndexOf("/") + 1);
      await Bun.write(
        output,
        `// Generated by \`bun run engine:worklet\` from ${name}: do not edit.

/** A hash of the sources this bundle was made from, checked by a test. */
export const ${constant}_INPUTS = "${hash}";

/**
 * ${doc}
 */
export const ${constant} = ${JSON.stringify(code)};
`
      );
      // Formatted as the linter would, so that `lint:fix` leaves it as written.
      await Bun.$`bunx biome format --write ${output}`.quiet();
    })
  );
}
