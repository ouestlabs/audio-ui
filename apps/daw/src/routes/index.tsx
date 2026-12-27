import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Knob } from "@/components/audio-ui/knob/react";
import { Daw } from "@/components/daw/daw";
import { SmallScreenNotice } from "@/components/daw/small-screen-notice";
import type { OpenedProject } from "@/components/daw/use-project-folder";
import { saveView } from "@/components/daw/use-saved-view";
import { recallFolder } from "@/lib/daw/folder";
import {
  fromOlderDocument,
  type OlderDocument,
  type OlderSound,
} from "@/lib/daw/older-project";
import { newProject } from "@/lib/daw/project";
import {
  openSources,
  type ProjectSample,
  readProject,
  type SavedName,
} from "@/lib/daw/project-file";
import { configureAudio } from "@/lib/daw/settings";
import {
  clearProject,
  keepsInFile,
  loadDocument,
  loadKept,
  loadOlderProject,
  loadOlderRecording,
  loadSamples,
  saveLeaves,
} from "@/lib/daw/storage";
import { decodeAudioChannels } from "@/lib/engine/files";
import { keptOf } from "@/lib/models/sources";
import { webAudio } from "@/lib/web-audio";

export const Route = createFileRoute("/")({
  component: Home,
});

type Opened = OpenedProject & {
  /** The file of each sound the edits open by name, their first ones, the browser's storage holds. */
  storedNames?: readonly SavedName[];
  /** The file of each sound's samples the browser's storage holds as they are. */
  storedSounds?: readonly ProjectSample[];
};

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** The sounds the pads of a project play, by id: those stay in memory. */
function padSoundsOf(tracks: unknown): Set<string> {
  const found = new Set<string>();
  const walk = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(walk);
    } else if (value && typeof value === "object") {
      const { kind, recording } = value as {
        kind?: unknown;
        recording?: unknown;
      };
      if (kind === "sample" && typeof recording === "string") {
        found.add(recording);
      }
      Object.values(value).forEach(walk);
    }
  };
  walk(tracks);
  return found;
}

/** An older project as this version opens it, its recordings decoded on the page's context, and what could not come along said. */
async function openOlder(
  doc: OlderDocument,
  recordings: readonly { id: string; name: string }[],
  load: (id: string) => Promise<ArrayBuffer | null>
): Promise<Opened> {
  const context = webAudio.getContext();
  const sounds = new Map<string, OlderSound>();
  if (context) {
    await Promise.all(
      recordings.map(async ({ id, name }) => {
        const bytes = await load(id);
        if (bytes) {
          sounds.set(id, {
            channels: await decodeAudioChannels(context, bytes),
            name,
            rate: context.sampleRate,
          });
        }
      })
    );
  }
  const { data, lost, mainVolume } = fromOlderDocument(doc, sounds);
  return {
    initial: data,
    mainVolume,
    notice:
      lost.length > 0
        ? `This project comes from the previous version, without ${lost.join(", ")}.`
        : undefined,
  };
}

/** What a first visit opens: the song the site's hero plays, every part of it MIDI, so Play sounds at once. A new project when it can't be read. */
async function firstProject(): Promise<Opened> {
  try {
    const response = await fetch("/demo/hero.audioui");
    const file = (await response.json()) as { doc: OlderDocument };
    const opened = await openOlder(file.doc, [], async () => null);
    return { initial: opened.initial, mainVolume: opened.mainVolume };
  } catch {
    return { initial: newProject() };
  }
}

