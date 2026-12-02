import { createApp, defineComponent, h, onBeforeUnmount, ref } from "vue";
import { Plot } from "@/components/audio-ui/plot/vue";
import {
  AXES,
  endFilter,
  HANDLE,
  moveFilter,
  pointOf,
  responseDb,
} from "@/lab/experiments/xy/xy.model";
import type { Parameter } from "@/models/parameter";

/** What the plot wears: the same classes as the React one. */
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

type Details = { cancel: () => void; reason: string; source?: string };

/**
 * The plot in Vue, bound to the two parameters as the React one is: the curve
 * follows both, one handle carries both, a drag is one gesture of both, and
 * either guard's refusal cancels the point. Returns how to take it away.
 */
export function mountResponseVue(
  into: Element,
  cutoff: Parameter,
  resonance: Parameter
) {
  const app = createApp(
    defineComponent(() => {
      const values = ref({ cutoff: cutoff.get(), resonance: resonance.get() });
      const show = () => {
        values.value = { cutoff: cutoff.get(), resonance: resonance.get() };
      };
      const stops = [cutoff.subscribe(show), resonance.subscribe(show)];
      onBeforeUnmount(() => {
        for (const stop of stops) {
          stop();
        }
      });
      return () => {
        const frequency = Number(values.value.cutoff);
        const quality = Number(values.value.resonance);
        return h(
          Plot.Root,
          {
            ...AXES,
            "aria-label": "Filter response",
            class: plotClasses.root,
            "data-agent-hidden": "",
            onValueChange: (
              point: { x: number; y: number },
              details: Details
            ) => moveFilter(cutoff, resonance, point, details),
            onValueCommit: () => endFilter(cutoff, resonance),
            scaleX: "log",
          },
          {
            default: () => [
              h(Plot.Grid, {
                class: plotClasses.grid,
                x: { format: hz, ticks: [100, 1000, 10_000] },
                y: { ticks: [-12, 0, 12, 24] },
              }),
              h(Plot.Curve, {
                class: plotClasses.area,

                fillTo: AXES.minY,

                fn: (at: number) => responseDb(at, frequency, quality),

                samples: 192,
              }),

              h(Plot.Curve, {
                class: plotClasses.curve,

                fn: (at: number) => responseDb(at, frequency, quality),

                samples: 192,
              }),
              h(
                Plot.Handle,
                {
                  "aria-label": `${cutoff.label} and ${resonance.label}`,
                  class: plotClasses.handle,
                  handle: HANDLE,
                  value: pointOf(frequency, quality),
                },
                { default: () => h("span", { class: plotClasses.handleDot }) }
              ),
            ],
          }
        );
      };
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
