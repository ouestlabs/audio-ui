import { useCallback, useState } from "react";
import { toast } from "sonner";
import { type RenderModels, renderArrangement } from "@/lib/arrangement-player";
import type { ArrangementSession } from "@/lib/arrangement-session";
import {
  type ExportSettings,
  exportRange,
  finishedChannels,
  loudnessSaid,
} from "@/lib/daw/export";
import { downloadFile, encodeAudio } from "@/lib/engine/files";
import { webAudio } from "@/lib/web-audio";

/** Something that hears a node: a meter's levels, or a recorder's tap. */
interface Listener {
  listen: (node: AudioNode) => () => void;
}

/**
 * The main output as the player hands it out, to several at once, such as
 * the mixer's meter. What `add` gives stops that one alone.
 */
export function createMainOutput() {
  let node: AudioNode | undefined;
  const heard = new Map<Listener, (() => void) | undefined>();
  return {
    add: (listener: Listener) => {
      heard.set(listener, node ? listener.listen(node) : undefined);
      return () => {
        heard.get(listener)?.();
        heard.delete(listener);
      };
    },
    listen: (next: AudioNode) => {
      node = next;
      for (const listener of heard.keys()) {
        heard.set(listener, listener.listen(next));
      }
      return () => {
        node = undefined;
        for (const [listener, stop] of heard) {
          stop?.();
          heard.set(listener, undefined);
        }
      };
    },
  };
}

export type MainOutput = ReturnType<typeof createMainOutput>;

/** The stretch of time selected, in beats: nothing when it is the insert marker alone. */
function selectedSpan({ selected }: ArrangementSession) {
  const [from, to] = selected.get().range ?? [0, 0];
  return { from, to };
}

/** A rate a render runs at when the page has no context yet. */
const RATE = 48_000;

/**
 * Exports the song (EXP-001 to EXP-010): its range rendered faster than it
 * plays through what playback plays it with (EXP-006), the loop and the
 * metronome left out; normalized and dithered as asked (EXP-004, EXP-005),
 * encoded as asked (EXP-003) and downloaded as `<name>.<format>`. A toast
 * says how far it is and cancels it (EXP-008), then how loud the file came
 * out (EXP-010).
 */
export function useExport({
  models,
  name,
  session,
}: {
  /** What the render plays: the player's models. */
  models: RenderModels;
  name: string;
  session: ArrangementSession;
}) {
  const [exporting, setExporting] = useState(false);
  const start = useCallback(
    async (settings: ExportSettings) => {
      if (exporting) {
        return;
      }
      const rate = webAudio.getContext()?.sampleRate ?? RATE;
      const span = exportRange(
        session.sequence.get(),
        session.meter.length(),
        selectedSpan(session)
      );
      const stop = new AbortController();
      const told = toast.loading("Exporting…", {
        action: {
          label: "Cancel",
          // The notice stays, to say the export is canceled: a press on its button takes it away otherwise.
          onClick: (event) => {
            event.preventDefault();
            stop.abort();
          },
        },
        duration: Number.POSITIVE_INFINITY,
      });
      // Once it is over, its notice has nothing left to cancel, and goes as any other.
      const over = { action: undefined, duration: undefined, id: told };
      setExporting(true);
      try {
        const rendered = await renderArrangement(models, {
          from: span.start,
          onProgress: (done) =>
            toast.loading(`Exporting… ${Math.round(done * 100)}%`, {
              id: told,
            }),
          rate,
          signal: stop.signal,
          to: span.end,
        });
        toast.loading("Encoding…", { id: told });
        const channels = finishedChannels(rendered, rate, settings);
        const file = await encodeAudio(channels, {
          ...settings,
          // Canceled, it stops at the next chunk.
          onProgress: () => stop.signal.throwIfAborted(),
          sampleRate: rate,
        });
        stop.signal.throwIfAborted();
        downloadFile(file, `${name}.${settings.format}`);
        toast.success(`Exported ${name}.${settings.format}.`, {
          ...over,
          description: loudnessSaid(channels, rate),
        });
      } catch (error) {
        toast(
          stop.signal.aborted
            ? "Export canceled."
            : `The export failed: ${error instanceof Error ? error.message : String(error)}`,
          over
        );
      } finally {
        setExporting(false);
      }
    },
    [exporting, models, name, session]
  );
  return { exporting, start };
}