/** The project kept in the browser, the previous version's converted, or the first visit's. */
async function openProject(): Promise<Opened> {
  const text = await loadDocument();
  if (text) {
    try {
      const document = readProject(text);
      // Each version of a sound's samples in a file of its own; before, a file by sound.
      const fileOf = (id: string) =>
        document.samples?.find((sample) => sample.id === id)?.path ?? id;
      const loaded: ProjectSample[] = [];
      const onPads = padSoundsOf(document.data.tracks);
      const { missing, sources } = await openSources(
        document.data.sources,
        async (id, count) => {
          const channels = await loadSamples(fileOf(id), count);
          if (channels) {
            loaded.push({ id, path: fileOf(id) });
          }
          return channels;
        },
        // A long sound stays in its file, drawn from its leaves (CLP-025); a pad plays from memory.
        async ({ channels, frames, id, rate }) => {
          if (onPads.has(id) || !keepsInFile(channels, frames, rate)) {
            return null;
          }
          const file = fileOf(id);
          let kept = await loadKept(file, channels, frames);
          if (!kept) {
            // Kept before its leaves were: they are made once, from its samples.
            const samples = await loadSamples(file, channels);
            if (!samples) {
              return null;
            }
            kept = keptOf(samples);
            await saveLeaves(file, kept.leaves);
          }
          loaded.push({ id, path: file });
          return kept;
        }
      );
      return {
        initial: { ...document.data, sources },
        mainVolume: document.main.volume,
        notice:
          missing.length > 0
            ? `These sounds are gone and play silence: ${missing.join(", ")}.`
            : undefined,
        storedNames: document.names,
        storedSounds: loaded,
      };
    } catch (error) {
      return {
        initial: newProject(),
        notice: `The kept project could not be opened, so a new one is: ${message(error)}`,
      };
    }
  }
  const older = await loadOlderProject();
  if (older) {
    try {
      return await openOlder(
        older.doc as OlderDocument,
        older.recordings,
        loadOlderRecording
      );
    } catch (error) {
      return {
        initial: newProject(),
        notice: `The previous version's project could not be opened, so a new one is: ${message(error)}`,
      };
    }
  }
  return firstProject();
}

function Home() {
  // Opened in the browser: the workstation hears and draws on the page, never on the server.
  const [project, setProject] = useState<(Opened & { opened: number }) | null>(
    null
  );
  useEffect(() => {
    // The folder of the disk the kept project belongs to, if it was saved to one.
    // The latency kept, before anything makes the page's audio context.
    configureAudio();
    Promise.all([openProject(), recallFolder()]).then(([opened, folder]) =>
      setProject({ ...opened, folder, opened: 0 })
    );
  }, []);
  // Another project takes the place of this one: a new workstation, from its own state.
  const show = useCallback((opened: OpenedProject) => {
    // The windows were those of its devices.
    saveView({ deviceWindows: {} });
    setProject((current) => ({
      ...opened,
      opened: (current?.opened ?? 0) + 1,
    }));
  }, []);
  // The notice of the project being read, if one is. The last project asked for is the one shown: another asked for leaves it.
  const reading = useRef<number | string | null>(null);
  const leave = useCallback(() => {
    if (reading.current !== null) {
      toast.dismiss(reading.current);
      reading.current = null;
    }
  }, []);
  const open = useCallback(
    async (name: string, read: () => Promise<OpenedProject>) => {
      leave();
      const told = toast.loading(`Opening ${name}…`);
      reading.current = told;
      try {
        const opened = await read();
        if (reading.current === told) {
          leave();
          show(opened);
        }
      } catch (error) {
        if (reading.current === told) {
          leave();
          toast(`${name} could not be opened: ${message(error)}`);
        }
      }
    },
    [leave, show]
  );
  // Told once the workstation, and the toaster in it, shows.
  const notice = project?.notice;
  useEffect(() => {
    if (notice) {
      toast(notice);
    }
  }, [notice]);
  // A new project, once what was kept of this one is let go.
  const renew = useCallback(() => {
    leave();
    clearProject().then(() => show({ initial: newProject() }));
  }, [leave, show]);
  if (!project) {
    return (
      <main className="flex h-svh items-center justify-center text-muted-foreground text-sm">
        Opening the project…
      </main>
    );
  }
  return (
    // Every knob of the workstation turns by a drag up and down.
    <Knob.Provider dragMode="vertical">
      <Daw
        folder={project.folder}
        initial={project.initial}
        key={project.opened}
        mainVolume={project.mainVolume}
        names={project.names}
        onNew={renew}
        onOpen={open}
        storedNames={project.storedNames}
        storedSounds={project.storedSounds}
      />
      <SmallScreenNotice />
    </Knob.Provider>
  );
}
