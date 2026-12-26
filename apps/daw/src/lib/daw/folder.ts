/**
 * Opening and saving a project folder of the disk (PRJ-006, PRJ-007), where
 * the browser lets a page write to a folder the user picks (Chromium): the
 * project's document, `<folder>.audioui`, and each sound as a WAV file of
 * 32-bit floats in `Samples/`. A folder of the previous version opens through
 * its conversion. The folder a project belongs to is remembered across
 * reloads; writing to it again asks the browser's leave once per visit.
 */
import type { ArrangementData } from "@/lib/arrangement-session";
import { namesOf, type SoundNames } from "@/lib/clip-editor";
import { decodeAudioChannels, encodeAudio } from "@/lib/engine/files";
import type { SoundSamples } from "@/lib/engine/sound";
import type { AudioSource } from "@/lib/models/sources";
import {
  fromOlderDocument,
  type OlderDocument,
  type OlderSound,
} from "./older-project";
import {
  openSources,
  PROJECT_EXTENSION,
  type ProjectSample,
  readProject,
  SAMPLES,
  type SavedName,
  sampleFileName,
  writeProject,
} from "./project-file";

/** What the DOM library leaves out: the folder picker, and asking for the leave to write. */
interface FolderAccess {
  showDirectoryPicker: (options: {
    id?: string;
    mode: "read" | "readwrite";
  }) => Promise<FileSystemDirectoryHandle>;
}
type Permissions = FileSystemDirectoryHandle & {
  queryPermission: (options: { mode: "readwrite" }) => Promise<PermissionState>;
  requestPermission: (options: {
    mode: "readwrite";
  }) => Promise<PermissionState>;
};

const DATABASE = "audio-ui-daw";
const HANDLES = "handles";
const FOLDER = "folder";

/** Whether this browser can open and save a folder the user picks. */
export function canUseFolders(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

/** A folder the user picks, or null when they close the picker. */
export async function pickFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await (window as unknown as FolderAccess).showDirectoryPicker({
      id: "audio-ui-project",
      mode: "readwrite",
    });
  } catch (error) {
    if ((error as DOMException).name === "AbortError") {
      return null;
    }
    throw error;
  }
}

/** Whether the page may write to the folder, asking for it when it may not yet. */
export async function mayWrite(
  folder: FileSystemDirectoryHandle
): Promise<boolean> {
  const handle = folder as Permissions;
  if ((await handle.queryPermission({ mode: "readwrite" })) === "granted") {
    return true;
  }
  return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
}

const readText = async (folder: FileSystemDirectoryHandle, name: string) =>
  (await (await folder.getFileHandle(name)).getFile()).text();

async function writeFile(
  folder: FileSystemDirectoryHandle,
  name: string,
  data: ArrayBuffer | string
) {
  const writable = await (
    await folder.getFileHandle(name, { create: true })
  ).createWritable();
  await writable.write(data);
  await writable.close();
}

/** A file of the folder, by its path in it, or null when it is not there. */
async function bytesAt(
  folder: FileSystemDirectoryHandle,
  path: string
): Promise<ArrayBuffer | null> {
  const parts = path.split("/");
  try {
    const parent = await parts
      .slice(0, -1)
      .reduce<Promise<FileSystemDirectoryHandle>>(
        async (at, name) => (await at).getDirectoryHandle(name),
        Promise.resolve(folder)
      );
    return await (
      await (await parent.getFileHandle(parts.at(-1) ?? "")).getFile()
    ).arrayBuffer();
  } catch {
    return null;
  }
}

/** Whether two files hold the same bytes. */
function sameBytes(a: ArrayBuffer, b: ArrayBuffer): boolean {
  if (a.byteLength !== b.byteLength) {
    return false;
  }
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  return left.every((byte, index) => byte === right[index]);
}

/** The folder's project document: `<folder>.audioui`, or else the first `.audioui` file in it. */
async function documentOf(folder: FileSystemDirectoryHandle): Promise<string> {
  const named = `${folder.name}${PROJECT_EXTENSION}`;
  const names = await Array.fromAsync(folder.keys());
  const found = names.includes(named)
    ? named
    : names.find((name) => name.endsWith(PROJECT_EXTENSION));
  if (!found) {
    throw new Error(`There is no ${PROJECT_EXTENSION} file in this folder.`);
  }
  return found;
}

