import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Knob } from "@/components/audio-ui/knob/react";
import { Daw, type DawProps } from "@/components/daw/daw";
import { SmallScreenNotice } from "@/components/daw/small-screen-notice";
import { newProject } from "@/lib/daw/project";
import { openSources, readProject } from "@/lib/daw/project-file";
import { clearProject, loadDocument, loadSamples } from "@/lib/daw/storage";

export const Route = createFileRoute("/")({
  component: Home,
});

type Opened = Pick<DawProps, "initial" | "mainVolume"> & {
  /** What the reader is told once the workstation shows: a project that could not be opened as it was. */
  notice?: string;
};

/** The project kept in the browser, its sounds' samples read back; a new project when none is kept, or it cannot be read. */
async function openProject(): Promise<Opened> {
  const text = await loadDocument();
  if (!text) {
    return { initial: newProject() };
  }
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
    };
  } catch (error) {
    return {
      initial: newProject(),
      notice: `The kept project could not be opened, so a new one is: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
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
      />
      <SmallScreenNotice />
    </Knob.Provider>
  );
}
