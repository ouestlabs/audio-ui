import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Knob } from "@/components/audio-ui/knob/react";
import { Daw } from "@/components/daw/daw";
import { SmallScreenNotice } from "@/components/daw/small-screen-notice";
import type { ArrangementData } from "@/lib/arrangement-session";
import { newProject } from "@/lib/daw/project";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  // Opened in the browser: the workstation hears and draws on the page, never on the server.
  const [project, setProject] = useState<{
    data: ArrangementData;
    opened: number;
  } | null>(null);
  useEffect(() => setProject({ data: newProject(), opened: 0 }), []);
  // A new project takes the place of this one: a new workstation, from its own state.
  const renew = useCallback(
    () =>
      setProject((current) => ({
        data: newProject(),
        opened: (current?.opened ?? 0) + 1,
      })),
    []
  );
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
      <Daw initial={project.data} key={project.opened} onNew={renew} />
      <SmallScreenNotice />
    </Knob.Provider>
  );
}
