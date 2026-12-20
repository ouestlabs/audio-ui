import { createParts } from "@ui-sdk/web";
import {
  viewOf,
  type XYPadState,
  xypad,
} from "@/components/audio-ui/xypad/core";
import { cn } from "@/lib/utils";

/*
 * What the pad wears in this framework: the same classes as `react.tsx`
 * gives its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the XY pad is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the pad's props: the React pad applies these
 * classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework. The root carries `data-size` and, when it fills a
 * column, `data-fill`; a line of the grid or of the crosshair carries its
 * `data-orientation`.
 */
export const xypadParts = Object.freeze({
  xypad:
    "data-disabled:cursor-not-allowed data-fill:flex data-fill:min-h-0 data-fill:grow data-fill:flex-col",
  // Filling, it takes the room it is given, down to a strip, rather than a size's height.
  "xypad-control":
    "rounded-xl bg-muted/40 in-data-frame:border in-data-frame:border-transparent in-data-frame:bg-card in-data-frame:ring-1 in-data-frame:ring-foreground/10 transition-[color,border-color,box-shadow,opacity] duration-150 ease-out hover:bg-muted/60 in-data-frame:hover:bg-card in-data-frame:hover:ring-3 in-data-frame:hover:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 in-data-frame:has-focus-visible:border-ring in-data-frame:active:border-ring motion-reduce:transition-none relative block w-full cursor-crosshair touch-none select-none overflow-hidden data-disabled:pointer-events-none data-disabled:opacity-50 in-data-fill:min-h-16 in-data-fill:grow in-data-fill:basis-0",
  "xypad-grid": "pointer-events-none absolute inset-0",
  "xypad-grid-line":
    "bg-border opacity-30 absolute data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px",
  "xypad-crosshair":
    "bg-primary opacity-50 pointer-events-none absolute data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=vertical]:left-(--xy-pad-x) data-[orientation=horizontal]:top-(--xy-pad-y) data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px",
  "xypad-thumb": "pointer-events-none absolute size-5",
  "xypad-cursor-glow":
    "rounded-full bg-primary opacity-20 blur-sm absolute inset-0 transition-opacity duration-200 motion-reduce:transition-none",
  "xypad-cursor-dot":
    "rounded-[min(var(--radius-md),4px)] bg-primary shadow-sm absolute inset-1",
  "xypad-cursor-highlight":
    "rounded-full bg-primary-foreground opacity-30 absolute inset-2",
  "xypad-value":
    "rounded-[min(var(--radius-md),10px)] bg-background/90 px-2 py-1 font-mono text-muted-foreground text-xs ring-1 ring-foreground/10 backdrop-blur-md absolute top-2.5 right-2.5 z-10",
});

/** The parts whose look changes with the pad's `data-size`, by size. */
export const xypadSizes = Object.freeze({
  "xypad-control": Object.freeze({
    default: "h-48",
    lg: "h-64",
    sm: "h-40",
    xl: "h-96",
  }),
});

/** An element of the anatomy: its `data-slot`, and the classes the pad gives that part. */
function piece(tag: string, slot: string, orientation?: string) {
  const element = document.createElement(tag);
  element.setAttribute("data-slot", slot);
  element.setAttribute("class", xypadParts[slot as keyof typeof xypadParts]);
  if (orientation) {
    element.setAttribute("data-orientation", orientation);
  }
  return element;
}

const GRID_LINE_POSITIONS = [20, 40, 60, 80];

/** A hidden decoration: the grid and the crosshair are not read. */
function decoration(element: HTMLElement) {
  element.setAttribute("aria-hidden", "true");
  return element;
}

/**
 * The anatomy of the React pad, for a pad written with none: the grid, the
 * crosshair, the thumb with its cursor, and the value. The pad's name goes on
 * the thumb, the one control. A pad written with parts of its own is left alone.
 */
