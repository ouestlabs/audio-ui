import { createParts } from "@ui-sdk/web";
import {
  type EnvelopeState,
  envelope,
  viewOf,
} from "@/components/audio-ui/envelope/core";
import { cn } from "@/lib/utils";

/*
 * What the envelope wears in this framework: the same classes as `react.tsx`
 * gives its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the envelope is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the envelope's props: the React envelope
 * applies these classes, and `registry:build` writes them as plain CSS on the
 * parts for every other framework. The envelope, a frame around its plot, carries
 * `data-size`; a point's label, `data-below` when it sits under the point.
 */
export const envelopeParts = Object.freeze({
  envelope:
    "data-disabled:pointer-events-none data-disabled:opacity-50 data-disabled:cursor-not-allowed rounded-xl bg-muted/40 data-frame:border data-frame:border-transparent data-frame:bg-card data-frame:ring-1 data-frame:ring-foreground/10 transition-[color,border-color,box-shadow,opacity] duration-150 ease-out hover:bg-muted/60 data-frame:hover:bg-card data-frame:hover:ring-3 data-frame:hover:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 data-frame:has-focus-visible:border-ring data-frame:active:border-ring motion-reduce:transition-none data-blocked:animate-[envelope-shake_280ms_linear] motion-reduce:data-blocked:animate-none [&_svg[data-blocked]]:animate-[envelope-shake_280ms_linear] motion-reduce:[&_svg[data-blocked]]:animate-none group/envelope box-border w-full cursor-crosshair touch-none select-none p-3.5",
  // The plot is what the points are placed in, inside the frame's padding.
  "envelope-plot": "relative size-full",
  "envelope-graph": "size-full overflow-visible",
  // The curve takes the paint of its svg (the area its fill, the line its stroke): the Vue and Svelte adapters draw it in the current color otherwise.
  "envelope-fill":
    "fill-primary/15 stroke-none [&_polyline]:[fill:inherit] [&_polyline]:[stroke:inherit]",
  "envelope-line":
    "stroke-primary stroke-2 [stroke-linejoin:round] [&_polyline]:[stroke:inherit]",
  "envelope-segment":
    "size-3 rounded-full border border-primary bg-background shadow-xs transition-[box-shadow,opacity] hover:ring-4 hover:ring-ring/30 focus-visible:ring-3 focus-visible:ring-ring/50 data-dragging:ring-4 data-dragging:ring-ring/30 data-flat:hidden motion-reduce:transition-none group/envelope-segment cursor-ns-resize opacity-0 outline-none after:absolute after:-inset-2 pointer-coarse:opacity-100 pointer-coarse:after:-inset-4 group-focus-within/envelope:opacity-100 group-hover/envelope:opacity-100 data-dragging:opacity-100",
  "envelope-segment-value":
    "rounded-full bg-popover px-1.5 py-0.5 font-mono text-[10px] text-popover-foreground shadow-md ring-1 ring-foreground/10 -translate-x-1/2 pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden whitespace-nowrap group-data-dragging/envelope-segment:block",
  "envelope-point":
    "rounded-full border-2 border-primary bg-background shadow-xs data-selected:bg-primary transition-[box-shadow] duration-150 ease-out hover:ring-4 hover:ring-ring/30 focus-within:ring-3 focus-within:ring-ring/50 data-dragging:ring-4 data-dragging:ring-ring/30 motion-reduce:transition-none data-blocked:animate-[envelope-shake_280ms_linear] motion-reduce:data-blocked:animate-none group/envelope-point size-4 cursor-grab data-dragging:bg-primary focus-visible:bg-primary touch-none select-none outline-none after:absolute after:-inset-2 pointer-coarse:after:-inset-3.5 active:cursor-grabbing",
  // Near the top the label goes under the point, so it stays inside the page.
  "envelope-point-value":
    "rounded-full bg-popover px-1.5 py-0.5 font-mono text-[10px] text-popover-foreground shadow-md ring-1 ring-foreground/10 -translate-x-1/2 pointer-events-none absolute left-1/2 z-10 hidden whitespace-nowrap group-hover/envelope-point:block group-data-dragging/envelope-point:block group-focus-visible/envelope-point:block not-data-below:bottom-full not-data-below:mb-2 data-below:top-full data-below:mt-2",
});

/** The parts whose look changes with the envelope's `data-size`, by size. */
export const envelopeSizes = Object.freeze({
  envelope: Object.freeze({
    default: "h-48",
    lg: "h-64",
    sm: "h-32",
  }),
});

const SVG = "http://www.w3.org/2000/svg";
const DEFAULT_STROKE_WIDTH = 2;

