import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type {
  ArrangementData,
  ArrangementSession,
} from "@/lib/arrangement-session";
import type { SoundNames } from "@/lib/clip-editor";
import {
  mayWrite,
  openFolder,
  pickFolder,
  rememberFolder,
  saveToFolder,
} from "@/lib/daw/folder";
import type { Parameter } from "@/lib/models/parameter";
import { webAudio } from "@/lib/web-audio";

/** A project opened in the place of the one shown: what the workstation is made anew from. */
export interface OpenedProject {
  /** The folder of the disk it belongs to, when it has one. */
  folder?: FileSystemDirectoryHandle | null;
  initial: ArrangementData;
  mainVolume?: number;
  /** The sounds the edits of its sounds open by name, in memory. */
  names?: SoundNames;
  /** What the reader is told once it shows: what it lacks, as it was opened. */
  notice?: string;
}

/** Opens the project `read` brings in the place of the one shown, `name` said while it is read. */
export type OpenProject = (
  name: string,
  read: () => Promise<OpenedProject>
) => void;

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** What an opened folder lacks, said: its sounds whose files are gone, and what the previous version had. */
function noticeOf({ lost, missing }: { lost: string[]; missing: string[] }) {
  const parts = [
    missing.length > 0
      ? `These sounds are gone and play silence: ${missing.join(", ")}.`
      : "",
    lost.length > 0
      ? `This project comes from the previous version, without ${lost.join(", ")}.`
      : "",
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : undefined;
}

/**
 * The project's folder of the disk (PRJ-006, PRJ-007): Save writes the
 * project to it, or asks for one; Save as asks for another; Open reads a
 * project folder into a workstation of its own. Their keys are the
 * workstation's (`appShortcuts`).
 */
export function useProjectFolder({
  onOpen,
  openedIn,
  session,
  volume,
}: {
  onOpen: OpenProject;
  /** The folder the project was opened from or last saved to. */
  openedIn: FileSystemDirectoryHandle | null;
  session: ArrangementSession;
  volume: Parameter;
}) {
  const [folder, setFolder] = useState(openedIn);
  // The folder of the project shown is the one remembered: a save that ends once another project took its place changes nothing.
  useEffect(() => {
    rememberFolder(folder);
  }, [folder]);
  const writeTo = useCallback(
    async (target: FileSystemDirectoryHandle) => {
      try {
        if (!(await mayWrite(target))) {
          toast(`The browser may not write to ${target.name}.`);
          return;
        }
        await saveToFolder(
          target,
          session.data(),
          Number(volume.get()),
          (source) => session.sources.samples(source.id),
          session.editor.namedSamples
        );
        setFolder(target);
        toast(`Saved to ${target.name}.`);
      } catch (error) {
        toast(`Not saved to ${target.name}: ${message(error)}`);
      }
    },
    [session, volume]
  );
  const saveAs = useCallback(async () => {
    const picked = await pickFolder();
    if (picked) {
      await writeTo(picked);
    }
  }, [writeTo]);
  const save = useCallback(
    () => (folder ? writeTo(folder) : saveAs()),
    [folder, saveAs, writeTo]
  );
  const open = useCallback(async () => {
    const picked = await pickFolder();
    const context = webAudio.getContext();
    if (!(picked && context)) {
      return;
    }
    onOpen(picked.name, async () => {
      const opened = await openFolder(picked, context);
      return {
        folder: picked,
        initial: opened.data,
        mainVolume: opened.mainVolume,
        names: opened.names,
        notice: noticeOf(opened),
      };
    });
  }, [onOpen]);
  return { folder, open, save, saveAs };
}
