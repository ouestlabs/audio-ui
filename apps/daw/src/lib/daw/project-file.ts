/**
 * The project as a document (PRJ-001): the arrangement's data as the session
 * gives it, and the main output's volume. A sound is named by what it is and
 * how many samples it holds; its samples are kept beside the document, by its
 * id, where the place that keeps the project puts them.
 */
import type { ArrangementData } from "@/lib/arrangement-session";
import {
  type AudioSource,
  type ClipSource,
  channelCountOf,
  framesOf,
  type KeptSound,
  type MidiSource,
} from "@/lib/models/sources";

export const PROJECT_FORMAT = "audio-ui-daw";
export const PROJECT_VERSION = 2;
/** A project folder's document is `<folder>.audioui`, its sounds in `Samples/`. */
export const PROJECT_EXTENSION = ".audioui";
export const SAMPLES = "Samples";

/** Where a sound's samples are in a project folder, such as `Samples/Kick.wav`. */
export interface ProjectSample {
  id: string;
  path: string;
}

/** A sound as the document holds it: everything but its samples, and how many there are. */
export type SavedSound = Omit<AudioSource, "channels" | "kept"> & {
  /** How many channels its samples have. */
  channels: number;
  /** Samples a channel. */
  frames: number;
};

export type SavedSource = MidiSource | SavedSound;

/** A sound the edits of a sound open by name, its first one (`audio('beat.wav')`): where its samples are, and how many. */
export interface SavedName {
  channels: number;
  frames: number;
  name: string;
  /** Its file: in the browser's storage, or in a project folder, such as `Samples/beat.wav`. */
  path: string;
  /** Samples a second. */
  rate: number;
}

export interface ProjectDocument {
  data: Omit<ArrangementData, "sources"> & {
    sources: readonly SavedSource[];
  };
  format: typeof PROJECT_FORMAT;
  /** The main output's volume, in dB. */
  main: { volume: number };
  /** The sounds the edits of its sounds open by name: what an edit is made over (CLP-025). */
  names?: readonly SavedName[];
  /** In a project folder, the file of each sound's samples. */
  samples?: readonly ProjectSample[];
  version: typeof PROJECT_VERSION;
}

/** A sound as the document holds it, its samples in memory or kept in a file. */
function savedOf(source: AudioSource): SavedSound {
  const { kept: _kept, ...sound } = source;
  return {
    ...sound,
    channels: channelCountOf(source),
    frames: framesOf(source),
  };
}

/** The document of a project, as text: its sounds named, their samples left to be kept beside it, in the files `samples` names when there are some, and the files of the sounds their edits open by name in `names`. */
export function writeProject(
  data: ArrangementData,
  mainVolume: number,
  samples?: readonly ProjectSample[],
  names?: readonly SavedName[]
): string {
  const document: ProjectDocument = {
    data: {
      ...data,
      sources: (data.sources ?? []).map((source) =>
        source.kind === "audio" ? savedOf(source) : source
      ),
    },
    format: PROJECT_FORMAT,
    main: { volume: mainVolume },
    ...(names?.length ? { names } : {}),
    ...(samples ? { samples } : {}),
    version: PROJECT_VERSION,
  };
  // A folder's document is read by people too.
  return samples
    ? `${JSON.stringify(document, null, 2)}\n`
    : JSON.stringify(document);
}

/** A project's document read back; it throws, saying why, on a file of another kind or a version it does not know. */
export function readProject(text: string): ProjectDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error("This is not a project: it is not JSON.", {
      cause: error,
    });
  }
  const document = parsed as Partial<ProjectDocument> | null;
  if (document?.format !== PROJECT_FORMAT) {
    throw new Error("This is not an audio/ui project.");
  }
  if (document.version !== PROJECT_VERSION) {
    throw new Error(
      `This project was saved by another version (${String(document.version)}).`
    );
  }
  if (!(document.data && Array.isArray(document.data.tracks))) {
    throw new Error("This project is incomplete.");
  }
  return {
    ...document,
    main: { volume: document.main?.volume ?? 0 },
  } as ProjectDocument;
}

/**
 * The sources of a document with their samples again, read by `load`, one
 * after the other. A sound `keep` says is kept in its file stays there, with
 * what is known of its samples in place of them. A sound whose samples are
 * gone plays silence for as long as it lasted, so its clips stay where they
 * were; its name is in `missing`.
 */
export async function openSources(
  saved: readonly SavedSource[],
  load: (id: string, channels: number) => Promise<Float32Array[] | null>,
  keep?: (sound: SavedSound) => Promise<KeptSound | null>
): Promise<{ missing: string[]; sources: ClipSource[] }> {
  const missing: string[] = [];
  // One at a time: a long sound read whole is let go before the next.
  const sources = await saved.reduce<Promise<ClipSource[]>>(
    async (before, source) => [
      ...(await before),
      await openSource(source, load, keep, missing),
    ],
    Promise.resolve([])
  );
  return { missing, sources };
}

async function openSource(
  source: SavedSource,
  load: (id: string, channels: number) => Promise<Float32Array[] | null>,
  keep: ((sound: SavedSound) => Promise<KeptSound | null>) | undefined,
  missing: string[]
): Promise<ClipSource> {
  if (source.kind !== "audio") {
    return source;
  }
  const { channels: count, frames, ...sound } = source;
  const kept = await keep?.(source);
  if (kept) {
    return { ...sound, kept };
  }
  const channels = await load(source.id, count);
  if (channels) {
    return { ...sound, channels };
  }
  missing.push(source.name ?? source.id);
  return {
    ...sound,
    channels: Array.from({ length: count }, () => new Float32Array(frames)),
  };
}

/** A file name for a sound in `Samples/` that none of `taken` has: its name, then " 2", " 3"… */
export function sampleFileName(
  name: string,
  extension: string,
  taken: ReadonlySet<string>
): string {
  let file = `${name}.${extension}`;
  for (let n = 2; taken.has(file); n += 1) {
    file = `${name} ${n}.${extension}`;
  }
  return file;
}