/** The `<svg>` and `<polyline>` a drawing part holds, made on first draw. */
function polylineOf(part: Element, filled: boolean) {
  let svg = part.querySelector("svg");
  if (!svg) {
    svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute(
      "style",
      "height: 100%; inset: 0; position: absolute; width: 100%"
    );
    svg.setAttribute("viewBox", "0 0 100 100");
    part.appendChild(svg);
  }
  let line = svg.querySelector("polyline");
  if (!line) {
    line = document.createElementNS(SVG, "polyline");
    if (filled) {
      line.setAttribute("fill", "currentColor");
      line.setAttribute("stroke", "none");
    } else {
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", "currentColor");
      line.setAttribute("stroke-linecap", "round");
      line.setAttribute("stroke-linejoin", "round");
      line.setAttribute(
        "stroke-width",
        part.getAttribute("stroke-width") ?? String(DEFAULT_STROKE_WIDTH)
      );
      line.setAttribute("style", "vector-effect: non-scaling-stroke");
    }
    svg.appendChild(line);
  }
  return line;
}

const DEFAULT_GRID_STEP = 0.25;
/** The frame's room for the end points, which the grid's lines are measured from. */
const INSET = "0.875rem";
/** Above this level a point's label sits under it, not over it. */
const LABEL_FLIP_ABOVE = 0.8;

/** An element of the anatomy: its `data-slot`, and the classes the envelope gives that part. */
function piece(tag: string, slot: string, size = "default") {
  const element = document.createElement(tag);
  element.setAttribute("data-slot", slot);
  element.setAttribute(
    "class",
    cn(
      envelopeParts[slot as keyof typeof envelopeParts],
      envelopeSizes[slot as keyof typeof envelopeSizes]?.[
        size as keyof (typeof envelopeSizes)["envelope"]
      ]
    )
  );
  return element;
}

/** A line every step of `snap` across and down, as the React envelope lays its grid. */
function gridLines(el: HTMLElement) {
  const snap = JSON.parse(el.getAttribute("snap") ?? "null") as
    | number
    | { x?: number; y?: number }
    | null;
  const [x, y] =
    typeof snap === "object" && snap !== null ? [snap.x, snap.y] : [snap, snap];
  const share = (step: number | null | undefined) =>
    `calc((100% - 2 * ${INSET}) * ${step && step > 0 ? step : DEFAULT_GRID_STEP})`;
  el.style.backgroundImage =
    "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)";
  el.style.backgroundPosition = `${INSET} 0, 0 ${INSET}`;
  el.style.backgroundSize = `${share(x)} 100%, 100% ${share(y)}`;
}

/** A share of the axis as a value in the axis's own units, to three significant digits. */
function describeAxis(share: number, domain?: [number, number], unit = "") {
  const [min, max] = domain ?? [0, 100];
  const value = Number((min + share * (max - min)).toPrecision(3));
  const text = domain ? String(value) : `${Math.round(share * 100)}`;
  const suffix = domain ? unit : "%";
  return suffix === "%" ? `${text}%` : `${text} ${suffix}`.trim();
}

/** What a point reads as, from the axes the envelope was given. */
function describer(el: HTMLElement) {
  const domain = (name: string) =>
    el.hasAttribute(name)
      ? (JSON.parse(el.getAttribute(name) ?? "null") as [number, number])
      : undefined;
  const xDomain = domain("x-domain");
  const yDomain = domain("y-domain");
  const xUnit = el.getAttribute("x-unit") ?? undefined;
  const yUnit = el.getAttribute("y-unit") ?? undefined;
  return (point: { x: number; y: number }) =>
    `${describeAxis(point.x, xDomain, xUnit)} · ${describeAxis(point.y, yDomain, yUnit)}`;
}

/** A segment's bend as a signed percentage: positive holds the start of the segment, negative the end. */
const describeCurve = (curve = 0) =>
  `Curve ${curve > 0 ? "+" : ""}${Math.round(curve * 100)}%`;

/** Writes a label's text as one text node's data. */
function writeText(part: Element, text: string) {
  const node =
    part.firstChild instanceof Text
      ? part.firstChild
      : part.appendChild(document.createTextNode(""));
  if (node.data !== text) {
    node.data = text;
  }
}

/** Makes, or takes away, the elements of one kind so there are `count` of them, one for each index. */
function syncGenerated(
  plot: HTMLElement,
  tag: string,
  slot: string,
  count: number,
  label: string
) {
  const present = [...plot.children].filter(
    (child) => child.localName === tag && child.hasAttribute("data-generated")
  );
  for (let index = present.length; index < count; index += 1) {
    const element = piece(tag, slot);
    element.setAttribute("data-generated", "");
    element.setAttribute("index", String(index));
    element.setAttribute("aria-label", `${label} ${index + 1}`);
    element
      .appendChild(piece("span", `${slot}-value`))
      .setAttribute("aria-hidden", "true");
    plot.appendChild(element);
  }
  for (let index = present.length - 1; index >= count; index -= 1) {
    present[index]?.remove();
  }
  return [...plot.children].filter(
    (child) => child.localName === tag && child.hasAttribute("data-generated")
  ) as HTMLElement[];
}

/**
 * The anatomy of the React envelope, for an envelope written with none: the
 * plot inside the frame, and in it the graph with its fill and its line. The
 * points and the segments are made as the points come.
 */