/** The files the folder's document already names: by sound, and by the name the edits open a sound with. */
async function savedSamples(folder: FileSystemDirectoryHandle): Promise<{
  names: Map<string, string>;
  sounds: Map<string, string>;
}> {
  try {
    const document = readProject(
      await readText(folder, `${folder.name}${PROJECT_EXTENSION}`)
    );
    return {
      names: new Map(
        (document.names ?? []).map((saved) => [saved.name, saved.path])
      ),
      sounds: new Map(
        (document.samples ?? []).map((sample) => [sample.id, sample.path])
      ),
    };
  } catch {
    return { names: new Map(), sounds: new Map() };
  }
}

/**
 * Saves the project to its folder: `<folder>.audioui`, and in `Samples/` a
 * WAV file of each sound, and of each sound the edits open by name, its first
 * one. A file that already holds the same bytes is kept, so saving again
 * writes no copy. A sound's samples are read by `samplesOf`, one sound at a
 * time (those it holds, by default), a named one's by `namedOf`.
 */
export async function saveToFolder(
  folder: FileSystemDirectoryHandle,
  data: ArrangementData,
  mainVolume: number,
  samplesOf: (
    source: AudioSource
  ) => Promise<readonly Float32Array[] | null> = (source) =>
    Promise.resolve(source.channels ?? null),
  namedOf: (name: string) => Promise<SoundSamples | null> = () =>
    Promise.resolve(null)
): Promise<void> {
  const before = await savedSamples(folder);
  const samples = await folder.getDirectoryHandle(SAMPLES, { create: true });
  const taken = new Set(await Array.fromAsync(samples.keys()));
  /** Where `channels` are written: the file `kept` when it holds the same bytes, or a new one named after `name`. */
  const writeSound = async (
    channels: readonly Float32Array[],
    rate: number,
    name: string,
    kept: string | undefined
  ) => {
    const bytes = await (
      await encodeAudio(channels, {
        bitDepth: 32,
        format: "wav",
        sampleRate: rate,
      })
    ).arrayBuffer();
    const keptBytes = kept ? await bytesAt(folder, kept) : null;
    if (kept && keptBytes && sameBytes(keptBytes, bytes)) {
      return kept;
    }
    const file = sampleFileName(name, "wav", taken);
    await writeFile(samples, file, bytes);
    taken.add(file);
    return `${SAMPLES}/${file}`;
  };
  const sounds = (data.sources ?? []).filter(
    (source): source is AudioSource => source.kind === "audio"
  );
  // One after the other: each file takes a name the next cannot.
  const written = await sounds.reduce<Promise<ProjectSample[]>>(
    async (done, sound) => {
      const list = await done;
      const channels = await samplesOf(sound);
      if (!channels) {
        return list;
      }
      const path = await writeSound(
        channels,
        sound.rate,
        sound.name ?? sound.id,
        before.sounds.get(sound.id)
      );
      return [...list, { id: sound.id, path }];
    },
    Promise.resolve([])
  );
  const named = await [...new Set(sounds.flatMap(namesOf))].reduce<
    Promise<SavedName[]>
  >(async (done, name) => {
    const list = await done;
    const sound = await namedOf(name);
    if (!sound) {
      return list;
    }
    const path = await writeSound(
      sound.channels,
      sound.sampleRate,
      name.replace(WAV, ""),
      before.names.get(name)
    );
    return [
      ...list,
      {
        channels: sound.channels.length,
        frames: sound.channels[0]?.length ?? 0,
        name,
        path,
        rate: sound.sampleRate,
      },
    ];
  }, Promise.resolve([]));
  await writeFile(
    folder,
    `${folder.name}${PROJECT_EXTENSION}`,
    writeProject(data, mainVolume, written, named)
  );
}

/** The ending of a sound's name the edits open it by. */
const WAV = /\.wav$/;

