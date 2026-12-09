/** The ui components a built registry file renders, and the attributes it gives each, for the tests that check them. */

// Where a built file takes a ui component from, and the two elements that hand their props to one.
const UI_IMPORT =
  /^@\/components\/(?:ui\/[a-z0-9-]+|audio-ui\/bare-(?:button|input))$/;

export interface BuiltItem {
  files?: { content?: string; path?: string; target?: string }[];
  name?: string;
}

/** Every item the build wrote for the ui-sdk base's nova style. */
export const builtItems: BuiltItem[] = await Promise.all(
  (
    await Array.fromAsync(
      new Bun.Glob("*.json").scan({
        absolute: true,
        cwd: `${import.meta.dir}/../../public/r/styles/ui-sdk-nova`,
      })
    )
  ).map((path) => Bun.file(path).json())
);

// What opens a string in a tag's attributes.
const QUOTES = new Set(['"', "'"]);
// `import { A, B as C } from "<specifier>"`, possibly over several lines.
const NAMED_IMPORT = /import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+"([^"]+)"/g;
const ALIAS = /\s+as\s+/;

/** The names a file gives the ui components it imports. */
export function uiNames(content: string) {
  const names = new Set<string>();
  for (const [, list = "", specifier = ""] of content.matchAll(NAMED_IMPORT)) {
    if (UI_IMPORT.test(specifier)) {
      for (const name of list.split(",")) {
        const local = name.split(ALIAS).at(-1)?.trim();
        if (local) {
          names.add(local);
        }
      }
    }
  }
  return names;
}

/**
 * The attributes of the tag that opens at `from`, as written: what lies
 * outside braces and before the `>` that closes it. An element passed in an
 * attribute, `render={<Button … />}`, is inside braces: it is read as a tag
 * of its own.
 */
function ownAttributes(content: string, from: number) {
  let depth = 0;
  let quote = "";
  let own = "";
  for (const char of content.slice(from)) {
    if (quote) {
      quote = char === quote ? "" : quote;
    } else if (char === "{" || char === "}") {
      depth += char === "{" ? 1 : -1;
    } else if (depth === 0 && char === ">") {
      return own;
    } else if (depth === 0 && QUOTES.has(char)) {
      quote = char;
    }
    if (depth === 0) {
      own += char;
    }
  }
  return own;
}

/** Each tag of the ui components `names` in `content`, with its own attributes. */
export function* uiTags(content: string, names: Iterable<string>) {
  for (const name of names) {
    for (const tag of content.matchAll(
      new RegExp(`<${name}(?=[\\s/>])`, "g")
    )) {
      yield {
        attributes: ownAttributes(content, (tag.index ?? 0) + tag[0].length),
        name,
      };
    }
  }
}

/** What `find` reports in each built `.tsx` file, as `item: file finding`. */
export function inBuiltFiles(find: (content: string) => readonly string[]) {
  return [
    ...new Set(
      builtItems.flatMap((item) =>
        (item.files ?? [])
          .filter((file) => (file.target ?? file.path ?? "").endsWith(".tsx"))
          .flatMap((file) =>
            find(file.content ?? "").map(
              (found) => `${item.name}: ${file.target ?? file.path} ${found}`
            )
          )
      )
    ),
  ];
}
