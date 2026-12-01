import { useCallback, useState } from "react";
import {
  type DuckerState,
  duckerDevice,
} from "@/components/audio-ui/devices/ducker/device";
import { DuckerPanel } from "@/components/audio-ui/devices/ducker/panel";
import { Result } from "@/lab/experiments/result";
import type { BenchProps } from "@/lab/types";

/** The parameter that changed between two states, in words: `"Threshold -12 dB"`. */
function describeChange(before: DuckerState, after: DuckerState) {
  const changed = duckerDevice.parameters.find(
    ({ id }) => before[id] !== after[id]
  );
  if (changed === undefined) {
    return "Nothing yet";
  }
  const value = after[changed.id];
  if (typeof value === "boolean") {
    return `${changed.label} ${value ? "on" : "off"}`;
  }
  const unit = "unit" in changed && changed.unit ? ` ${changed.unit}` : "";
  return `${changed.label} ${Math.round(Number(value) * 10) / 10}${unit}`;
}

/**
 * The ducker's panel, with its parameters in the bench's own state. Its
 * callback gives the new state without who made the change: `BenchProps`'s
 * `onChange` has nothing to call here.
 */
export function DuckerBench({ confirm, settings }: BenchProps) {
  const [state, setState] = useState<DuckerState>(() => ({
    ...duckerDevice.defaults(),
    enabled: !settings.off,
  }));
  const [told, setTold] = useState("Nothing yet");

  const changed = useCallback(
    (next: DuckerState) => {
      setTold(describeChange(state, next));
      setState(next);
    },
    [state]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="h-104 w-80" data-agent-confirm={confirm}>
        <DuckerPanel onValueChange={changed} value={state} />
      </div>
      <Result label="Last change" value={told} />
    </div>
  );
}
