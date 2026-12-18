/** The rules of docs/daw-spec name the tests that prove them: each one named is there. */
import { describe, expect, test } from "bun:test";

const ROOT = `${import.meta.dir}/../../..`;
/** Pages of the spec whose headings are no rules. */
const NOT_RULES = new Set(["README.md", "gaps.md", "observations.md"]);
const RULE = /^### ([A-Z]{3}-\d+)/;
/** A file of tests, with the name, or a part of it, of the test meant. */
const REFERENCE = /((?:apps|packages)\/[\w/.-]+\.tsx?)(?: "([^"]+)")?/g;
const BROWSER = "apps/daw/test/browser/run.ts";

const read = async (pattern: string) =>
  await Promise.all(
    [...new Bun.Glob(pattern).scanSync(ROOT)].map(async (path) => ({
      name: path.split("/").at(-1) ?? path,
      text: await Bun.file(`${ROOT}/${path}`).text(),
    }))
  );

const pages = (await read("docs/daw-spec/*.md")).filter(
  (page) => !NOT_RULES.has(page.name)
);
const browserChecks = (await read("apps/daw/test/browser/checks/*.ts"))
  .map((each) => each.text)
  .join("\n");

/** Each rule of a page with what its Test line says. */
function rulesOf(text: string) {
  const rules: { id: string; tests: string | undefined }[] = [];
  for (const line of text.split("\n")) {
    const id = RULE.exec(line)?.[1];
    const last = rules.at(-1);
    if (id) {
      rules.push({ id, tests: undefined });
    } else if (last && line.startsWith("Test: ")) {
      last.tests = line;
    }
  }
  return rules;
}

/** What is wrong with a test named: its file or its name is not there. */
async function wrongWith(path: string, name: string | undefined) {
  if (path === BROWSER) {
    return name && browserChecks.includes(`"${name}`)
      ? undefined
      : `no browser check starts with ${name}`;
  }
  const file = Bun.file(`${ROOT}/${path}`);
  if (!(await file.exists())) {
    return `no file ${path}`;
  }
  return name === undefined || (await file.text()).includes(name)
    ? undefined
    : `no test ${name} in ${path}`;
}

describe("the tests the spec names", () => {
  test.each(pages.map((page) => [page.name, page.text] as const))(
    "%s",
    async (_, text) => {
      const wrong = await Promise.all(
        rulesOf(text).flatMap(({ id, tests }) =>
          [...(tests ?? "").matchAll(REFERENCE)].map(
            async ([, path = "", name]) => {
              const said = await wrongWith(path, name);
              return said ? [`${id}: ${said}`] : [];
            }
          )
        )
      );
      expect(wrong.flat()).toEqual([]);
    }
  );
});
