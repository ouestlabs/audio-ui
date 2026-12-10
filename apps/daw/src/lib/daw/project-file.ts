/**
 * The project as a document (PRJ-001): the arrangement's data as the session
 * gives it, and the main output's volume. A sound is named by what it is and
 * how many samples it holds; its samples are kept beside the document, by its
 * id, where the place that keeps the project puts them.
 */
import type { ArrangementData } from "@/lib/arrangement-session";
import type { AudioSource, ClipSource, MidiSource } from "@/lib/models/sources";

export const PROJECT_FORMAT = "audio-ui-daw";
export const PROJECT_VERSION = 2;

/** A sound as the document holds it: everything but its samples, and how many there are. */
export type SavedSound = Omit<AudioSource, "channels"> & {
  /** How many channels its samples have. */
  channels: number;
  /** Samples a channel. */
  frames: number;
};

export type SavedSource = MidiSource | SavedSound;

export interface ProjectDocument {
  data: Omit<ArrangementData, "sources"> & {
    sources: readonly SavedSource[];
  };
  format: typeof PROJECT_FORMAT;
  /** The main output's volume, in dB. */
  main: { volume: number };
  version: typeof PROJECT_VERSION;
}

/** The document of a project, as text: its sounds named, their samples left to be kept beside it. */
export function writeProject(
  data: ArrangementData,
  mainVolume: number
): string {
  const document: ProjectDocument = {
    data: {
      ...data,
      sources: (data.sources ?? []).map((source) =>
        source.kind === "audio"
          ? {
              ...source,
              channels: source.channels.length,
              frames: source.channels[0]?.length ?? 0,
            }
          : source
      ),
    },
    format: PROJECT_FORMAT,
    main: { volume: mainVolume },
    version: PROJECT_VERSION,
  };
  return JSON.stringify(document);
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
 * The sources of a document with their samples again, read by `load`. A
 * sound whose samples are gone plays silence for as long as it lasted, so its
 * clips stay where they were; its name is in `missing`.
 */
export async function openSources(
  saved: readonly SavedSource[],
  load: (id: string, channels: number) => Promise<Float32Array[] | null>
): Promise<{ missing: string[]; sources: ClipSource[] }> {
  const missing: string[] = [];
  const sources = await Promise.all(
    saved.map(async (source): Promise<ClipSource> => {
      if (source.kind !== "audio") {
        return source;
      }
      const { channels: count, frames, ...sound } = source;
      const channels = await load(source.id, count);
      if (channels) {
        return { ...sound, channels };
      }
      missing.push(source.name ?? source.id);
      return {
        ...sound,
        channels: Array.from({ length: count }, () => new Float32Array(frames)),
      };
    })
  );
  return { missing, sources };
}
