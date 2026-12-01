import { useCallback, useState } from "react";
import { RockerSwitch } from "@/components/audio-ui/rocker-switch";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

/** A power rocker, and the last state the app was told. */
export function RockerSwitchBench({ confirm, onChange, settings }: BenchProps) {
  const [told, setTold] = useState("Nothing yet");
  const changed = useCallback(
    (checked: boolean, details: BenchChange) => {
      if (onChange(details)) {
        setTold(checked ? "On" : "Off");
      }
    },
    [onChange]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="flex" data-agent-confirm={confirm}>
        <RockerSwitch
          aria-label="Power"
          defaultChecked
          disabled={settings.disabled}
          onCheckedChange={changed}
          orientation={settings.horizontal ? "horizontal" : "vertical"}
          size={settings.sm ? "sm" : "default"}
        />
      </div>
      <Result label="Last change" value={told} />
    </div>
  );
}
