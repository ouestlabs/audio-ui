import { useCallback, useState } from "react";
import {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollStrip,
  PianoRollViewport,
} from "@/components/audio-ui/piano-roll";
import type { Note } from "@/components/audio-ui/piano-roll/core";
import { Timeline } from "@/components/audio-ui/timeline";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

const NOTES: Note[] = [
  { id: "a", length: 2, pitch: 64, start: 0, velocity: 0.8 },
  { id: "b", length: 1, pitch: 67, start: 4, velocity: 0.6 },
];

/** A short melody in a piano roll, and how many notes the app holds. */
export function PianoRollBench({ confirm, onChange, settings }: BenchProps) {
  const [notes, setNotes] = useState(NOTES);

  const changed = useCallback(
    (next: Note[], details: BenchChange) => {
      if (onChange(details)) {
        setNotes(next);
      }
    },
    [onChange]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="h-72 w-[32rem]" data-agent-confirm={confirm}>
        <Timeline duration={16} snapStep={1}>
          <PianoRoll
            className="h-full"
            disabled={settings.disabled}
            maxPitch={72}
            minPitch={60}
            onValueChange={changed}
            value={notes}
          >
            <PianoRollViewport>
              <PianoRollStrip className="flex-1" lead={<PianoRollKeys />}>
                <PianoRollGrid aria-label="Notes" gridStep={1} />
              </PianoRollStrip>
            </PianoRollViewport>
          </PianoRoll>
        </Timeline>
      </div>
      <Result label="Note count" value={String(notes.length)} />
    </div>
  );
}
