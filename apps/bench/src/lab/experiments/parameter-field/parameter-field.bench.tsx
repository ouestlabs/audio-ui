import { useCallback, useState } from "react";
import { ParameterField } from "@/components/audio-ui/parameter-field";
import { Result } from "@/lab/experiments/result";
import type { BenchProps } from "@/lab/types";

/**
 * A gain typed, scrubbed or stepped, and the last value the app was told. Its
 * callback gives the value alone, so `onChange` has nothing to call here.
 */
export function ParameterFieldBench({ confirm, settings }: BenchProps) {
  const [told, setTold] = useState("Nothing yet");
  const changed = useCallback((value: number) => {
    setTold(`Gain ${value} dB`);
  }, []);
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="w-48" data-agent-confirm={confirm}>
        <ParameterField
          defaultValue={-6}
          disabled={settings.disabled}
          label="Gain"
          max={24}
          min={-36}
          onValueChange={changed}
          precision={1}
          size={settings.sm ? "sm" : "default"}
          step={0.1}
          steppers={settings.steppers}
          unit="dB"
        />
      </div>
      <Result label="Last change" value={told} />
    </div>
  );
}
