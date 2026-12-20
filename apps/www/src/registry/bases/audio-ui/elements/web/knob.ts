import {
  knobParts,
  knobSizes,
} from "@/registry/bases/audio-ui/elements/knob-parts";
import {
  dress,
  markParts,
  marksOf,
  moveName,
  piece,
  unwritten,
  wear,
} from "@/registry/bases/audio-ui/elements/web/dress";
import { parts } from "@/registry/primitives/knob/web";

/**
 * The styled knob as a custom element: an `audio-ui-knob` written with no
 * parts gets the React knob's (the body, the arcs, the thumb with its needle,
 * the readout) and every part its classes. Its attributes are the React knob's
 * props: `size`, `value-label` (`auto`, `always` or `hidden`), `marks` (JSON:
 * values, or `{ value, label }`) and `editable`. A knob written with parts of
 * its own keeps them, and wears the classes too.
 */

const SVG = "http://www.w3.org/2000/svg";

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

/** The anatomy of the React knob, for a knob written with none. */
function compose(el: HTMLElement) {
  if (!unwritten(el)) {
    return;
  }
  const control = piece("audio-ui-knob-control", "knob-control");
  const thumb = piece("audio-ui-knob-thumb", "knob-thumb");
  moveName(el, thumb);
  thumb.appendChild(needle());
  for (const part of [
    piece("div", "knob-body"),
    piece("audio-ui-knob-track", "knob-track"),
    piece("audio-ui-knob-indicator", "knob-indicator"),
    thumb,
  ]) {
    control.appendChild(part);
  }
  el.appendChild(control);
  if (el.getAttribute("value-label") !== "hidden") {
    el.appendChild(piece("audio-ui-knob-value", "knob-value"));
  }
}

/**
 * The graduations of `marks`, a mark each with its tick and its label, before
 * the readout as React draws them; drawn again when they change.
 */
function composeMarks(el: HTMLElement) {
  for (const each of el.querySelectorAll(
    ':scope > audio-ui-knob-mark[data-generated="marks"]'
  )) {
    each.remove();
  }
  const readout = el.querySelector(":scope > audio-ui-knob-value");
  for (const { label, value } of marksOf(el).map(markParts)) {
    const mark = document.createElement("audio-ui-knob-mark");
    mark.setAttribute("data-generated", "marks");
    mark.setAttribute("value", String(value));
    mark.appendChild(piece("span", "knob-mark-tick"));
    if (label !== undefined) {
      const text = piece("span", "knob-mark-label");
      text.textContent = label;
      mark.appendChild(text);
    }
    el.insertBefore(mark, readout);
  }
}

/**
 * The detents a bound parameter writes (bare marks, in the track or on the
 * root): moved before the readout with a tick each, as the marks of `marks`.
 * A new set takes the place of the one before.
 */
function adoptMarks(el: HTMLElement) {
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
    mark.appendChild(piece("span", "knob-mark-tick"));
    el.insertBefore(mark, readout);
  }
}

/** What the root carries for its parts to read: its size, its readout and what its scale holds. */
function writeState(el: HTMLElement) {
  el.setAttribute("data-size", el.getAttribute("size") ?? "default");
  const readout = el.getAttribute("value-label") ?? "auto";
  if (readout === "hidden") {
    el.removeAttribute("data-readout");
  } else {
    el.setAttribute("data-readout", readout);
  }
  const marks = el.querySelectorAll("audio-ui-knob-mark");
  if (marks.length === 0) {
    el.removeAttribute("data-marks");
  } else {
    el.setAttribute(
      "data-marks",
      el.querySelector('[data-slot="knob-mark-label"]') ? "labels" : "ticks"
    );
  }
}

wear(parts.Root, (el) => {
  compose(el);
  composeMarks(el);
  adoptMarks(el);
  writeState(el);
  const undress = dress(el, knobParts, knobSizes);
  const attributes = new MutationObserver(() => {
    composeMarks(el);
    writeState(el);
  });
  attributes.observe(el, { attributeFilter: ["marks", "size", "value-label"] });
  const detents = new MutationObserver(() => {
    adoptMarks(el);
    writeState(el);
  });
  detents.observe(el, { childList: true, subtree: true });
  return () => {
    attributes.disconnect();
    detents.disconnect();
    undress();
  };
});
