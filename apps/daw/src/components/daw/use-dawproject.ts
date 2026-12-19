import { useCallback } from "react";
import { toast } from "sonner";
import type { ArrangementSession } from "@/lib/arrangement-session";
import { exportDawproject, importDawproject } from "@/lib/daw/dawproject";
import { rememberFolder } from "@/lib/daw/folder";
import { downloadFile } from "@/lib/engine/files";
import type { Parameter } from "@/lib/models/parameter";
import { webAudio } from "@/lib/web-audio";
import type { OpenedProject } from "./use-project-folder";

/** What a report of the format says was left out, in a sentence. */
const leftOut = (report: readonly string[]) =>
  report.length > 0 ? ` Left out: ${report.join("; ")}.` : "";

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/**
 * The project in and out of DAWproject (PRJ-008): exported as a
 * `.dawproject` file named `name`, its sounds in it; imported in this
 * project's place, belonging to no folder, as a new project does. Each says
 * what the format left out.
 */
export function useDawproject({
  name,
  onOpen,
  session,
  volume,
}: {
  name: string;
  onOpen: (opened: OpenedProject) => void;
  session: ArrangementSession;
  volume: Parameter;
}) {
  const exportProject = useCallback(async () => {
    try {
      const { file, report } = await exportDawproject(
        session.data(),
        Number(volume.get()),
        (source) => session.sources.samples(source.id)
      );
      downloadFile(file, `${name}.dawproject`);
      toast(`Exported ${name}.dawproject.${leftOut(report)}`);
    } catch (error) {
      toast(`The project could not be exported: ${message(error)}`);
    }
  }, [name, session, volume]);
  const importProject = useCallback(
    async (file: File) => {
      const context = webAudio.getContext();
      if (!context) {
        return;
      }
      try {
        const { data, mainVolume, report } = await importDawproject(
          file,
          context
        );
        // It belongs to no folder: the first save asks for one.
        await rememberFolder(null);
        onOpen({
          folder: null,
          initial: data,
          mainVolume,
          notice: `Opened ${file.name}.${leftOut(report)}`,
        });
      } catch (error) {
        toast(`${file.name} could not be opened: ${message(error)}`);
      }
    },
    [onOpen]
  );
  return { exportProject, importProject };
}
