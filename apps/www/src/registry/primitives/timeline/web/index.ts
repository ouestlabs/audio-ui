import { createParts, wrappedChild } from "@ui-sdk/web";
import { type FadeShape, fadePaths, timeline } from "@/primitives/timeline";

const NAMING = ["aria-describedby", "aria-label", "aria-labelledby"];
const SVG = "http://www.w3.org/2000/svg";

/** An element of the page with the attributes given. */
function make(tag: string, attributes: Record<string, string> = {}) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

type Hosted = HTMLElement & {
  getAriaValueText?: (value: number, duration: number) => string;
};

interface Pair {
  /** The attributes that name what the part belongs to, which the input takes too: `clip`, `region`, `track`. */
  keys?: readonly string[];
  /** Whether the input is left out when `movable` is `false`; `movable` is on unless the attribute says it is not. */
  movable?: boolean;
  /** The tag of the part's input. */
  tag: string;
}

/**
 * A part holds a native `<input type="range">`, which takes the focus, the
 * keys and the name: it is made here, the naming attributes of the part move
 * onto it, and the keys of the part go to its input part. Its own `input` and
 * `change` events stop here, because the timeline's report with a reason.
 */
function holding(pair: Pair) {
  return (el: HTMLElement) => {
    // Its own input part, not one of a part inside it.
    if ([...el.children].some((child) => child.localName === pair.tag)) {
      return;
    }
    if (pair.movable && el.getAttribute("movable") === "false") {
      return;
    }
    const host = el as Hosted;
    const part = make(pair.tag) as Hosted;
    for (const key of pair.keys ?? []) {
      const value = el.getAttribute(key);
      if (value !== null) {
        part.setAttribute(key, value);
      }
    }
    part.getAriaValueText = host.getAriaValueText;
    const input = make("input");
    for (const name of NAMING) {
      const value = el.getAttribute(name);
      if (value !== null) {
        input.setAttribute(name, value);
        el.removeAttribute(name);
      }
    }
    for (const type of ["input", "change"]) {
      input.addEventListener(type, (event) => event.stopPropagation());
    }
    part.appendChild(input);
    el.appendChild(part);
  };
}

/** A mark's name is its value unless it is given one. */
function nameMark(el: HTMLElement) {
  if (!el.hasAttribute("mark") && el.hasAttribute("value")) {
    el.setAttribute("mark", el.getAttribute("value") ?? "");
  }
}

/** Draws a fade's shade and curve in an `<svg>` the part holds, again when its shape changes. */
function drawFade(edge: "in" | "out") {
  return (el: HTMLElement) => {
    const draw = () => {
      const { fill, line } = fadePaths(
        (el.getAttribute("data-shape") ?? "linear") as FadeShape,
        edge
      );
      let svg = el.querySelector("svg");
      if (!svg) {
        svg = document.createElementNS(SVG, "svg");
        svg.setAttribute("viewBox", "0 0 1 1");
        svg.setAttribute("preserveAspectRatio", "none");
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("style", "display:block;height:100%;width:100%");
        const shade = document.createElementNS(SVG, "path");
        shade.setAttribute(
          "style",
          "fill: var(--clip-fade-shade, currentColor)"
        );
        const curve = document.createElementNS(SVG, "path");
        curve.setAttribute("fill", "none");
        curve.setAttribute("stroke", "currentColor");
        curve.setAttribute("stroke-width", "1.5");
        curve.setAttribute("vector-effect", "non-scaling-stroke");
        svg.appendChild(shade);
        svg.appendChild(curve);
        el.appendChild(svg);
      }
      const [shade, curve] = svg.querySelectorAll("path");
      shade?.setAttribute("d", fill);
      curve?.setAttribute("d", line);
    };
    draw();
    new MutationObserver(draw).observe(el, {
      attributeFilter: ["data-shape"],
      attributes: true,
    });
  };
}

const keyed = (...keys: string[]) => ({ keys });
const inputPart = (tag: string) => ({
  display: "contents" as const,
  properties: ["getAriaValueText"],
  tag,
  target: wrappedChild("input"),
});
const handle = (tag: string, pair: Pair) => ({
  display: "block" as const,
  properties: ["getAriaValueText"],
  render: holding(pair),
  tag,
});

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

const numberAttribute = (value: string | null) =>
  value === null ? undefined : Number(value);

/**
 * What a styled element draws on a timeline as it connects, and how it takes it
 * off: the styled custom element (`audio-ui/timeline/element.ts`) sets it on
 * the timeline's class, `Root.look`.
 */
type Look = (
  root: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) => () => void;

/**
 * Wears the timeline's look, if a styled element gave it one, once the modules
 * that import this one have run, and takes it off with `stop` when the
 * timeline leaves.
 */
function wearLook(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  },
  stop?: () => void
) {
  let off: (() => void) | undefined;
  let gone = false;
  queueMicrotask(() => {
    if (!gone) {
      off = (el.constructor as { look?: Look }).look?.(el, instance);
    }
    // A look that moved the element has seen it leave already.
    if (gone) {
      off?.();
    }
  });
  return () => {
    gone = true;
    stop?.();
    off?.();
  };
}

