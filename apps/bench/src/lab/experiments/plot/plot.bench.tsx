import { useCallback, useMemo, useState } from "react";
import {
  Plot,
  PlotCurve,
  PlotGraph,
  PlotGrid,
  PlotHandle,
} from "@/components/audio-ui/plot";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

interface Band {
  x: number;
  y: number;
}

const START: Band = { x: 1000, y: 3 };
const X_TICKS = { count: 4 };
const Y_TICKS = { ticks: [-12, 0, 12] };

/** A peak filter's curve with a band to drag, and the last band the app was told. */
export function PlotBench({ confirm, onChange, settings }: BenchProps) {
  const [band, setBand] = useState<Band>(START);
  const [told, setTold] = useState("Nothing yet");

  const response = useMemo(
    () => (hz: number) =>
      band.y * Math.exp(-((Math.log2(hz / band.x) * 1.2) ** 2)),
    [band]
  );
  const changed = useCallback(
    (value: Band, details: BenchChange) => {
      if (onChange(details)) {
        setBand(value);
        setTold(`${Math.round(value.x)} Hz, ${value.y.toFixed(1)} dB`);
      }
    },
    [onChange]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="h-56 w-96" data-agent-confirm={confirm}>
        <Plot
          aria-label="Equalizer"
          disabled={settings.disabled}
          maxX={20_000}
          maxY={18}
          minX={20}
          minY={-18}
          scaleX="log"
        >
          <PlotGrid x={X_TICKS} y={Y_TICKS} />
          <PlotGraph>
            <PlotCurve fn={response} />
          </PlotGraph>
          <PlotHandle
            aria-label="Band 1"
            onValueChange={changed}
            value={band}
          />
        </Plot>
      </div>
      <Result label="Last change" value={told} />
    </div>
  );
}
