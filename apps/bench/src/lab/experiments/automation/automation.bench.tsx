import { useEffect, useMemo, useRef, useState } from "react";
import { Envelope } from "@/components/audio-ui/envelope";
import { getAgent } from "@/lab/agent/bridge";
import {
  AUTOMATION,
  SWEEP,
} from "@/lab/experiments/automation/automation.model";
import { Result } from "@/lab/experiments/result";
import type { BenchProps } from "@/lab/types";
import { useSequence } from "@/models/react";
import { createSequence, type Sequence } from "@/models/sequence";

/** The automation in an envelope. */
function Views({ sequence }: { sequence: Sequence }) {
  const { envelope } = useSequence(sequence);
  return (
    <div className="h-40 w-80" data-agent-hidden>
      <Envelope {...envelope} />
    </div>
  );
}

/** The automation as `audio-ui-envelope`, made in the browser only. */
function WebViews({ sequence }: { sequence: Sequence }) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/automation/automation.web").then(
      ({ mountAutomationElements }) => {
        if (!(gone || !into.current)) {
          ({ remove } = mountAutomationElements(into.current, sequence));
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
 * Automation points of a cutoff in an envelope, and how many there are. The
 * agent adds and moves points in bars and Hz, the same Sequence a piano roll
 * edits as notes, with the envelope gone too.
 */
export function AutomationBench({ confirm, onChange, settings }: BenchProps) {
  const sequence = useMemo(
    () => createSequence(AUTOMATION, { confirm, items: SWEEP }),
    [confirm]
  );
  const [told, setTold] = useState(String(SWEEP.length));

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
        No view: the automation is still there for the agent.
      </p>
    );
  } else if (settings.web) {
    views = <WebViews sequence={sequence} />;
  }
  return (
    <div className="flex flex-col items-center gap-10">
      {views}
      <Result label="Points" value={told} />
    </div>
  );
}
