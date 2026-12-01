import { useEffect, useMemo, useRef, useState } from "react";
import {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollStrip,
  PianoRollViewport,
} from "@/components/audio-ui/piano-roll";
import { Timeline } from "@/components/audio-ui/timeline";
import { getAgent } from "@/lab/agent/bridge";
import { MELODY, PHRASE } from "@/lab/experiments/melody/melody.model";
import { Result } from "@/lab/experiments/result";
import type { BenchProps } from "@/lab/types";
import { useSequence } from "@/models/react";
import { createSequence, type Sequence } from "@/models/sequence";

/** The melody in a piano roll, inside the timeline of its length and grid. */
function Views({ sequence }: { sequence: Sequence }) {
  const { pianoRoll, timeline } = useSequence(sequence);
  return (
    <div className="h-72 w-[32rem]" data-agent-hidden>
      <Timeline {...timeline}>
        <PianoRoll {...pianoRoll} className="h-full">
          <PianoRollViewport>
            <PianoRollStrip className="flex-1" lead={<PianoRollKeys />}>
              <PianoRollGrid aria-label="Notes" gridStep={1} />
            </PianoRollStrip>
          </PianoRollViewport>
        </PianoRoll>
      </Timeline>
    </div>
  );
}

/** The melody as `audio-ui-piano-roll`, made in the browser only. */
function WebViews({ sequence }: { sequence: Sequence }) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/melody/melody.web").then(
      ({ mountMelodyElements }) => {
        if (!(gone || !into.current)) {
          ({ remove } = mountMelodyElements(into.current, sequence));
        }
      }
    );
    return () => {
      gone = true;
      remove?.();
    };
  }, [sequence]);
  return <div ref={into} />;
}

/**
 * A note sequence in a piano roll, and how many notes it holds. The agent
 * writes, moves and selects notes by name and in bars, the same Sequence a
 * step grid edits, with the roll gone too.
 */
export function MelodyBench({ confirm, onChange, settings }: BenchProps) {
  const sequence = useMemo(
    () => createSequence(MELODY, { confirm, items: PHRASE }),
    [confirm]
  );
  const [told, setTold] = useState(String(PHRASE.length));

  useEffect(() => {
    const stops = [
      getAgent().register(sequence),
      sequence.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
      sequence.subscribe((change) => {
        if (change.type === "commit") {
          setTold(`${sequence.get().length}, by ${change.source}`);
        }
      }),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [onChange, sequence]);

  let views = <Views sequence={sequence} />;
  if (settings.offscreen) {
    views = (
      <p className="text-muted-foreground text-sm">
        No view: the melody is still there for the agent.
      </p>
    );
  } else if (settings.web) {
    views = <WebViews sequence={sequence} />;
  }
  return (
    <div className="flex flex-col items-center gap-10">
      {views}
      <Result label="Notes" value={told} />
    </div>
  );
}