/** The whole web adapter of the timeline: a tag for each part, and how attributes read. */
export const parts = createParts(timeline, {
  "bar-ticks": { display: "block", tag: "audio-ui-timeline-bar-ticks" },
  clip: {
    display: "block",
    kinds: { defaultValue: jsonAttribute, value: jsonAttribute },
    properties: ["getAriaValueText", "value"],
    render: holding({
      ...keyed("clip"),
      movable: true,
      tag: "audio-ui-timeline-clip-input",
    }),
    tag: "audio-ui-timeline-clip",
  },
  "clip-fade-in": {
    display: "block",
    render: drawFade("in"),
    tag: "audio-ui-timeline-clip-fade-in",
  },
  "clip-fade-in-handle": handle("audio-ui-timeline-clip-fade-in-handle", {
    ...keyed("clip"),
    tag: "audio-ui-timeline-clip-fade-in-input",
  }),
  "clip-fade-in-input": inputPart("audio-ui-timeline-clip-fade-in-input"),
  "clip-fade-out": {
    display: "block",
    render: drawFade("out"),
    tag: "audio-ui-timeline-clip-fade-out",
  },
  "clip-fade-out-handle": handle("audio-ui-timeline-clip-fade-out-handle", {
    ...keyed("clip"),
    tag: "audio-ui-timeline-clip-fade-out-input",
  }),
  "clip-fade-out-input": inputPart("audio-ui-timeline-clip-fade-out-input"),
  "clip-header": { display: "block", tag: "audio-ui-timeline-clip-header" },
  "clip-input": inputPart("audio-ui-timeline-clip-input"),
  "clip-trim-end": handle("audio-ui-timeline-clip-trim-end", {
    ...keyed("clip"),
    tag: "audio-ui-timeline-clip-trim-end-input",
  }),
  "clip-trim-end-input": inputPart("audio-ui-timeline-clip-trim-end-input"),
  "clip-trim-start": handle("audio-ui-timeline-clip-trim-start", {
    ...keyed("clip"),
    tag: "audio-ui-timeline-clip-trim-start-input",
  }),
  "clip-trim-start-input": inputPart("audio-ui-timeline-clip-trim-start-input"),
  lane: { display: "block", tag: "audio-ui-timeline-lane" },
  mark: {
    display: "block",
    render: nameMark,
    tag: "audio-ui-timeline-mark",
  },
  playhead: { display: "block", tag: "audio-ui-timeline-playhead" },
  scrollbar: handle("audio-ui-timeline-scrollbar", {
    tag: "audio-ui-timeline-scroll-input",
  }),
  "scroll-input": inputPart("audio-ui-timeline-scroll-input"),
  "scroll-thumb": { display: "block", tag: "audio-ui-timeline-scroll-thumb" },
  "track-scrollbar": {
    display: "block",
    tag: "audio-ui-timeline-track-scrollbar",
  },
  "time-ticks": { display: "block", tag: "audio-ui-timeline-time-ticks" },
  region: {
    display: "block",
    kinds: { defaultValue: jsonAttribute, value: jsonAttribute },
    properties: ["getAriaValueText", "value"],
    render: holding({
      ...keyed("region"),
      movable: true,
      tag: "audio-ui-timeline-region-input",
    }),
    tag: "audio-ui-timeline-region",
  },
  "region-end": handle("audio-ui-timeline-region-end", {
    ...keyed("region"),
    tag: "audio-ui-timeline-region-end-input",
  }),
  "region-end-input": inputPart("audio-ui-timeline-region-end-input"),
  "region-input": inputPart("audio-ui-timeline-region-input"),
  "region-start": handle("audio-ui-timeline-region-start", {
    ...keyed("region"),
    tag: "audio-ui-timeline-region-start-input",
  }),
  "region-start-input": inputPart("audio-ui-timeline-region-start-input"),
  root: {
    api: ["setPosition"],
    display: "block",
    events: {
      onClipChange: "clipchange",
      onClipCommitted: "clipcommit",
      onClipDragOffsetChange: "clipdragoffset",
      onClipRemove: "clipremove",
      onClipSelectedChange: "clipselect",
      onMarkChange: "markchange",
      onMarkCommitted: "markcommit",
      onPositionChange: "input",
      onPositionCommitted: "change",
      onRangeChange: "rangechange",
      onRegionChange: "regionchange",
      onRegionCommitted: "regioncommit",
      onSelectionChange: "selectionchange",
      onSelectionCommitted: "selectioncommit",
      onTrackHeightChange: "trackheightchange",
      onTrackHeightCommitted: "trackheightcommit",
      onZoomChange: "zoomchange",
    },
    kinds: {
      defaultZoom: numberAttribute,
      snapPoints: jsonAttribute,
      zoom: numberAttribute,
    },
    properties: ["selectedClipsSource", "source", "zoomSource"],
    state: {
      position: {
        get: (api) => api.position.get(),
        set: (api, value: number) => api.setPosition(value),
      },
    },
    render: (el, instance) => wearLook(el, instance),
    tag: "audio-ui-timeline",
  },
  ruler: {
    display: "block",
    properties: ["getAriaValueText"],
    render: holding({ tag: "audio-ui-timeline-ruler-input" }),
    tag: "audio-ui-timeline-ruler",
  },
  "ruler-input": inputPart("audio-ui-timeline-ruler-input"),
  track: { display: "block", tag: "audio-ui-timeline-track" },
  "track-header": { display: "block", tag: "audio-ui-timeline-track-header" },
  "track-resize-handle": handle("audio-ui-timeline-track-resize-handle", {
    ...keyed("track"),
    tag: "audio-ui-timeline-track-resize-input",
  }),
  "track-resize-input": inputPart("audio-ui-timeline-track-resize-input"),
  viewport: { display: "block", tag: "audio-ui-timeline-viewport" },
});
