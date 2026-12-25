import { DownloadIcon } from "@audio-ui/icons/react";
import { useCallback, useState } from "react";
import { DocsComponentSource } from "@/components/code/source/docs-component-source";
import { FilePanel } from "@/components/code/source/file-panel";
import { Button } from "@/components/ui/button";
import { useDocsRegistryOptions } from "@/hooks/use-docs-registry-options";
import { readItemCode } from "@/lib/code/item-code";
import { cn } from "@/lib/utils";

const EXTENSION = /\.([a-z]+)$/;
/** The style the files are read in, until the reader picks theirs. */
const PAGE_STYLE = "ui-sdk-nova";

/** One file of the item, read from the registry by its place in the item. */
function StackedFile({
  index,
  name,
  path,
}: {
  index: number;
  name: string;
  path: string;
}) {
  const source = useCallback(
    (onCode: (code?: string) => void, shown: boolean) => (
      <DocsComponentSource
        file={index}
        hidden={!shown}
        language={EXTENSION.exec(path)?.[1]}
        name={name}
        onCode={onCode}
        showCopyButton={false}
        styleName={PAGE_STYLE}
      />
    ),
    [index, name, path]
  );
  return <FilePanel name={name} path={path} source={source} />;
}

/** Saves `files` as one zip, each at its path. */
async function downloadZip(name: string, files: Record<string, string>) {
  const { strToU8, zipSync } = await import("fflate");
  const zipped = zipSync(
    Object.fromEntries(
      Object.entries(files).map(([path, code]) => [path, strToU8(code)])
    )
  );
  const url = URL.createObjectURL(
    new Blob([zipped as BlobPart], { type: "application/zip" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.zip`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * The files of a registry item stacked in one frame, each its own panel that
 * names it, copies it and opens on its code. Several files come with a bar
 * that saves them all as a zip, each at its path, the code the panels show:
 * a press reads the files the reader has not scrolled to.
 * `paths` are where each file lands, in the item's order.
 */
export function FileStack({
  items,
  name,
  paths,
  start = 0,
}: {
  /** The item each path is the only file of, for files that install one by one. @default every path is in `name` */
  items?: readonly string[];
  name: string;
  paths: readonly string[];
  /** The place in the item of the first path, when the stack shows only some of its files. @default 0 */
  start?: number;
}) {
  const look = useDocsRegistryOptions(PAGE_STYLE);
  const [failed, setFailed] = useState(false);
  // Where each file is read: its item, and its place there.
  const files = paths.map((path, index) => ({
    index: items ? 0 : start + index,
    item: items?.[index] ?? name,
    path,
  }));
  const download = useCallback(async () => {
    setFailed(false);
    try {
      const read = await Promise.all(
        files.map(async ({ index, item, path }) => [
          path,
          await readItemCode(item, index, look),
        ])
      );
      await downloadZip(name, Object.fromEntries(read));
    } catch (error) {
      console.error("Error saving the files:", error);
      setFailed(true);
    }
  }, [files, look, name]);
  return (
    <div className="not-typeset mt-6 flex flex-col gap-0.5 overflow-hidden rounded-(--frame-radius) border border-site-border/80 bg-site-muted/50 p-0.5">
      {files.length > 1 ? (
        <div className="flex min-h-10 items-center justify-between gap-2 py-1 pr-1.5 pl-3">
          <span
            aria-live="polite"
            className={cn(
              "font-site-mono text-xs",
              failed ? "text-site-destructive" : "text-site-muted-foreground"
            )}
          >
            {failed
              ? "Some files did not load. Try again."
              : `${files.length} files`}
          </span>
          {/* A read that takes a moment dims the button. */}
          <Button
            className="data-pending:cursor-progress data-pending:opacity-50 data-pending:delay-150"
            onClick={download}
            pendingAnnouncement="Reading the files"
            size="sm"
            type="button"
            variant="ghost"
          >
            <DownloadIcon aria-hidden="true" />
            Download .zip
          </Button>
        </div>
      ) : null}
      {files.map(({ index, item, path }) => (
        <StackedFile index={index} key={path} name={item} path={path} />
      ))}
    </div>
  );
}
