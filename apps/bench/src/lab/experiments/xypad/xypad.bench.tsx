import { useCallback, useState } from "react";
import { XYPad } from "@/components/audio-ui/xypad";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

const START = { x: 1000, y: 0 };

/** A filter's frequency and gain on one pad, and the last value the app was told. */
export function XYPadBench({ confirm, onChange, settings }: BenchProps) {
  const [told, setTold] = useState("Nothing yet");

  const changed = useCallback(
    (value: { x: number; y: number }, details: BenchChange) => {
      if (onChange(details)) {
        setTold(`${Math.round(value.x)} Hz, ${Math.round(value.y)} dB`);
      }
    },
    [onChange]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="size-64" data-agent-confirm={confirm}>
        <XYPad
          aria-label="Filter"
          defaultValue={START}
          disabled={settings.disabled}
          maxX={10_000}
          maxY={24}
          minX={20}
          minY={-24}
          onValueChange={changed}
          stepX={settings.coarse ? 500 : 1}
          stepY={settings.coarse ? 6 : 0.5}
        />
      </div>
      <Result label="Last change" value={told} />
    </div>
  );
}
