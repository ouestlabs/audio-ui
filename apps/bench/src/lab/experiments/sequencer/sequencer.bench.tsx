import { useCallback, useState } from "react";
import { Sequencer } from "@/components/audio-ui/sequencer";
import { Result } from "@/lab/experiments/result";
import { PATTERN, ROWS } from "@/lab/experiments/sequencer/sequencer.code";
import type { BenchChange, BenchProps } from "@/lab/types";

const countOn = (pattern: boolean[][]) =>
  pattern.flat().filter((on) => on).length;

/** A pattern of steps, a row per drum, and how many steps the app holds. */
export function SequencerBench({ confirm, onChange, settings }: BenchProps) {
  const [on, setOn] = useState(countOn(PATTERN));

  const changed = useCallback(
    (next: boolean[][], details: BenchChange) => {
      if (onChange(details)) {
        setOn(countOn(next));
      }
    },
    [onChange]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="w-96" data-agent-confirm={confirm}>
        <Sequencer
          aria-label="Pattern"
          beatEvery={4}
          defaultValue={PATTERN}
          disabled={settings.disabled}
          onValueChange={changed}
          rowLabels={ROWS}
          shadeByVelocity={settings.shaded}
          showVelocity={settings.velocity}
          size={settings.sm ? "sm" : "default"}
        />
      </div>
      <Result label="Steps on" value={String(on)} />
    </div>
  );
}
