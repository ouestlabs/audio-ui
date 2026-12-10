import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Knob } from "@/components/audio-ui/knob/react";
import { Daw, type DawProps } from "@/components/daw/daw";
import { SmallScreenNotice } from "@/components/daw/small-screen-notice";
import {
  fromOlderDocument,
  type OlderDocument,
  type OlderSound,
} from "@/lib/daw/older-project";
import { newProject } from "@/lib/daw/project";
import { openSources, readProject } from "@/lib/daw/project-file";
import {
  clearProject,
  loadDocument,
  loadOlderProject,
  loadOlderRecording,
  loadSamples,
} from "@/lib/daw/storage";
import { decodeAudioChannels } from "@/lib/engine/files";
import { webAudio } from "@/lib/web-audio";

export const Route = createFileRoute("/")({
  component: Home,
});

type Opened = Pick<DawProps, "initial" | "mainVolume" | "storedSounds"> & {
  /** What the reader is told once the workstation shows: a project that could not be opened as it was. */
  notice?: string;
};

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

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
      const { missing, sources } = await openSources(
        document.data.sources,
        loadSamples
      );
      return {
        initial: { ...document.data, sources },
        mainVolume: document.main.volume,
        notice:
          missing.length > 0
            ? `These sounds are gone and play silence: ${missing.join(", ")}.`
            : undefined,
        storedSounds: sources
          .filter((source) => source.kind === "audio")
          .map((source) => source.id),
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
    openProject().then((opened) => setProject({ ...opened, opened: 0 }));
  }, []);
  // Told once the workstation, and the toaster in it, shows.
  const notice = project?.notice;
  useEffect(() => {
    if (notice) {
      toast(notice);
    }
  }, [notice]);
  // A new project takes the place of this one, and of what was kept of it: a new workstation, from its own state.
  const renew = useCallback(() => {
    clearProject().then(() =>
      setProject((current) => ({
        initial: newProject(),
        opened: (current?.opened ?? 0) + 1,
      }))
    );
  }, []);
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
        initial={project.initial}
        key={project.opened}
        mainVolume={project.mainVolume}
        onNew={renew}
        storedSounds={project.storedSounds}
      />
      <SmallScreenNotice />
    </Knob.Provider>
  );
}
