import { siteConfig } from "@/lib/config";
import itemFiles from "@/lib/docs/content/item-files.generated.json";
import { parseAttrs } from "@/lib/docs/content/mdx-to-markdown";

/** A Svelte target names the project's root: `~/src/lib/...` lands in `src/lib/...`. */
const PROJECT_ROOT = /^~\//;

const TARGETS: Record<string, readonly string[] | undefined> = itemFiles;

/** A primitive's adapter: `knob/react.tsx`, `knob/vue.ts`, `knob/web.ts`, `knob/svelte/…`. */
const ADAPTER = /\/(?:react\.tsx|vue\.ts|web\.ts|svelte\/[^/]+)$/;

/** Which files of a registry item a page shows, as its `<ItemFiles />` says. */
export interface ItemFilesProps {
  /** The first of the item's files to show, by its place in the item. @default 0 */
  from?: number;
  name: string;
  /** Of a primitive's item, only the primitive's own files, the same in every framework, or only its adapter's. */
  part?: "adapter" | "primitive";
  /** The place after the last file to show. @default every file */
  to?: number;
  /** Where a target under the components alias lands in the project: `src/` in a Vite app. */
  under?: string;
}

/** Where the files shown land in a project, and the place of the first in the item. */
export function shownFiles({
  from = 0,
  name,
  part,
  to,
  under = "",
}: ItemFilesProps) {
  // A target from the project's root (`~/`) is written as it is; one under the components alias, under `under`.
  const where = (target: string) =>
    PROJECT_ROOT.test(target)
      ? target.replace(PROJECT_ROOT, "")
      : `${under}${target}`;
  const targets = TARGETS[name] ?? [];
  // A primitive's item lists its own files first, then its adapter's.
  const found = targets.findIndex((target) => ADAPTER.test(target));
  const adapterAt = found === -1 ? targets.length : found;
  const start = part === "adapter" ? adapterAt : from;
  const end = part === "primitive" ? adapterAt : to;
  return { paths: targets.slice(start, end).map(where), start };
}

const TAG = /<ItemFiles\s+([^>]+?)\s*\/>/g;

const place = (value: string | true | undefined) =>
  typeof value === "string" ? Number(value) : undefined;

/**
 * Each `<ItemFiles />` of a page as the files it shows and the address of their
 * code: written out, the code of one primitive is longer than an agent is
 * given of a whole page.
 */
export function expandItemFiles(content: string): string {
  return content.replace(TAG, (_tag, source: string) => {
    const { from, name, part, to, under } = parseAttrs(source);
    const item = String(name);
    const { paths } = shownFiles({
      from: place(from),
      name: item,
      part: part as ItemFilesProps["part"],
      to: place(to),
      under: typeof under === "string" ? under : undefined,
    });
    const address = `${siteConfig.url}/r/styles/ui-sdk-nova/${item}.json`;
    return [
      ...paths.map((path) => `- \`${path}\``),
      "",
      `The code of each is its \`content\` in the \`files\` of ${address}`,
    ].join("\n");
  });
}