/** A project folder opened: its data, its main volume, the sounds its edits open by name, the sounds it lacks, and what the previous version had that this one has no place for. */
export interface OpenedFolder {
  data: ArrangementData;
  lost: string[];
  mainVolume: number;
  missing: string[];
  names?: SoundNames;
}

/** A folder of the previous version: its document, and each recording's file, decoded. */
async function openOlderFolder(
  folder: FileSystemDirectoryHandle,
  file: {
    doc: OlderDocument;
    samples?: readonly { id: string; name: string; path: string }[];
  },
  context: BaseAudioContext
): Promise<OpenedFolder> {
  const sounds = new Map<string, OlderSound>();
  const missing: string[] = [];
  await Promise.all(
    (file.samples ?? []).map(async (sample) => {
      const bytes = await bytesAt(folder, sample.path);
      if (!bytes) {
        missing.push(sample.name);
        return;
      }
      sounds.set(sample.id, {
        channels: await decodeAudioChannels(context, bytes),
        name: sample.name,
        rate: context.sampleRate,
      });
    })
  );
  const { data, lost, mainVolume } = fromOlderDocument(file.doc, sounds);
  return { data, lost, mainVolume, missing };
}

/**
 * Reads a project folder: its document, and each sound's file, decoded on
 * `context` (so at its rate). A sound whose file is gone plays silence for as
 * long as it lasted.
 */
export async function openFolder(
  folder: FileSystemDirectoryHandle,
  context: BaseAudioContext
): Promise<OpenedFolder> {
  const text = await readText(folder, await documentOf(folder));
  const older = JSON.parse(text) as { doc?: OlderDocument; version?: number };
  if (older.version === 1 && older.doc) {
    return openOlderFolder(folder, older as { doc: OlderDocument }, context);
  }
  const document = readProject(text);
  const paths = new Map(
    (document.samples ?? []).map((sample) => [sample.id, sample.path])
  );
  const decoded = new Set<string>();
  const { missing, sources } = await openSources(
    document.data.sources,
    async (id) => {
      const path = paths.get(id);
      const bytes = path ? await bytesAt(folder, path) : null;
      if (!bytes) {
        return null;
      }
      decoded.add(id);
      return decodeAudioChannels(context, bytes);
    }
  );
  // What the edits are made over, decoded too: a sound edited before is edited again.
  // One at a time: each is decoded whole.
  const names = await (document.names ?? []).reduce<Promise<SoundNames>>(
    async (done, saved) => {
      const known = await done;
      const bytes = await bytesAt(folder, saved.path);
      return bytes
        ? {
            ...known,
            [saved.name]: {
              channels: await decodeAudioChannels(context, bytes),
              sampleRate: context.sampleRate,
            },
          }
        : known;
    },
    Promise.resolve({})
  );
  return {
    data: {
      ...document.data,
      // A sound decoded on the context is at its rate.
      sources: sources.map((source) =>
        source.kind === "audio" && decoded.has(source.id)
          ? { ...source, rate: context.sampleRate }
          : source
      ),
    },
    lost: [],
    mainVolume: document.main.volume,
    missing,
    names,
  };
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(HANDLES);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Keeps the folder the project belongs to, or forgets it with null, across reloads: not where the browser refuses to. */
export async function rememberFolder(
  folder: FileSystemDirectoryHandle | null
): Promise<void> {
  try {
    const db = await database();
    await new Promise<void>((resolve, reject) => {
      const store = db.transaction(HANDLES, "readwrite").objectStore(HANDLES);
      const request = folder ? store.put(folder, FOLDER) : store.delete(FOLDER);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
    db.close();
  } catch {
    // Refused: the project belongs to it for this visit.
  }
}

/** The folder the project belongs to, if one was remembered. */
export async function recallFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await database();
    const folder = await new Promise<FileSystemDirectoryHandle | null>(
      (resolve) => {
        const request = db
          .transaction(HANDLES, "readonly")
          .objectStore(HANDLES)
          .get(FOLDER);
        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => resolve(null);
      }
    );
    db.close();
    return folder;
  } catch {
    return null;
  }
}
