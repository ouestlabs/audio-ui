import { useEffect, useMemo, useRef } from "react";
import type { MeterFrame } from "@/components/audio-ui/meter/core";
import { Meter } from "@/components/audio-ui/meter/react";
import { createSource } from "@/components/audio-ui/source";
import { getAgent } from "@/lab/agent/bridge";
import type { BenchProps } from "@/lab/types";
import { createValueAxis } from "@/models/plane";
import { createSignal, readLevels, type Signal } from "@/models/signal";

const STILL: MeterFrame = { levels: [-9, -14], peaks: [-6, -10] };

/** The meter's range in dB: its marks are the value axis' graduations. */
const RANGE = { max: 0, min: -60 };
const MARKS = createValueAxis({ ...RANGE, unit: "dB" })
  .ticks(190, 30)
  .map((tick) => tick.value);

/** The levels as `audio-ui-meter`, made in the browser only. */
function WebViews({ master }: { master: Signal<MeterFrame> }) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/signal/signal.web").then(
      ({ mountSignalElements }) => {
        if (!(gone || !into.current)) {
          ({ remove } = mountSignalElements(into.current, master, {
            marks: MARKS,
            max: RANGE.max,
            min: RANGE.min,
          }));
        }
      }
    );
    return () => {
      gone = true;
      remove?.();
    };
  }, [master]);
  return <div className="h-48" data-agent-hidden ref={into} />;
}

/**
 * A stereo master's levels, moving as a song's would. A Meter draws them every
 * frame from the signal's source; the agent reads them in dB when it asks,
 * whether the meter is there or not.
 */
export function SignalBench({ settings }: BenchProps) {
  const master = useMemo(
    () =>
      createSignal({
        id: "master",
        kind: "levels",
        label: "Master",
        read: readLevels(),
        source: createSource<MeterFrame>(STILL),
      }),
    []
  );

  useEffect(() => getAgent().register(master), [master]);
  useEffect(() => {
    if (!settings.live) {
      return;
    }
    const source = master.source as ReturnType<typeof createSource<MeterFrame>>;
    const timer = setInterval(() => {
      const levels = source.getSnapshot().levels.map((level) => {
        const step = (Math.random() - 0.5) * 12;
        return Math.min(-3, Math.max(-40, level + step));
      });
      source.set({ levels, peaks: STILL.peaks });
    }, 120);
    return () => {
      clearInterval(timer);
    };
  }, [master, settings.live]);

  if (settings.offscreen) {
    return (
      <p className="text-muted-foreground text-sm">
        No view: the levels are still there for the agent to read.
      </p>
    );
  }
  if (settings.web) {
    return <WebViews master={master} />;
  }
  return (
    <div className="h-48" data-agent-hidden>
      <Meter
        aria-label={master.label}
        marks={MARKS}
        max={RANGE.max}
        min={RANGE.min}
        source={master.source}
      />
    </div>
  );
}
