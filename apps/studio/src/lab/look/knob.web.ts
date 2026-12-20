import { createParts, wrappedChild } from "@ui-sdk/web";
import {
  arcOf,
  DEFAULT_ARC_STROKE_WIDTH,
  indicatorSpan,
  type KnobState,
  knob,
  viewOf,
} from "@/components/audio-ui/knob/core";
import { cn } from "@/lib/utils";

/*
 * What the knob wears in this framework: the same classes as `react.tsx`
 * gives its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the knob is drawn, by its `data-slot`. A part's look follows
 * its attributes, never the knob's props: the React knob applies these classes,
 * and `registry:build` writes them as plain CSS on the parts for every other
 * framework. The root carries `data-size`, `data-marks` (`ticks` or `labels`)
 * and `data-readout` (`auto` or `always`) for the parts to read.
 */
export const knobParts = Object.freeze({
  knob: "rounded-full border border-transparent ring-1 ring-foreground/10 transition-[border-color,box-shadow] duration-150 ease-out focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 hover:ring-2 hover:ring-ring/40 has-[[data-slot=knob-control]:active]:border-ring has-[[data-slot=knob-control]:active]:ring-3 has-[[data-slot=knob-control]:active]:ring-ring motion-reduce:transition-none group/knob relative inline-flex outline-none data-disabled:cursor-not-allowed data-[marks=ticks]:mx-2 data-[marks=ticks]:mt-2 data-[marks=ticks]:not-data-readout:mb-2 data-[marks=labels]:mx-5 data-[marks=labels]:mt-5 data-[marks=labels]:not-data-readout:mb-5 data-readout:mb-8 data-[marks=labels]:data-readout:mb-12",
  "knob-control":
    "bg-[color:var(--audio-socket,var(--secondary))] text-secondary-foreground shadow-xs transition-[color,background-color,box-shadow,border-color,opacity] duration-150 ease-out hover:bg-[color:var(--audio-socket,color-mix(in_oklab,var(--secondary)_90%,transparent))] active:shadow-[inset_0_-14px_28px_-12px_rgb(0_0_0/0.14)] motion-reduce:transition-none dark:bg-[color:var(--audio-socket,color-mix(in_oklab,var(--secondary)_60%,transparent))] dark:hover:bg-[color:var(--audio-socket,color-mix(in_oklab,var(--secondary)_70%,transparent))] dark:active:shadow-[inset_0_-14px_28px_-12px_rgb(0_0_0/0.28)] transform-[translateZ(0)] relative isolate flex size-full cursor-grab touch-none select-none outline-none [clip-path:circle(50%_at_50%_50%)] focus-visible:outline-none active:cursor-grabbing data-disabled:pointer-events-none data-disabled:opacity-50 data-[drag-mode=vertical]:cursor-ns-resize data-[drag-mode=vertical]:active:cursor-ns-resize",
  "knob-body":
    "rounded-full bg-[color:var(--audio-cap,var(--card))] text-card-foreground ring-1 ring-foreground/10 transition-transform duration-100 ease-out motion-reduce:transition-none absolute z-0",
  "knob-track":
    "text-[color:var(--audio-accent,var(--primary))] [&_path]:stroke-current pointer-events-none absolute inset-0 z-1 block size-full opacity-22",
  "knob-indicator":
    "text-[color:var(--audio-accent,var(--primary))] [&_path]:stroke-current pointer-events-none absolute inset-0 z-1 block size-full",
  "knob-thumb": "pointer-events-none absolute inset-0 z-2",
  "knob-needle":
    "text-[color:var(--audio-accent,var(--primary))] block size-full",
  "knob-mark-tick":
    "bg-[color:var(--audio-print,color-mix(in_oklab,var(--muted-foreground)_40%,transparent))] transition-colors duration-150 ease-out in-data-[selected]:data-[color]:bg-[color:var(--audio-accent,var(--primary))] motion-reduce:transition-none -top-2.5 absolute left-1/2 h-1.5 w-px -translate-x-1/2",
  "knob-mark-label":
    "text-[10px] leading-none text-[color:var(--audio-print,var(--muted-foreground))] tabular-nums in-data-[selected]:text-[color:var(--audio-readout,var(--foreground))] -top-6 absolute left-1/2 -translate-x-1/2 [rotate:calc(var(--knob-mark-angle)*-1)]",
  // The readout hangs under the dial, below the labels at the ends of the sweep. Shown on demand, it appears while the knob is hovered, turned or focused.
  "knob-value-input":
    "w-full min-w-[8ch] bg-transparent text-center outline-none aria-invalid:underline aria-invalid:decoration-destructive aria-invalid:decoration-wavy",
  "knob-value":
    "rounded-[min(var(--radius-sm),6px)] bg-[color:var(--audio-readout,var(--foreground))] px-1.5 py-0.5 font-medium text-[10px] text-[color:var(--audio-readout-ink,var(--background))] tabular-nums leading-none shadow-sm pointer-events-none absolute top-full left-1/2 z-10 mt-1 -translate-x-1/2 whitespace-nowrap in-data-[marks=labels]:mt-6 data-editable:pointer-events-auto data-editable:cursor-text in-data-[readout=auto]:opacity-0 in-data-[readout=auto]:transition-opacity in-data-[readout=auto]:duration-150 in-data-[readout=auto]:ease-out in-data-[readout=auto]:motion-reduce:transition-none group-hover/knob:opacity-100 group-has-focus-visible/knob:opacity-100 group-data-dragging/knob:opacity-100 data-editing:opacity-100",
});

