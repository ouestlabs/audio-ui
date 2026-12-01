import { useEffect, useMemo } from "react";
import {
  NeedleMeter,
  type NeedleMeterFrame,
} from "@/components/audio-ui/needle-meter";
import { createSource } from "@/components/audio-ui/primitive";
import type { BenchProps } from "@/lab/types";

const STILL: NeedleMeterFrame = { levels: [-20, -18] };

/** A VU meter on the output, its levels still or moving as a song would. */
export function OutputMeterBench({ settings }: BenchProps) {
  const source = useMemo(() => createSource<NeedleMeterFrame>(STILL), []);
  useEffect(() => {
    if (!settings.live) {
      return;
    }
    const timer = setInterval(() => {
      const levels = source
        .getSnapshot()
        .levels.map((level) =>
          Math.min(0, Math.max(-40, level + (Math.random() - 0.5) * 6))
        );
      source.set({ levels });
    }, 120);
    return () => {
      clearInterval(timer);
    };
  }, [settings.live, source]);
  return (
    <div className="w-64">
      <NeedleMeter aria-label="Output" reference={-18} source={source} />
    </div>
  );
}
