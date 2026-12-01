import { useCallback, useState } from "react";
import { Pad, PadItem } from "@/components/audio-ui/pad";
import { PADS } from "@/lab/experiments/pad/pad.code";
import { Result } from "@/lab/experiments/result";
import type { BenchProps } from "@/lab/types";

const LIT = ["kick"];

const labelOf = (value: string) =>
  PADS.find((pad) => pad.value === value)?.label ?? value;

/** Four drum pads, and the last strike the app was told. */
export function PadBench({ confirm, onChange, settings }: BenchProps) {
  const [told, setTold] = useState("Nothing yet");

  const strike = useCallback(
    (
      value: string,
      details: { cancel: () => void; source?: string; velocity: number }
    ) => {
      if (onChange(details)) {
        setTold(`${labelOf(value)} at ${Math.round(details.velocity * 100)} %`);
      }
    },
    [onChange]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="w-72" data-agent-confirm={confirm}>
        <Pad
          activePads={settings.lit ? LIT : undefined}
          aria-label="Drums"
          columns={settings.row ? 4 : 2}
          disabled={settings.disabled}
          onPadOn={strike}
        >
          {PADS.map((pad) => (
            <PadItem key={pad.value} value={pad.value}>
              {pad.label}
            </PadItem>
          ))}
        </Pad>
      </div>
      <Result label="Last strike" value={told} />
    </div>
  );
}