function compose(el: HTMLElement, size: string, fill: boolean) {
  if (el.childElementCount > 0) {
    return;
  }
  const control = piece("audio-ui-xypad-control", "xypad-control");
  control.setAttribute(
    "class",
    cn(
      xypadParts["xypad-control"],
      fill
        ? undefined
        : xypadSizes["xypad-control"][
            size as keyof (typeof xypadSizes)["xypad-control"]
          ]
    )
  );
  const grid = decoration(piece("div", "xypad-grid"));
  for (const position of GRID_LINE_POSITIONS) {
    const vertical = piece("div", "xypad-grid-line", "vertical");
    vertical.style.left = `${position}%`;
    const horizontal = piece("div", "xypad-grid-line", "horizontal");
    horizontal.style.top = `${position}%`;
    grid.append(vertical, horizontal);
  }
  const thumb = piece("audio-ui-xypad-thumb", "xypad-thumb");
  for (const name of ["aria-label", "aria-labelledby", "aria-describedby"]) {
    const value = el.getAttribute(name);
    if (value !== null) {
      thumb.setAttribute(name, value);
      el.removeAttribute(name);
    }
  }
  thumb.append(
    piece("div", "xypad-cursor-glow"),
    piece("div", "xypad-cursor-dot"),
    piece("div", "xypad-cursor-highlight")
  );
  control.append(
    grid,
    decoration(piece("div", "xypad-crosshair", "vertical")),
    decoration(piece("div", "xypad-crosshair", "horizontal")),
    thumb
  );
  if (el.getAttribute("value-display") !== "hidden") {
    control.append(piece("audio-ui-xypad-value", "xypad-value"));
  }
  el.appendChild(control);
}

/** Writes the value's text as one text node's data, so a change restyles nothing else. */
function writeText(part: Element, text: string) {
  const node =
    part.firstChild instanceof Text
      ? part.firstChild
      : part.appendChild(document.createTextNode(""));
  if (node.data !== text) {
    node.data = text;
  }
}

/**
 * What React renders as children, the pad draws here: the value's text, on
 * every change. The pad connects before its parts are parsed, so it draws
 * again once they bind.
 */
function drawValue(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  const draw = () => {
    const view = viewOf(instance.get() as XYPadState);
    for (const value of el.querySelectorAll("audio-ui-xypad-value")) {
      const format = (
        el as HTMLElement & {
          formatValue?: (point: { x: number; y: number }) => string;
        }
      ).formatValue;
      writeText(value, format ? format(view.value) : view.formattedPair);
    }
  };
  draw();
  const size = el.getAttribute("size") ?? "default";
  const fill = el.hasAttribute("fill");
  el.setAttribute("data-size", size);
  if (fill) {
    el.setAttribute("data-fill", "");
  }
  if (el.hasAttribute("frame")) {
    el.setAttribute("data-frame", "");
  }
  el.setAttribute("class", cn(xypadParts.xypad, el.getAttribute("class")));
  queueMicrotask(() => {
    compose(el, size, fill);
    draw();
  });
  return instance.subscribe(draw);
}

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

/** The whole web adapter of the XY pad: a tag for each part, and how attributes read. */
export const parts = createParts(xypad, {
  control: { display: "block", tag: "audio-ui-xypad-control" },
  label: { display: "block", tag: "audio-ui-xypad-label" },
  root: {
    api: ["setValue"],
    display: "block",
    events: { onValueChange: "input", onValueCommit: "change" },
    kinds: {
      defaultValue: jsonAttribute,
      format: jsonAttribute,
      locale: "string",
      value: jsonAttribute,
    },
    // How the value reads, as a function of the point, is set as a property.
    properties: ["formatValue"],
    render: drawValue,
    state: {
      value: {
        get: (api) => api.value(),
        set: (api, value: { x: number; y: number }) => api.set(value),
      },
    },
    tag: "audio-ui-xypad",
  },
  thumb: { display: "block", tag: "audio-ui-xypad-thumb" },
  value: "audio-ui-xypad-value",
});
