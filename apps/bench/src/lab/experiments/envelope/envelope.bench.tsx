import { useCallback, useState } from "react";
import { Envelope } from "@/components/audio-ui/envelope";
import { SHAPE } from "@/lab/experiments/envelope/envelope.code";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

/** An amplitude envelope, and how many points the app holds. */
export function EnvelopeBench({ confirm, onChange, settings }: BenchProps) {
  const [points, setPoints] = useState(SHAPE.length);

  const changed = useCallback(
    (next: { x: number; y: number }[], details: BenchChange) => {
      if (onChange(details)) {
        setPoints(next.length);
      }
    },
    [onChange]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="h-40 w-80" data-agent-confirm={confirm}>
        <Envelope
          aria-label="Amp"
          defaultValue={SHAPE}
          disabled={settings.disabled}
          maxPoints={settings.locked ? 4 : undefined}
          onValueChange={changed}
        />
      </div>
      <Result label="Points" value={String(points)} />
    </div>
  );
}
