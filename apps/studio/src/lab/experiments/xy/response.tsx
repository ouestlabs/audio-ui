import { useCallback, useSyncExternalStore } from "react";
import { PlotPrimitive } from "@/components/audio-ui/plot/react";
import {
  AXES,
  endFilter,
  HANDLE,
  moveFilter,
  pointOf,
  responseDb,
} from "@/lab/experiments/xy/xy.model";
import type { Parameter } from "@/models/parameter";

/** What the plot wears: the same classes in every framework. */
const plotClasses = {
  area: "[clip-path:inset(0_round_14px)] fill-primary/15 stroke-none",
  curve: "[clip-path:inset(0_round_14px)] fill-none stroke-2 stroke-primary",
  grid: "[clip-path:inset(0_round_14px)] [&_[data-axis=x][data-part=label]]:bottom-1 [&_[data-axis=x][data-part=label]]:-translate-x-1/2 [&_[data-axis=y][data-part=label]]:left-1.5 [&_[data-axis=y][data-part=label]]:-translate-y-1/2 [&_[data-part=label]]:text-[10px] [&_[data-part=label]]:text-muted-foreground [&_[data-part=line]]:stroke-foreground/10 [&_[data-part=line][data-zero]]:stroke-foreground/30",
  handle:
    "cursor-grab touch-none active:cursor-grabbing has-focus-visible:ring-3 has-focus-visible:ring-ring/50 rounded-full",
  handleDot:
    "block size-4 rounded-full border-2 border-primary bg-background shadow-xs",
  root: "relative h-48 w-80 select-none rounded-xl bg-muted/40 ring-1 ring-foreground/10",
};

/** Hz as the grid writes them. */
const hz = (value: number) =>
  value >= 1000 ? `${value / 1000}k` : String(value);

/** The filter's response on a plot: the curve follows both parameters, and one handle carries both. */
export function Response({
  cutoff,
  resonance,
}: {
  cutoff: Parameter;
  resonance: Parameter;
}) {
  const frequency = useSyncExternalStore(
    cutoff.subscribe,
    cutoff.get,
    cutoff.get
  );
  const quality = useSyncExternalStore(
    resonance.subscribe,
    resonance.get,
    resonance.get
  );
  const response = useCallback(
    (at: number) => responseDb(at, Number(frequency), Number(quality)),
    [frequency, quality]
  );
  const onValueChange = useCallback(
    (
      point: { x: number; y: number },
      details: { cancel: () => void; reason: string; source?: string }
    ) => moveFilter(cutoff, resonance, point, details),
    [cutoff, resonance]
  );
  const onValueCommit = useCallback(
    () => endFilter(cutoff, resonance),
    [cutoff, resonance]
  );
  return (
    <PlotPrimitive.Root
      {...AXES}
      aria-label="Filter response"
      className={plotClasses.root}
      data-agent-hidden=""
      onValueChange={onValueChange}
      onValueCommit={onValueCommit}
      scaleX="log"
    >
      <PlotPrimitive.Grid
        className={plotClasses.grid}
        x={{ format: hz, ticks: [100, 1000, 10_000] }}
        y={{ ticks: [-12, 0, 12, 24] }}
      />
      <PlotPrimitive.Curve
        className={plotClasses.area}
        fillTo={AXES.minY}
        fn={response}
        samples={192}
      />
      <PlotPrimitive.Curve
        className={plotClasses.curve}
        fn={response}
        samples={192}
      />
      <PlotPrimitive.Handle
        aria-label={`${cutoff.label} and ${resonance.label}`}
        className={plotClasses.handle}
        handle={HANDLE}
        value={pointOf(Number(frequency), Number(quality))}
      >
        <span className={plotClasses.handleDot} />
      </PlotPrimitive.Handle>
    </PlotPrimitive.Root>
  );
}
