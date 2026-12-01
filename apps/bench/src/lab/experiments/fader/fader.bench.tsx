import { useCallback, useState } from "react";
import { Fader } from "@/components/audio-ui/fader";
import { MARKS } from "@/lab/experiments/fader/fader.code";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

const formatDb = (value: number) =>
  value <= -60 ? "-∞ dB" : `${value > 0 ? "+" : ""}${value} dB`;

/** A channel's volume, and the last value the app was told. */
export function FaderBench({ confirm, onChange, settings }: BenchProps) {
  const [told, setTold] = useState("Nothing yet");

  const changed = useCallback(
    (value: number, details: BenchChange) => {
      if (onChange(details)) {
        setTold(`Volume ${formatDb(value)}`);
      }
    },
    [onChange]
  );
  return (
    <div className="flex w-72 flex-col gap-10">
      <div
        className={
          settings.horizontal
            ? "flex w-full flex-col items-center gap-3"
            : "flex h-56 flex-col items-center gap-3 self-center"
        }
        data-agent-confirm={confirm}
      >
        <div className={settings.horizontal ? "w-full" : "h-44"}>
          <Fader
            aria-label="Volume"
            defaultValue={0}
            disabled={settings.disabled}
            editableValue={settings.editable}
            formatValue={formatDb}
            marks={settings.marks ? MARKS : undefined}
            max={6}
            min={-60}
            onValueChange={changed}
            orientation={settings.horizontal ? "horizontal" : "vertical"}
            step={settings.coarse ? 6 : 1}
            valueLabel="always"
          />
        </div>
        <span aria-hidden className="font-medium text-sm">
          Volume
        </span>
      </div>
      <Result label="Last change" value={told} />
    </div>
  );
}
