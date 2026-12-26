import { FileStack } from "@/components/code/source/file-stack";
import { type ItemFilesProps, shownFiles } from "@/lib/docs/content/item-files";

/**
 * The files of a registry item, to copy and paste where they land: a panel
 * each, stacked, named by where it lands. Where they land comes from the built
 * registry (`registry:build` writes it), so the list is in the page's HTML and
 * says what the CLI would write; each file's code is read when it nears the
 * screen.
 */
export function ItemFiles(props: ItemFilesProps) {
  const { paths, start } = shownFiles(props);
  return <FileStack name={props.name} paths={paths} start={start} />;
}
