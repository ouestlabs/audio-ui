import { createParts, wrappedChild } from "@ui-sdk/web";
import {
  arcOf,
  DEFAULT_ARC_STROKE_WIDTH,
  indicatorSpan,
  type KnobState,
  knob,
  viewOf,
} from "@/primitives/knob";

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
function drawArc(part: Element, from: number, to: number, wrap: boolean) {
  const width = widthOf(part);
  const d = arcOf(width, from, to, wrap);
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

/**
 * What a styled element draws on a knob as it connects, and how it takes it
 * off: the styled custom element (`audio-ui/knob/element.ts`) sets it on the
 * knob's class, `Root.look`.
 */
type Look = (
  root: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) => () => void;

/**
 * Wears the knob's look, if a styled element gave it one, once the modules
 * that import this one have run, and takes it off with `stop` when the knob
 * leaves.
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
    const state = instance.get() as KnobState;
    const view = viewOf(state);
    for (const track of el.querySelectorAll("audio-ui-knob-track")) {
      drawArc(track, 0, 1, state.wrap);
    }
    for (const indicator of el.querySelectorAll("audio-ui-knob-indicator")) {
      drawArc(indicator, ...indicatorSpan(view), state.wrap);
    }
    // While the reader types a value, the readout holds its field in place of the text.
    for (const value of el.querySelectorAll("audio-ui-knob-value")) {
      const field = value.querySelector("audio-ui-knob-value-input");
      if (state.editing === null) {
        field?.remove();
        writeText(value, view.formatted);
      } else if (!field) {
        const part = document.createElement("audio-ui-knob-value-input");
        const input = document.createElement("input");
        const label = value.getAttribute("aria-label");
        if (label) {
          input.setAttribute("aria-label", label);
        }
        part.appendChild(input);
        value.replaceChildren(part);
      }
    }
  };
  draw();
  queueMicrotask(draw);
  return wearLook(el, instance, instance.subscribe(draw));
}

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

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
      format: jsonAttribute,
      locale: "string",
      scale: (value) => value ?? undefined,
    },
    // `format` is also a property, over the attribute: Intl options as JSON in HTML, a function from a script.
    properties: ["format"],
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
