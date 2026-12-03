import "@/components/audio-ui/plot/web";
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

/** An element with its attributes and children, as a page writes it. */
function tag(
  name: string,
  attributes: Record<string, string> = {},
  children: Element[] = []
) {
  const element = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  element.append(...children);
  return element;
}

/**
 * The plot as `audio-ui-plot`, bound to the two parameters as the React one
 * is: the curve follows both, one handle carries both, a drag is one gesture
 * of both, and either guard's refusal cancels the point. Returns the elements,
 * and how to take them away.
 */
export function mountResponseElements(
  into: Element,
  cutoff: Parameter,
  resonance: Parameter
) {
  const root = tag("audio-ui-plot", {
    "aria-label": "Filter response",
    class: plotClasses.root,
    "data-agent-hidden": "",
    "max-x": String(AXES.maxX),
    "max-y": String(AXES.maxY),
    "min-x": String(AXES.minX),
    "min-y": String(AXES.minY),
    "scale-x": '"log"',
  });
  const grid = tag("audio-ui-plot-grid", {
    class: plotClasses.grid,
    x: JSON.stringify({ ticks: [100, 1000, 10_000] }),
    y: JSON.stringify({ ticks: [-12, 0, 12, 24] }),
  });
  const area = tag("audio-ui-plot-curve", {
    class: plotClasses.area,
    "fill-to": String(AXES.minY),
    samples: "192",
  });
  const curve = tag("audio-ui-plot-curve", {
    class: plotClasses.curve,
    samples: "192",
  });
  const handle = tag(
    "audio-ui-plot-handle",
    {
      "aria-label": `${cutoff.label} and ${resonance.label}`,
      class: plotClasses.handle,
      handle: HANDLE,
    },
    [tag("span", { class: plotClasses.handleDot })]
  );
  root.append(grid, area, curve, handle);
  const show = () => {
    const frequency = Number(cutoff.get());
    const quality = Number(resonance.get());
    const fn = (at: number) => responseDb(at, frequency, quality);
    Object.assign(area, { fn });
    Object.assign(curve, { fn });
    Object.assign(handle, { value: pointOf(frequency, quality) });
  };
  show();
  into.append(root);
  const stops = [cutoff.subscribe(show), resonance.subscribe(show)];
  const onChange = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: { x: number; y: number };
    }>;
    moveFilter(cutoff, resonance, detail.value, {
      cancel: () => event.preventDefault(),
      reason: detail.reason,
      source: detail.source,
    });
    if (event.defaultPrevented) {
      show();
    }
  };
  const onCommit = () => endFilter(cutoff, resonance);
  root.addEventListener("input", onChange);
  root.addEventListener("change", onCommit);
  return {
    elements: { handle, root },
    remove: () => {
      for (const stop of stops) {
        stop();
      }
      root.removeEventListener("input", onChange);
      root.removeEventListener("change", onCommit);
      root.remove();
    },
  };
}
