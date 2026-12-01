import { Lcd } from "@/components/audio-ui/lcd";
import type { BenchProps } from "@/lab/types";

/** A synth's screen with the preset's name under its caption. */
export function PresetScreenBench({ settings }: BenchProps) {
  return (
    <Lcd
      label="Preset"
      live={settings.live}
      size={settings.sm ? "sm" : "default"}
    >
      012 Warm Pad
    </Lcd>
  );
}