/** The parts whose look changes with the knob's `data-size`, by size. */
export const knobSizes = Object.freeze({
  knob: Object.freeze({
    default: "size-12",
    lg: "size-16",
    sm: "size-11",
    xl: "size-24",
    xs: "size-8",
  }),
  "knob-body": Object.freeze({
    default: "inset-1.5",
    lg: "inset-2",
    sm: "inset-1",
    xl: "inset-2.5",
    xs: "inset-1",
  }),
});

/** A thumb's attributes that name its input instead, so they are read once. */
const INPUT_NAMES = ["aria-describedby", "aria-label", "aria-labelledby"];

/**
 * The thumb holds the native range input, which takes focus, the keys, the
 * name and the form value. Its own `input` and `change` events stop at the
 * knob, whose events of those names report the value with a reason.
 */
function renderThumb(thumb: HTMLElement) {
  if (thumb.querySelector("input")) {
    return;
  }
  const part = document.createElement("audio-ui-knob-input");
  const input = document.createElement("input");
  for (const name of INPUT_NAMES) {
    const value = thumb.getAttribute(name);
    if (value !== null) {
      input.setAttribute(name, value);
      thumb.removeAttribute(name);
    }
  }
  for (const type of ["input", "change"]) {
    input.addEventListener(type, (event) => event.stopPropagation());
  }
  part.appendChild(input);
  thumb.appendChild(part);
}

const SVG = "http://www.w3.org/2000/svg";

/** An arc part's `stroke-width` attribute, as the React part's prop. */
const widthOf = (part: Element) =>
  Number(part.getAttribute("stroke-width")) || DEFAULT_ARC_STROKE_WIDTH;

