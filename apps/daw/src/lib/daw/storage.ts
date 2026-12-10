/**
 * The project in the browser's private storage (PRJ-001, PRJ-002): its
 * document as JSON, and each sound's samples as they play, 32-bit floats a
 * channel after the other, so it plays again exactly as it was. One project
 * for now, in a folder of its own: what an older version kept beside it stays
 * where it was.
 */

const FOLDER = "daw";
const DOCUMENT = "project.json";
const SAMPLES = "samples";

/** Whether the browser keeps files for the page: the origin's private file system. */
export function canStore(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.storage?.getDirectory === "function"
  );
}

async function folderOf(
  create: boolean,
  ...path: string[]
): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  // Each folder is in the one before it.
  return [FOLDER, ...path].reduce<Promise<FileSystemDirectoryHandle>>(
    async (parent, name) => (await parent).getDirectoryHandle(name, { create }),
    Promise.resolve(root)
  );
}

async function write(
  folder: FileSystemDirectoryHandle,
  name: string,
  data: BlobPart
) {
  const file = await folder.getFileHandle(name, { create: true });
  const writable = await file.createWritable();
  await writable.write(new Blob([data]));
  await writable.close();
}

export async function saveDocument(text: string): Promise<void> {
  await write(await folderOf(true), DOCUMENT, text);
}

/** The document kept, or `null` when there is none or the browser keeps nothing. */
export async function loadDocument(): Promise<string | null> {
  if (!canStore()) {
    return null;
  }
  try {
    const file = await (await folderOf(false)).getFileHandle(DOCUMENT);
    return await (await file.getFile()).text();
  } catch {
    return null;
  }
}

/** Keeps a sound's samples, its channels one after the other. */
export async function saveSamples(
  id: string,
  channels: readonly Float32Array[]
): Promise<void> {
  const frames = channels[0]?.length ?? 0;
  const all = new Float32Array(frames * channels.length);
  for (const [index, channel] of channels.entries()) {
    all.set(channel, index * frames);
  }
  await write(await folderOf(true, SAMPLES), id, all.buffer);
}

/** A sound's samples, split into its `count` channels, or `null` when they are not kept. */
export async function loadSamples(
  id: string,
  count: number
): Promise<Float32Array[] | null> {
  try {
    const file = await (await folderOf(false, SAMPLES)).getFileHandle(id);
    const all = new Float32Array(await (await file.getFile()).arrayBuffer());
    const frames = Math.floor(all.length / Math.max(1, count));
    return Array.from({ length: count }, (_, index) =>
      all.slice(index * frames, (index + 1) * frames)
    );
  } catch {
    return null;
  }
}

/** Lets go of the samples of the sounds the project no longer has. */
export async function pruneSamples(kept: ReadonlySet<string>): Promise<void> {
  try {
    const folder = await folderOf(false, SAMPLES);
    for await (const name of folder.keys()) {
      if (!kept.has(name)) {
        await folder.removeEntry(name);
      }
    }
  } catch {
    // Nothing kept yet.
  }
}

/** Forgets the project: what a new one starts from. */
export async function clearProject(): Promise<void> {
  if (!canStore()) {
    return;
  }
  const root = await navigator.storage.getDirectory();
  await root.removeEntry(FOLDER, { recursive: true }).catch(() => undefined);
}

/** What the version before the models kept, at the root of the storage: its document and each recording's bytes, as they were dropped. */
const OLDER_DOCUMENT = "project.json";
const OLDER_RECORDINGS = "recordings";

/** The project the version before the models kept, or `null` when there is none. */
export async function loadOlderProject(): Promise<{
  doc: unknown;
  recordings: readonly { id: string; name: string }[];
} | null> {
  if (!canStore()) {
    return null;
  }
  try {
    const root = await navigator.storage.getDirectory();
    const file = await (await root.getFileHandle(OLDER_DOCUMENT)).getFile();
    const saved = JSON.parse(await file.text()) as {
      doc?: unknown;
      recordings?: { id: string; name: string }[];
      version?: number;
    };
    return saved.version === 1 && saved.doc
      ? { doc: saved.doc, recordings: saved.recordings ?? [] }
      : null;
  } catch {
    return null;
  }
}

/** A recording's bytes the version before the models kept, or `null`. */
export async function loadOlderRecording(
  id: string
): Promise<ArrayBuffer | null> {
  try {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle(OLDER_RECORDINGS);
    return await (
      await (await folder.getFileHandle(id)).getFile()
    ).arrayBuffer();
  } catch {
    return null;
  }
}
