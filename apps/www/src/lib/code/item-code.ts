import { transformStyleClassNames } from "@/lib/code/code-utils";
import {
  getIconLibraryFromStyle,
  transformIcons,
} from "@/lib/registry/core/icons";
import { getRegistryJsonUrl } from "@/lib/registry/core/registry";
import type { IconLibraryName } from "@/registry/config";

/** What the code of the registry is shown in: a style, and the icons of a library, the style's own by default. */
export interface CodeLook {
  iconLibrary?: IconLibraryName;
  styleName: string;
}

interface ItemFile {
  content?: string;
}

/** Code of the registry as a project in this look holds it. */
export function codeInLook(
  code: string,
  { iconLibrary, styleName }: CodeLook
): string {
  return transformIcons(
    transformStyleClassNames(
      code.replaceAll("/* eslint-disable react/no-children-prop */\n", ""),
      styleName
    ),
    iconLibrary ?? getIconLibraryFromStyle(styleName)
  );
}

/** The files of each item read, by its address: one request an item, however many of its files a page shows. */
const itemFiles = new Map<string, Promise<ItemFile[]>>();

async function fetchFiles(url: string): Promise<ItemFile[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} at ${url}`);
  }
  const item = (await response.json()) as { files?: ItemFile[] };
  return item.files ?? [];
}

function filesAt(url: string) {
  const known = itemFiles.get(url);
  if (known) {
    return known;
  }
  const files = fetchFiles(url);
  itemFiles.set(url, files);
  // The next reader asks again for an item that did not load.
  files.catch(() => itemFiles.delete(url));
  return files;
}

/** The code of one file of a registry item, by its place in the item. Throws when the item does not load or has no such file. */
export async function readItemCode(
  name: string,
  file: number,
  look: CodeLook
): Promise<string> {
  const files = await filesAt(getRegistryJsonUrl(look.styleName, name));
  const code = files[file]?.content;
  if (code === undefined) {
    throw new Error(`No file ${file} in ${name}`);
  }
  return codeInLook(code, look);
}