/** Draws an arc in an `<svg>` the part holds, made on first draw, or takes it away. */
function drawArc(part: Element, from: number, to: number) {
  const width = widthOf(part);
  const d = arcOf(width, from, to);
  let svg = part.querySelector("svg");
  if (!svg) {
    svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("style", "display: block; height: 100%; width: 100%");
    svg.setAttribute("viewBox", "0 0 48 48");
    part.appendChild(svg);
  }
  let path = svg.querySelector("path");
  if (!d) {
    path?.remove();
    return;
  }
  if (!path) {
    path = document.createElementNS(SVG, "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-linecap", "round");
    svg.appendChild(path);
  }
  path.setAttribute("stroke-width", String(width));
  path.setAttribute("d", d);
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

/** An element of the anatomy: its `data-slot`, and the classes the knob gives that part at this size. */
function piece(tag: string, slot: string, size: string) {
  const element = document.createElement(tag);
  element.setAttribute("data-slot", slot);
  const classes = cn(
    knobParts[slot as keyof typeof knobParts],
    knobSizes[slot as keyof typeof knobSizes]?.[
      size as keyof (typeof knobSizes)["knob"]
    ]
  );
  if (classes) {
    element.setAttribute("class", classes);
  }
  return element;
}

/** The needle, as the React knob draws it: a short line from the rim. */
function needle() {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", knobParts["knob-needle"]);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("data-slot", "knob-needle");
  svg.setAttribute("viewBox", "0 0 48 48");
  const line = document.createElementNS(SVG, "line");
  for (const [name, value] of Object.entries({
    stroke: "currentColor",
    "stroke-linecap": "round",
    "stroke-width": "2.75",
    x1: "24",
    x2: "24",
    y1: "11.53",
    y2: "18.84",
  })) {
    line.setAttribute(name, value);
  }
  svg.appendChild(line);
  return svg;
}

/**
 * The anatomy of the React knob, for a knob written with none: the body, the
 * arcs, the thumb with its needle, and the readout. The name goes on the
 * thumb, the one control. A knob written with parts of its own is left alone;
 * the marks drawn from its `marks` are not its own.
 */
function compose(el: HTMLElement, size: string) {
  if ([...el.children].some((child) => !child.hasAttribute("data-generated"))) {
    return;
  }
  const control = piece("audio-ui-knob-control", "knob-control", size);
  const thumb = piece("audio-ui-knob-thumb", "knob-thumb", size);
  for (const name of INPUT_NAMES) {
    const value = el.getAttribute(name);
    if (value !== null) {
      thumb.setAttribute(name, value);
      el.removeAttribute(name);
    }
  }
  thumb.appendChild(needle());
  control.append(
    piece("div", "knob-body", size),
    piece("audio-ui-knob-track", "knob-track", size),
    piece("audio-ui-knob-indicator", "knob-indicator", size),
    thumb
  );
  el.appendChild(control);
  if (el.getAttribute("value-label") !== "hidden") {
    el.appendChild(piece("audio-ui-knob-value", "knob-value", size));
  }
}

/** A graduation around the dial: a value, or a value and its label. */
type KnobMark = number | { label?: string; value: number };

/**
 * The graduations the knob was given (`marks`, as JSON: values, or
 * `{ value, label }`), a mark each with its tick and its label, before the
 * readout as React draws them; drawn again when they change.
 */
function composeMarks(el: HTMLElement, size: string) {
  const drawn = el.querySelectorAll(
    ':scope > audio-ui-knob-mark[data-generated="marks"]'
  );
  if (!el.hasAttribute("marks") && drawn.length === 0) {
    return;
  }
  for (const each of drawn) {
    each.remove();
  }
  const marks = JSON.parse(el.getAttribute("marks") || "[]") as KnobMark[];
  const labelled = marks.some(
    (each) => typeof each !== "number" && each.label !== undefined
  );
  if (marks.length === 0) {
    el.removeAttribute("data-marks");
    return;
  }
  el.setAttribute("data-marks", labelled ? "labels" : "ticks");
  const readout = el.querySelector(":scope > audio-ui-knob-value");
  for (const each of marks) {
    const mark = document.createElement("audio-ui-knob-mark");
    mark.setAttribute("data-generated", "marks");
    mark.setAttribute(
      "value",
      String(typeof each === "number" ? each : each.value)
    );
    mark.append(piece("span", "knob-mark-tick", size));
    if (typeof each !== "number" && each.label !== undefined) {
      const label = piece("span", "knob-mark-label", size);
      label.textContent = each.label;
      mark.append(label);
    }
    el.insertBefore(mark, readout);
  }
}

/**
 * The detents a bound parameter writes (bare marks, in the track or on the
 * root): moved beside the readout with a tick each, as the marks drawn from
 * `marks`. A new set, bound again, takes the place of the one before.
 */
function adoptMarks(el: HTMLElement, size: string) {
  const bound = [
    ...el.querySelectorAll('audio-ui-knob-mark[data-generated=""]'),
  ];
  const fresh = bound.filter((each) => !each.hasAttribute("data-adopted"));
  if (fresh.length === 0) {
    return;
  }
  for (const each of bound) {
    if (each.hasAttribute("data-adopted")) {
      each.remove();
    }
  }
  const readout = el.querySelector(":scope > audio-ui-knob-value");
  for (const mark of fresh) {
    mark.setAttribute("data-adopted", "");
    mark.append(piece("span", "knob-mark-tick", size));
    el.insertBefore(mark, readout);
  }
  if (!el.hasAttribute("data-marks")) {
    el.setAttribute("data-marks", "ticks");
  }
}

/**
 * What React renders as children, the knob draws here: the arcs and the
 * value's text, from the state the primitive shows, on every change. The
 * knob connects before its parts are parsed, so it draws again once they bind.
 */
function drawParts(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  const draw = () => {
    const view = viewOf(instance.get() as KnobState);
    for (const track of el.querySelectorAll("audio-ui-knob-track")) {
      drawArc(track, 0, 1);
    }
    for (const indicator of el.querySelectorAll("audio-ui-knob-indicator")) {
      drawArc(indicator, ...indicatorSpan(view));
    }
    const editing = (instance.get() as KnobState).editing !== null;
    for (const value of el.querySelectorAll("audio-ui-knob-value")) {
      const field = value.querySelector("audio-ui-knob-value-input");
      if (editing) {
        if (!field) {
          const part = document.createElement("audio-ui-knob-value-input");
          part.setAttribute("data-slot", "knob-value-input");
          part.setAttribute("class", knobParts["knob-value-input"]);
          const input = document.createElement("input");
          const label = value.getAttribute("aria-label");
          if (label) {
            input.setAttribute("aria-label", label);
          }
          part.appendChild(input);
          value.replaceChildren(part);
        }
      } else {
        field?.remove();
        writeText(value, view.formatted);
      }
    }
  };
  draw();
  queueMicrotask(draw);
  // A knob written with no parts gets the React knob's, once its own parts have had their turn to bind.
  const size = el.getAttribute("size") ?? "default";
  const readout = el.getAttribute("value-label");
  el.setAttribute("data-size", size);
  if (readout !== "hidden") {
    el.setAttribute("data-readout", readout ?? "auto");
  }
  el.setAttribute(
    "class",
    cn(
      knobParts.knob,
      knobSizes.knob[size as keyof typeof knobSizes.knob],
      el.getAttribute("class")
    )
  );
  queueMicrotask(() => {
    compose(el, size);
    composeMarks(el, size);
    adoptMarks(el, size);
    draw();
  });
  const marks = new MutationObserver(() => composeMarks(el, size));
  marks.observe(el, { attributeFilter: ["marks"] });
  const detents = new MutationObserver(() => adoptMarks(el, size));
  detents.observe(el, { childList: true, subtree: true });
  const unsubscribe = instance.subscribe(draw);
  return () => {
    marks.disconnect();
    detents.disconnect();
    unsubscribe();
  };
}

/** The whole web adapter of the knob: a tag for each part, and how attributes read. */
export const parts = createParts(knob, {
  control: { display: "block", tag: "audio-ui-knob-control" },
  indicator: { display: "block", tag: "audio-ui-knob-indicator" },
  input: {
    display: "contents",
    tag: "audio-ui-knob-input",
    target: wrappedChild("input"),
  },
  label: { display: "block", tag: "audio-ui-knob-label" },
  mark: "audio-ui-knob-mark",
  root: {
    api: ["setValue"],
    display: "block",
    events: { onValueChange: "input", onValueCommit: "change" },
    kinds: {
      locale: "string",
      scale: (value) => value ?? undefined,
    },
    render: drawParts,
    state: {
      value: {
        get: (api) => api.value(),
        set: (api, value: number) => api.set(value),
      },
    },
    tag: "audio-ui-knob",
  },
  thumb: { display: "block", render: renderThumb, tag: "audio-ui-knob-thumb" },
  track: { display: "block", tag: "audio-ui-knob-track" },
  value: "audio-ui-knob-value",
  "value-input": {
    display: "contents",
    tag: "audio-ui-knob-value-input",
    target: wrappedChild("input"),
  },
});
