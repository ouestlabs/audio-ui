import { useEffect, useMemo } from "react";
import { Meter } from "@/components/audio-ui/meter";
import type { MeterFrame } from "@/components/audio-ui/meter/core";
import { createSource } from "@/components/audio-ui/primitive";
import { MARKS } from "@/lab/experiments/meter/meter.code";
import type { BenchProps } from "@/lab/types";

const STILL: MeterFrame = { levels: [-9, -14], peaks: [-6, -10] };

/** Levels that move as a song would, each step a small walk from the last. */
function useLevels(moving: boolean) {
  const source = useMemo(() => createSource<MeterFrame>(STILL), []);
  useEffect(() => {
    if (!moving) {
      return;
    }
    const timer = setInterval(() => {
      const next = source.getSnapshot().levels.map((level) => {
        const step = (Math.random() - 0.5) * 12;
        return Math.min(-3, Math.max(-40, level + step));
      });
      source.set({ levels: next, peaks: STILL.peaks });
    }, 120);
    return () => {
      clearInterval(timer);
    };
  }, [moving, source]);
  return source;
}

/** A stereo master meter: the value it shows, the peaks and the zone it warns in. */
export function MeterBench({ settings }: BenchProps) {
  const source = useLevels(settings.live);
  const level = settings.live ? { source } : { value: STILL.levels };
  return (
    <div className={settings.horizontal ? "h-10 w-64" : "h-48"}>
      <Meter
        aria-label="Master"
        marks={settings.marks ? MARKS : undefined}
        orientation={settings.horizontal ? "horizontal" : "vertical"}
        peak={settings.peaks ? STILL.peaks : undefined}
        warnThreshold={settings.warn ? -10 : undefined}
        {...level}
      />
    </div>
  );
}
