import { useEffect, useState } from "react";
import { MonitorField } from "@/registry/bases/audio-ui/elements/monitor-field";
import { createSource } from "@/registry/primitives/primitive";

/** A load, in percent. */
const percent = (value: number) => `${Math.round(value)}%`;

/** A level, in dB. */
const decibels = (value: number) => `${value.toFixed(1)} dB`;

export default function MonitorFieldDemo() {
  const [lfo] = useState(() => createSource(0));
  const [load] = useState(() => createSource(20));
  const [level] = useState(() => createSource(-24));
  // Readings a host would push from its engine: an LFO, the audio thread's load, a level.
  useEffect(() => {
    const started = performance.now();
    const timer = setInterval(() => {
      const seconds = (performance.now() - started) / 1000;
      lfo.set(Math.sin(seconds * Math.PI));
      load.set(
        Math.min(
          100,
          Math.max(0, load.getSnapshot() + (Math.random() - 0.5) * 8)
        )
      );
      level.set(-24 + Math.sin(seconds * 5) * 6 + Math.random() * 3);
    }, 30);
    return () => clearInterval(timer);
  }, [level, lfo, load]);
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <MonitorField label="LFO" max={1} min={-1} source={lfo} />
      <MonitorField format={percent} label="CPU" max={100} source={load} />
      <MonitorField
        format={decibels}
        label="Level"
        max={0}
        min={-60}
        size="sm"
        source={level}
      />
    </div>
  );
}
