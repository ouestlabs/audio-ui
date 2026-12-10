import { useCallback, useState } from "react";
import { toast } from "sonner";
import type { ArrangementSession } from "@/lib/arrangement-session";
import {
  assembleTake,
  type ExportSettings,
  exportRange,
} from "@/lib/daw/export";
import { downloadFile, encodeAudio } from "@/lib/engine/files";
import { createInputRecorder } from "@/lib/input-recorder";
import { timeMapOf } from "@/lib/models/arrangement/playback";
import { webAudio } from "@/lib/web-audio";

/** Something that hears a node: a meter's levels, or a recorder's tap. */
interface Listener {
  listen: (node: AudioNode) => () => void;
}

/** How often the export says how far it is, in ms. */
const PROGRESS_EVERY = 250;

/**
 * The main output as the player hands it out, to several at once: the
 * mixer's meter, and an export's recorder while it runs. What `add` gives
 * stops that one alone.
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

/**
 * Exports the song in real time (EXP-001, EXP-002, EXP-008): from the start
 * of its range the transport plays it through, and the main output after its
 * volume is recorded until the range ends, then encoded as asked (EXP-003) and
 * downloaded as `<name>.<format>`. What is written is what plays (EXP-006).
 * The loop and the metronome rest while it runs; a toast says how far it is,
 * and cancels it.
 */
export function useExport({
  main,
  name,
  session,
}: {
  main: MainOutput;
  name: string;
  session: ArrangementSession;
}) {
  const [exporting, setExporting] = useState(false);
  const start = useCallback(
    async (settings: ExportSettings) => {
      const context = webAudio.getContext();
      if (!context || exporting) {
        return;
      }
      await webAudio.resume();
      const recorder = await createInputRecorder(context);
      if (!recorder) {
        toast("This browser cannot record its own output.");
        return;
      }
      const { transport } = session;
      const span = exportRange(
        session.sequence.get(),
        session.meter.length(),
        selectedSpan(session)
      );
      const time = timeMapOf(transport.state().bpm, session.meter.get().tempi);
      const frames = Math.round(
        (time.seconds(span.end) - time.seconds(span.start)) * context.sampleRate
      );
      const { loop, metronome } = transport.state();
      let canceled = false;
      const told = toast.loading("Exporting…", {
        action: {
          label: "Cancel",
          onClick: () => {
            canceled = true;
          },
        },
        duration: Number.POSITIVE_INFINITY,
      });
      setExporting(true);
      const untap = main.add({
        listen: (node) => {
          node.connect(recorder.input);
          return () => node.disconnect(recorder.input);
        },
      });
      transport.stop();
      transport.loop(false);
      transport.metronome(false);
      transport.seek(span.start);
      recorder.start();
      transport.play();
      await new Promise<void>((resolve) => {
        const timer = setInterval(() => {
          const at = transport.beat();
          const done = (at - span.start) / (span.end - span.start);
          toast.loading(`Exporting… ${Math.round(done * 100)}%`, { id: told });
          if (canceled || at >= span.end || !transport.state().playing) {
            clearInterval(timer);
            resolve();
          }
        }, PROGRESS_EVERY);
      });
      transport.stop();
      const blocks = await recorder.stop();
      untap();
      recorder.dispose();
      if (loop.on) {
        transport.loop(loop.start, loop.end);
      }
      transport.metronome(metronome);
      setExporting(false);
      if (canceled) {
        toast("Export canceled.", { id: told });
        return;
      }
      toast.loading("Encoding…", { id: told });
      const file = await encodeAudio(assembleTake(blocks, frames), {
        ...settings,
        sampleRate: context.sampleRate,
      });
      downloadFile(file, `${name}.${settings.format}`);
      toast.success(`Exported ${name}.${settings.format}.`, { id: told });
    },
    [exporting, main, name, session]
  );
  return { exporting, start };
}
