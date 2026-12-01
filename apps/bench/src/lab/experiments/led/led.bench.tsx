import { Led } from "@/components/audio-ui/led";
import type { BenchProps } from "@/lab/types";

/** A recording light. */
export function RecordLightBench({ settings }: BenchProps) {
  return (
    <Led
      blink={settings.blink}
      label="Recording"
      on={!settings.off}
      tone="destructive"
    />
  );
}
