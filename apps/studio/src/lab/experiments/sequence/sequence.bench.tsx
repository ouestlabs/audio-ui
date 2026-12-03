import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sequencer } from "@/components/audio-ui/sequencer/react";
import { getAgent } from "@/lab/agent/bridge";
import { Mounted } from "@/lab/experiments/mounted";
import { Result } from "@/lab/experiments/result";
import { BEAT, PATTERN } from "@/lab/experiments/sequence/sequence.model";
import type { BenchProps } from "@/lab/types";
import { useSequence } from "@/models/react";
import { createSequence, type Sequence } from "@/models/sequence";

/** The pattern as a Sequencer. */
function Views({ sequence }: { sequence: Sequence }) {
  const { sequencer } = useSequence(sequence);
  return (
    <div className="w-96">
      <Sequencer {...sequencer} beatEvery={4} />
    </div>
  );
}

/** The same pattern as `audio-ui-sequencer`, made in the browser only. */
function WebViews({ sequence }: { sequence: Sequence }) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/sequence/sequence.web").then(
      ({ mountSequenceElements }) => {
        if (!(gone || !into.current)) {
          ({ remove } = mountSequenceElements(into.current, sequence));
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
 * A step sequence and its grid, and how many steps it holds. The agent adds,
 * moves and removes steps on the sequence, in bars and row names, so it does
 * with the grid gone too.
 */
export function SequenceBench({ confirm, onChange, settings }: BenchProps) {
  const sequence = useMemo(
    () => createSequence(PATTERN, { confirm, items: BEAT }),
    [confirm]
  );
  const [told, setTold] = useState(String(BEAT.length));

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

  const mountVue = useCallback(
    async (into: Element) => {
      const { mountSequenceVue } = await import(
        "@/lab/experiments/sequence/sequence.vue"
      );
      return mountSequenceVue(into, sequence);
    },
    [sequence]
  );

  let views = <Views sequence={sequence} />;
  if (settings.offscreen) {
    views = (
      <p className="text-muted-foreground text-sm">
        No view: the pattern is still there for the agent.
      </p>
    );
  } else if (settings.vue) {
    views = <Mounted mount={mountVue} />;
  } else if (settings.web) {
    views = <WebViews sequence={sequence} />;
  }
  return (
    <div className="flex flex-col items-center gap-10">
      {views}
      <Result label="Steps" value={told} />
    </div>
  );
}
