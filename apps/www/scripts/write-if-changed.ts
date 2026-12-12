/**
 * Writes `content` to `path` only when the file there holds something else, so
 * a build that changes nothing writes nothing: no file watcher fires, no
 * indexer reads the tree again. Returns whether it wrote.
 */
export async function writeIfChanged(
  path: string,
  content: string | Uint8Array
): Promise<boolean> {
  const bytes = typeof content === "string" ? Buffer.from(content) : content;
  const file = Bun.file(path);
  if (
    (await file.exists()) &&
    file.size === bytes.byteLength &&
    Buffer.compare(await file.bytes(), bytes) === 0
  ) {
    return false;
  }
  await Bun.write(path, bytes);
  return true;
}
