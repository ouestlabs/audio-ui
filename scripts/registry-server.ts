/** Where `bun run registry:build` writes the registry, in `apps/www`. */
const BUILD = `${import.meta.dir}/../apps/www/public`;
/** `"use client"` at the top of a file, as an item's JSON holds it. */
const CLIENT = String.raw`"\"use client\"\n\n`;

/**
 * Serves this checkout's build of the registry to the shadcn CLI, for a
 * project to install from (`registry:local`, `test:consumers`) or to be
 * compared with (`registry:drift`), at `port`, a free one by default.
 *
 * The files come without the `"use client"` a page of Next.js needs, unless
 * the project has server components (`rsc`, as its `components.json` says):
 * the apps here have none. The CLI takes it out for such a project too, but
 * from every other file it writes only.
 */
export const serveRegistry = ({ port = 0, rsc = false } = {}) =>
  Bun.serve({
    fetch: async (request) => {
      const file = Bun.file(`${BUILD}${new URL(request.url).pathname}`);
      if (!(await file.exists())) {
        return new Response("Not found", { status: 404 });
      }
      return new Response(
        rsc ? file : (await file.text()).replaceAll(CLIENT, '"')
      );
    },
    // The CLI asks again on the connections it kept, once the packages are installed: past Bun's 10 seconds it would find them closed, and fail.
    idleTimeout: 255,
    port,
  });
