import { expect, test } from "bun:test";
import {
  expandEntries,
  itemUrl,
  moduleInstall,
} from "@/lib/docs/content/entries";
import packageModules from "@/lib/docs/content/package-modules.generated.json";
import { docsPages } from "../scripts/site-paths.mts";

const DOCS = `${import.meta.dir}/../src/content/docs`;
const BUILT = `${import.meta.dir}/../public/r/styles/ui-sdk-nova`;

/** Each docs folder, the guides that live there beside its modules, and what its modules are imported from. */
const SECTIONS = [
  { folder: "engine", from: "@/lib/engine", guides: [] },
  { folder: "webgl", from: "@/lib/webgl", guides: [] },
  { folder: "models", from: "@/lib/models", guides: [] },
] as const;

/** The section a module is in, by what it is imported from. */
const sectionOf = (from: string) =>
  SECTIONS.find((one) => from === one.from || from.startsWith(`${one.from}/`));

/** A module's page in its folder: a package's root is the folder's overview. */
const pageOf = (from: string, root: string) =>
  from === root ? "index" : from.slice(root.length + 1);

test("every module of the packages has its own page, headed by its entry", async () => {
  const wrong = await Promise.all(
    packageModules.map(async (each) => {
      const section = sectionOf(each.from);
      if (!section) {
        return `${each.from}: no docs section`;
      }
      const file = Bun.file(
        `${DOCS}/${section.folder}/${pageOf(each.from, section.from)}.mdx`
      );
      if (!(await file.exists())) {
        return `${each.from}: no page`;
      }
      return (await file.text()).includes(`<Module from="${each.from}" />`)
        ? null
        : `${each.from}: no <Module from="${each.from}" />`;
    })
  );
  expect(wrong.filter(Boolean)).toEqual([]);
});

test("each package's overview links every module of it", async () => {
  const missing = await Promise.all(
    SECTIONS.map(async (section) => {
      const overview = await Bun.file(
        `${DOCS}/${section.folder}/index.mdx`
      ).text();
      return packageModules
        .filter(
          (each) =>
            sectionOf(each.from) === section && each.from !== section.from
        )
        .map((each) => pageOf(each.from, section.from))
        .filter(
          (page) => !overview.includes(`](/docs/${section.folder}/${page})`)
        )
        .map((page) => `${section.folder}/${page}`);
    })
  );
  expect(missing.flat()).toEqual([]);
});

test("each package's sidebar lists every module once, beside its guides and overview", async () => {
  const listed = await Promise.all(
    SECTIONS.map(async (section) => {
      const meta = await Bun.file(`${DOCS}/${section.folder}/meta.json`).json();
      const pages = (meta.pages as string[]).filter(
        (page) => !page.startsWith("---")
      );
      const files = [
        ...new Bun.Glob("*.mdx").scanSync(`${DOCS}/${section.folder}`),
      ].map((file) => file.replace(".mdx", ""));
      const expected = [
        "index",
        ...packageModules
          .filter((each) => sectionOf(each.from) === section)
          .map((each) => pageOf(each.from, section.from))
          .filter((page) => page !== "index"),
        ...section.guides,
      ];
      return { expected, files, pages };
    })
  );
  for (const { expected, files, pages } of listed) {
    expect(pages.toSorted()).toEqual(expected.toSorted());
    expect(files.toSorted()).toEqual(expected.toSorted());
  }
});

test("what a module's page says it needs links to a page", () => {
  const pages = new Set(docsPages().map(({ path }) => path));
  const lost = packageModules.flatMap(({ from }) =>
    moduleInstall(from)
      .needs.map((name) => ({ name, url: itemUrl(name) }))
      .filter(({ url }) => !(url && pages.has(url)))
      .map(({ name, url }) => `${from}: ${name} at ${url}`)
  );
  expect(lost).toEqual([]);
});

test("a module's page reads each file from the item that installs it", async () => {
  const lost = await Promise.all(
    packageModules.map(async ({ from }) => {
      const { files, items, name } = moduleInstall(from);
      const read = await Promise.all(
        files.map(async (path, index) => {
          const item = await Bun.file(
            `${BUILT}/${items?.[index] ?? name}.json`
          ).json();
          return item.files[items ? 0 : index]?.target === path ? [] : [path];
        })
      );
      return read.flat();
    })
  );
  expect(lost.flat()).toEqual([]);
});

test("a module's page as markdown adds the item the registry has, with both CLIs", async () => {
  const wrong = await Promise.all(
    packageModules.map(async ({ from }) => {
      const { name } = moduleInstall(from);
      const page = expandEntries(`<Module from="${from}" />`);
      const built = await Bun.file(`${BUILT}/${name}.json`).exists();
      return built &&
        page.includes(`npx shadcn@latest add @audio-ui/${name} `) &&
        page.includes(`npx @audio-ui/cli add ${name} `)
        ? []
        : [from];
    })
  );
  expect(wrong.flat()).toEqual([]);
});