function compose(el: HTMLElement) {
  if (el.querySelector('[data-slot="envelope-plot"]')) {
    return;
  }
  const plot = piece("div", "envelope-plot");
  const graph = piece("audio-ui-envelope-graph", "envelope-graph");
  graph.append(
    piece("audio-ui-envelope-fill", "envelope-fill"),
    piece("audio-ui-envelope-line", "envelope-line")
  );
  plot.appendChild(graph);
  el.appendChild(plot);
}

/** What the envelope takes as properties besides its options, as the React envelope takes them as props. */
type DrawnEnvelope = HTMLElement & {
  /** A point's value, from the point and its index. */
  formatValue?: (point: { x: number; y: number }, index: number) => string;
  /** The name of the point at `index`, as its handle is read. Defaults to "Point 2". */
  getPointLabel?: (index: number) => string;
};

/**
 * What React renders as children, the envelope draws here: the polylines of
 * the line and the fill, and one point for each point and, unless `curves` is
 * `"false"`, one handle for each segment, with their labels. The point's
 * names and values come from `getPointLabel` and `formatValue` where they are
 * set. The envelope connects before its parts are parsed, so it draws again
 * once they bind.
 */
function draw(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  const size = el.getAttribute("size") ?? "default";
  el.setAttribute("data-size", size);
  if (el.hasAttribute("frame")) {
    el.setAttribute("data-frame", "");
  }
  el.setAttribute(
    "class",
    cn(
      envelopeParts.envelope,
      envelopeSizes.envelope[size as keyof typeof envelopeSizes.envelope],
      el.getAttribute("class")
    )
  );
  // A grid the author laid on the envelope, lined up with its own scale, stays; otherwise the grid of `snap`.
  if (!el.style.backgroundImage) {
    gridLines(el);
  }
  // The points are made once the plot is, so none is made twice.
  let ready = false;
  const paint = () => {
    const view = viewOf(instance.get() as EnvelopeState);
    const { points } = view;
    for (const line of el.querySelectorAll("audio-ui-envelope-line")) {
      polylineOf(line, false).setAttribute("points", points);
    }
    for (const fill of el.querySelectorAll("audio-ui-envelope-fill")) {
      polylineOf(fill, true).setAttribute(
        "points",
        points ? `${points} 100,100 0,100` : ""
      );
    }
    if (!ready) {
      return;
    }
    const plot =
      el.querySelector<HTMLElement>('[data-slot="envelope-plot"]') ?? el;
    const own = el as DrawnEnvelope;
    const described = describer(el);
    const describe = (point: { x: number; y: number }, index: number) =>
      own.formatValue?.(point, index) ?? described(point);
    const handles = syncGenerated(
      plot,
      "audio-ui-envelope-point",
      "envelope-point",
      view.value.length,
      "Point"
    );
    view.value.forEach((point, index) => {
      const handle = handles[index];
      if (!handle) {
        return;
      }
      (
        handle as HTMLElement & { getAriaValueText?: unknown }
      ).getAriaValueText = describe;
      const name = own.getPointLabel?.(index) ?? `Point ${index + 1}`;
      if (handle.getAttribute("aria-label") !== name) {
        handle.setAttribute("aria-label", name);
      }
      const label = handle.querySelector("[data-slot=envelope-point-value]");
      if (label) {
        writeText(label, describe(point, index));
        label.toggleAttribute("data-below", point.y > LABEL_FLIP_ABOVE);
      }
    });
    const bends = syncGenerated(
      plot,
      "audio-ui-envelope-segment",
      "envelope-segment",
      el.getAttribute("curves") === "false"
        ? 0
        : Math.max(0, view.value.length - 1),
      "Curve"
    );
    bends.forEach((bend, index) => {
      const label = bend.querySelector("[data-slot=envelope-segment-value]");
      if (label) {
        writeText(label, describeCurve(view.value[index]?.curve));
      }
    });
  };
  queueMicrotask(() => {
    compose(el);
    ready = true;
    paint();
  });
  return instance.subscribe(paint);
}

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

/** The whole web adapter of the envelope: a tag for each part, and how attributes read. */
export const parts = createParts(envelope, {
  fill: { display: "block", tag: "audio-ui-envelope-fill" },
  graph: { display: "block", tag: "audio-ui-envelope-graph" },
  line: { display: "block", tag: "audio-ui-envelope-line" },
  point: { display: "block", tag: "audio-ui-envelope-point" },
  root: {
    api: ["set"],
    display: "block",
    events: { onValueChange: "input", onValueCommit: "change" },
    kinds: {
      defaultValue: jsonAttribute,
      format: jsonAttribute,
      locale: "string",
      snap: jsonAttribute,
      value: jsonAttribute,
    },
    render: draw,
    state: {
      value: {
        get: (api) => api.value(),
        set: (api, value: { x: number; y: number; curve?: number }[]) =>
          api.set(value),
      },
    },
    tag: "audio-ui-envelope",
  },
  segment: { display: "block", tag: "audio-ui-envelope-segment" },
});
