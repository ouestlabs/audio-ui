import { expect, test } from "bun:test";
import { audioUi } from "@/registry/bases/shared/audio-ui/_registry";
import { hooks } from "@/registry/bases/shared/hooks/_registry";
import { lib } from "@/registry/lib/_registry";
import { primitives } from "@/registry/primitives/_registry";

/**
 * What installs the kernel names the version the site is built and tested with,
 * so the items, the commands of the docs and the site move together. A bare
 * name would install whatever npm's `latest` is that day.
 */

const APP = `${import.meta.dir}/..`;
const SDK = /^@ui-sdk\//;
const NAMED = /@ui-sdk\/(?:[a-z]+|\*)@(\d+\.\d+\.\d+-beta\.\d+)/g;

const { devDependencies } = await Bun.file(`${APP}/package.json`).json();
const version: string = devDependencies["@ui-sdk/core"];

test("every item that installs the kernel pins the site's version", () => {
  const unpinned = [...audioUi, ...hooks, ...lib, ...primitives].flatMap(
    (item) =>
      (item.dependencies ?? [])
        .filter((dependency) => SDK.test(dependency))
        .filter((dependency) => !dependency.endsWith(`@${version}`))
        .map((dependency) => `${item.name}: ${dependency}`)
  );
  expect(unpinned).toEqual([]);
});

test("every command and page that names a version names the site's", async () => {
  const files = [
    "src/lib/docs/content/install-docs.ts",
    ...new Bun.Glob("src/content/docs/**/*.mdx").scanSync({ cwd: APP }),
  ];
  const texts = await Promise.all(
    files.map(async (file) => ({
      file,
      text: await Bun.file(`${APP}/${file}`).text(),
    }))
  );
  const stale = texts.flatMap(({ file, text }) =>
    [...text.matchAll(NAMED)]
      .filter(([, at]) => at !== version)
      .map(([named]) => `${file}: ${named}`)
  );
  expect(stale).toEqual([]);
});
