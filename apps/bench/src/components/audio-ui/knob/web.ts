import { createParts, wrappedChild } from "@ui-sdk/web";
import { dress } from "@/components/audio-ui/dress";
import {
  arcOf,
  DEFAULT_ARC_STROKE_WIDTH,
  editableReadout,
  indicatorSpan,
  type KnobState,
  knob,
  viewOf,
} from "./core";
import { knobParts, knobSizes } from "./skin";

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

/** An element of the anatomy, with the `data-slot` the knob's skin reads. */
function piece(tag: string, slot?: string) {
  const element = document.createElement(tag);
  if (slot) {
    element.setAttribute("data-slot", slot);
  }
  return element;
}

/** The needle, as the React knob draws it: a short line from the rim. */
function needle() {
  const svg = document.createElementNS(SVG, "svg");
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
 * thumb, the one control. A knob written with parts of its own is left alone.
 */
function compose(el: HTMLElement) {
  if (el.childElementCount > 0) {
    return;
  }
  const control = piece("audio-ui-knob-control");
  const thumb = piece("audio-ui-knob-thumb");
  for (const name of INPUT_NAMES) {
    const value = el.getAttribute(name);
    if (value !== null) {
      thumb.setAttribute(name, value);
      el.removeAttribute(name);
    }
  }
  thumb.appendChild(needle());
  control.append(
    piece("div", "knob-body"),
    piece("audio-ui-knob-track"),
    piece("audio-ui-knob-indicator"),
    thumb
  );
  el.appendChild(control);
  if (el.getAttribute("value-label") !== "hidden") {
    el.appendChild(piece("audio-ui-knob-value"));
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
  // A readout given `editable` lays a field over the text the knob keeps drawing.
  const editable = new Map<Element, () => void>();
  const bindEditable = () => {
    for (const [readout, detach] of editable) {
      if (!(readout.isConnected && readout.hasAttribute("editable"))) {
        detach();
        editable.delete(readout);
      }
    }
    for (const readout of el.querySelectorAll<HTMLElement>(
      "audio-ui-knob-value[editable]"
    )) {
      if (!editable.has(readout)) {
        editable.set(readout, editableReadout(readout, "knob"));
      }
    }
  };
  const draw = () => {
    bindEditable();
    const view = viewOf(instance.get() as KnobState);
    for (const track of el.querySelectorAll("audio-ui-knob-track")) {
      drawArc(track, 0, 1);
    }
    for (const indicator of el.querySelectorAll("audio-ui-knob-indicator")) {
      drawArc(indicator, ...indicatorSpan(view));
    }
    for (const value of el.querySelectorAll("audio-ui-knob-value")) {
      writeText(value, view.formatted);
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
  queueMicrotask(() => {
    compose(el);
    draw();
  });
  const stop = dress(el, knobParts, knobSizes, size);
  const unsubscribe = instance.subscribe(draw);
  return () => {
    stop();
    unsubscribe();
    for (const detach of editable.values()) {
      detach();
    }
    editable.clear();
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
    events: { onValueChange: "input", onValueCommitted: "change" },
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
});
