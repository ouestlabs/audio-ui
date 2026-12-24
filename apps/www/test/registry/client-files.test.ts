import { expect, test } from "bun:test";

/**
 * A page of Next.js is drawn on the server, and a component that holds state
 * or listens to a gesture says it is the client's, by `"use client"` at its
 * top. The registry's build writes it on every React component; the sources
 * say nothing of it, since it means nothing to the site.
 */

const WWW = `${import.meta.dir}/../..`;
const CLIENT = '"use client"';

const served: { files?: { content: string; target: string }[] }[] =
  await Promise.all(
    (
      await Array.fromAsync(
        new Bun.Glob("*.json").scan({
          absolute: true,
          cwd: `${WWW}/public/r/styles/ui-sdk-nova`,
        })
      )
    ).map((path) => Bun.file(path).json())
  );
const files = served.flatMap((item) =>
  (item.files ?? []).filter(({ content }) => content !== undefined)
);

test("a React component installs as one of the client, and no other file does", () => {
  const marked = files.filter(({ content }) =>
    // As shadcn writes it, which its CLI finds, to take it out of a project with no server components.
    content.startsWith(`${CLIENT}\n\n`)
  );
  const components = files.filter(({ target }) => target.endsWith(".tsx"));
  expect(components.length).toBeGreaterThan(0);
  expect(marked.map(({ target }) => target).toSorted()).toEqual(
    components.map(({ target }) => target).toSorted()
  );
});

test("no source of the registry says it", async () => {
  const cwd = `${WWW}/src/registry`;
  const paths = await Array.fromAsync(new Bun.Glob("**/*.tsx").scan({ cwd }));
  const texts = await Promise.all(
    paths.map((path) => Bun.file(`${cwd}/${path}`).text())
  );
  expect(paths.filter((_, index) => texts[index]?.includes(CLIENT))).toEqual(
    []
  );
});
