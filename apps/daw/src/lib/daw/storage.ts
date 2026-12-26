/**
 * The project in the browser's private storage (PRJ-001, PRJ-002): its
 * document as JSON, and each sound's samples as they play, 32-bit floats a
 * channel after the other, so it plays again exactly as it was, a file for
 * each version of them. One project for now, in a folder of its own: what an
 * older version kept beside it stays where it was.
 */
import type { SoundKeeper } from "@/lib/clip-editor";
import { type AudioSource, type KeptSound, LEAF } from "@/lib/models/sources";
import type { SavedName } from "./project-file";

const FOLDER = "daw";
const DOCUMENT = "project.json";
const SAMPLES = "samples";
/** A file of samples' leaves, what draws it, is beside it under this ending. */
const LEAVES = ".leaves";

/** How long a sound plays at least to be kept in its file, not in memory, and streamed from it as it plays, in seconds: a shorter one, a loop or a hit, is read from memory, at once (CLP-025). */
const KEPT_FROM = 60;

/** Whether a sound of `channels` and `frames` at `rate` stays in its file once kept there: a long one, of one or two channels. */
export const keepsInFile = (channels: number, frames: number, rate: number) =>
  channels <= 2 && frames >= rate * KEPT_FROM;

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

/** Where a file of samples is, from the root of the storage: what a stream reads. */
export const samplesPath = (file: string): readonly string[] => [
  FOLDER,
  SAMPLES,
  file,
];

/**
 * The files of the storage that hold the samples of the project's sounds, a
 * file for each version of them (CLP-025): an edit makes new samples, written
 * to a new file, so a file read as it plays never changes under it. A file
 * the document no longer names goes, and is never named again: samples back
 * from an undo are written again. The sounds the edits open by name, their
 * first ones, are kept by name, each in a file too.
 */
export function createStoredSounds() {
  const files = new WeakMap<object, string>();
  /** Files held since the last `only`: a save that began before them does not name them yet. */
  let recent = new Set<string>();
  /** A sound's samples as they are: in memory, or kept in a file. */
  const keyOf = ({ channels, kept }: Pick<AudioSource, "channels" | "kept">) =>
    channels ?? kept;
  let named = new Set<string>();
  let made = 0;
  /** The sounds the edits open by name that are kept, by name. */
  const opened = new Map<string, SavedName>();
  return {
    /** The file of a sound's samples as they are, or nothing while they are not written. */
    fileOf: (sound: Pick<AudioSource, "channels" | "kept">) => {
      const key = keyOf(sound);
      const file = key && files.get(key);
      return file && named.has(file) ? file : undefined;
    },
    /** Says a sound's samples, as they are, are in `file`. */
    hold: (sound: Pick<AudioSource, "channels" | "kept">, file: string) => {
      const key = keyOf(sound);
      if (key) {
        files.set(key, file);
        named.add(file);
        recent.add(file);
      }
    },
    /** Says the sound opened by `saved.name` is kept in `saved.path`. */
    holdName: (saved: SavedName) => {
      opened.set(saved.name, saved);
      named.add(saved.path);
      recent.add(saved.path);
    },
    /** Whether `file` is one of the project's, as it is. */
    keeps: (file: string) => named.has(file),
    /** A file name for a new version of the samples of the sound `id`. */
    nameOf: (id: string) => {
      made += 1;
      return `${id}~${Date.now().toString(36)}${made}`;
    },
    /** Every sound opened by name that is kept, or the one of `name`. */
    named: () => [...opened.values()],
    namedOf: (name: string) => opened.get(name),
    /** Lets go of every file but `names` and those held since the last time. */
    only: (names: ReadonlySet<string>) => {
      named = new Set([...names, ...recent]);
      recent = new Set();
    },
  };
}

export type StoredSounds = ReturnType<typeof createStoredSounds>;

/** What keeps the sounds the clip view's edits open by name in the storage: a long one is read from its file when an edit needs it, not held in memory (CLP-025). */
export const keeperOf = (stored: StoredSounds): SoundKeeper => ({
  frees: (name) => {
    const saved = stored.namedOf(name);
    return (
      saved !== undefined &&
      keepsInFile(saved.channels, saved.frames, saved.rate)
    );
  },
  has: (name) => stored.namedOf(name) !== undefined,
  read: async (name) => {
    const saved = stored.namedOf(name);
    const channels = saved && (await loadSamples(saved.path, saved.channels));
    return saved && channels ? { channels, sampleRate: saved.rate } : null;
  },
});

/** How many samples are written to a file at a time: 16 MB. */
const PIECE = 4_194_304;

/** Keeps a sound's samples, its channels one after the other, in `file`: copied a piece at a time to be written, so a long sound is never in memory twice. */
export async function saveSamples(
  file: string,
  channels: readonly Float32Array[]
): Promise<void> {
  const folder = await folderOf(true, SAMPLES);
  const kept = await folder.getFileHandle(file, { create: true });
  const writable = await kept.createWritable();
  // WebKit writes the whole buffer under a view, so a piece is copied to a
  // buffer of its own length: the same one each time, but for a channel's end.
  const held = new Float32Array(
    Math.min(PIECE, Math.max(0, ...channels.map(({ length }) => length)))
  );
  try {
    for (const channel of channels) {
      for (let from = 0; from < channel.length; from += held.length) {
        const piece = channel.subarray(from, from + held.length);
        const own =
          piece.length === held.length ? held : new Float32Array(piece.length);
        own.set(piece);
        // One at a time: the buffer is free again once it is written.
        // biome-ignore lint/performance/noAwaitInLoops: see above
        await writable.write(own);
      }
    }
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => undefined);
    throw error;
  }
}

/** The samples kept in `name`, split into their `count` channels, or `null` when they are not kept. */
export async function loadSamples(
  name: string,
  count: number
): Promise<Float32Array[] | null> {
  try {
    const file = await (await folderOf(false, SAMPLES)).getFileHandle(name);
    const all = new Float32Array(await (await file.getFile()).arrayBuffer());
    const frames = Math.floor(all.length / Math.max(1, count));
    return Array.from({ length: count }, (_, index) =>
      all.slice(index * frames, (index + 1) * frames)
    );
  } catch {
    return null;
  }
}

/** Keeps the leaves of a sound's samples, their channels one after the other, beside `file`. */
export async function saveLeaves(
  file: string,
  leaves: readonly Float32Array[]
): Promise<void> {
  await saveSamples(`${file}${LEAVES}`, leaves);
}

/** What is known of the samples kept in `name`, read from the leaves beside it, or `null` when there are none. */
export async function loadKept(
  name: string,
  channels: number,
  frames: number
): Promise<KeptSound | null> {
  const leaves = await loadSamples(`${name}${LEAVES}`, channels);
  return leaves && leaves[0]?.length === Math.ceil(frames / LEAF) * 4
    ? { channels, frames, leaves }
    : null;
}

/** Lets go of the files of samples the project no longer `keeps`, and of their leaves. */
export async function pruneSamples(
  keeps: (file: string) => boolean
): Promise<void> {
  try {
    const folder = await folderOf(false, SAMPLES);
    for await (const name of folder.keys()) {
      if (
        !keeps(name.endsWith(LEAVES) ? name.slice(0, -LEAVES.length) : name)
      ) {
        // A file still read as it plays stays until the next time.
        await folder.removeEntry(name).catch(() => undefined);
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
  try {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry(FOLDER, { recursive: true });
  } catch {
    // Nothing kept, or the browser keeps nothing.
  }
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
