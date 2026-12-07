import { expect, test } from "bun:test";
import { audioUi } from "@/registry/bases/shared/audio-ui/_registry";
import { hooks } from "@/registry/bases/shared/hooks/_registry";
import { lib } from "@/registry/lib/_registry";
import { primitives } from "@/registry/primitives/_registry";

/**
 * What installs the kernel names the version the apps are built and tested
 * with, the one of the Bun catalog, so the items, the commands of the docs and
 * the apps move together. A bare name would install whatever npm's `latest` is
 * that day.
 */

const APP = `${import.meta.dir}/..`;
const ROOT = `${APP}/../..`;
const SDK = /^@ui-sdk\//;
const NAMED = /@ui-sdk\/(?:[a-z]+|\*)@(\d+\.\d+\.\d+-beta\.\d+)/g;

const { workspaces } = await Bun.file(`${ROOT}/package.json`).json();
const version: string = workspaces.catalog["@ui-sdk/core"];

test("every app takes the kernel from the catalog", async () => {
  const manifests = [
    ...new Bun.Glob("apps/*/package.json").scanSync({ cwd: ROOT }),
  ];
  const pinned = await Promise.all(
    manifests.map(async (file) => {
      const { dependencies = {}, devDependencies = {} } = await Bun.file(
        `${ROOT}/${file}`
      ).json();
      return Object.entries<string>({ ...dependencies, ...devDependencies })
        .filter(([name, range]) => SDK.test(name) && range !== "catalog:")
        .map(([name, range]) => `${file}: ${name}@${range}`);
    })
  );
  expect(pinned.flat()).toEqual([]);
});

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
