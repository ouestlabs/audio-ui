import { useCallback, useState } from "react";
import { Knob } from "@/components/audio-ui/knob";
import { MARKS } from "@/lab/experiments/knob/knob.code";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

const formatHz = (value: number) =>
  value >= 1000
    ? `${(value / 1000).toFixed(1)} kHz`
    : `${Math.round(value)} Hz`;

/** A filter's two knobs, and the last value the app was told. */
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
  const resonanceChanged = useCallback(
    (value: number, details: BenchChange) => {
      if (onChange(details)) {
        setTold(`Resonance ${value} %`);
      }
    },
    [onChange]
  );

  const shared = {
    disabled: settings.disabled,
    valueLabel: "always" as const,
  };
  return (
    <div className="flex w-72 flex-col gap-10">
      <div className="flex justify-around">
        <div
          className="flex flex-col items-center gap-3"
          data-agent-confirm={confirm}
        >
          <Knob
            {...shared}
            aria-label="Cutoff"
            defaultValue={1000}
            editableValue={settings.editable}
            formatValue={formatHz}
            marks={settings.marks ? MARKS : undefined}
            max={20_000}
            min={20}
            onValueChange={changed}
            scale={settings.log ? "log" : "linear"}
            size="lg"
            step={settings.coarse ? 100 : 1}
          />
          <span aria-hidden className="font-medium text-sm">
            Cutoff
          </span>
        </div>
        <div className="flex flex-col items-center gap-3">
          <Knob
            {...shared}
            aria-label="Resonance"
            defaultValue={25}
            onValueChange={resonanceChanged}
            size="lg"
          />
          <span aria-hidden className="font-medium text-sm">
            Resonance
          </span>
        </div>
      </div>
      <Result label="Last change" value={told} />
    </div>
  );
}
