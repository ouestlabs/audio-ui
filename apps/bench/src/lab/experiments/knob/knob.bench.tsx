import { useCallback, useState } from "react";
import { Knob } from "@/components/audio-ui/knob";
import { MARKS } from "@/lab/experiments/knob/knob.code";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

const formatHz = (value: number) =>
  value >= 1000
    ? `${(value / 1000).toFixed(1)} kHz`
    : `${Math.round(value)} Hz`;

/** A filter's cutoff knob, and the last value the app was told. */
export function KnobBench({ confirm, onChange, settings }: BenchProps) {
  const [told, setTold] = useState("Nothing yet");

  const changed = useCallback(
    (value: number, details: BenchChange) => {
      if (onChange(details)) {
        setTold(`Cutoff ${formatHz(value)}`);
      }
    },
    [onChange]
  );
  return (
    <div className="flex w-72 flex-col gap-10">
      <div
        className="flex flex-col items-center gap-3 self-center"
        data-agent-confirm={confirm}
      >
        <Knob
          aria-label="Cutoff"
          defaultValue={1000}
          disabled={settings.disabled}
          editableValue={settings.editable}
          formatValue={formatHz}
          marks={settings.marks ? MARKS : undefined}
          max={20_000}
          min={20}
          onValueChange={changed}
          scale={settings.log ? "log" : "linear"}
          size="lg"
          step={settings.coarse ? 100 : 1}
          valueLabel="always"
        />
        <span aria-hidden className="font-medium text-sm">
          Cutoff
        </span>
      </div>
      <Result label="Last change" value={told} />
    </div>
  );
}
