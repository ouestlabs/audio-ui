import {
  faderParts,
  faderSizes,
} from "@/registry/bases/audio-ui/elements/fader-parts";
import {
  dress,
  markParts,
  marksOf,
  moveName,
  piece,
  unwritten,
  wear,
} from "@/registry/bases/audio-ui/elements/web/dress";
import { parts } from "@/registry/primitives/fader/web";

/**
 * The styled fader as a custom element: an `audio-ui-fader` written with no
 * parts gets the React fader's (the track and its fill, the scale, the thumb
 * with its grip and its readout) and every part its classes. Its attributes
 * are the React fader's props: `size`, `orientation` (`vertical` by default),
 * `value-label` (`auto`, `always` or `hidden`), `marks` (JSON: values, or
 * `{ value, label }`), `thumb-marks` (3 by default) and `editable`. A fader
 * written with parts of its own keeps them, and wears the classes too.
 */

/** The anatomy of the React fader, for a fader written with none. */
function compose(el: HTMLElement) {
  if (!unwritten(el)) {
    return;
  }
  const orientation = el.getAttribute("orientation") ?? "vertical";
  const track = piece("audio-ui-fader-track", "fader-track");
  track.appendChild(piece("audio-ui-fader-indicator", "fader-indicator"));
  const thumb = piece("audio-ui-fader-thumb", "fader-thumb");
  moveName(el, thumb);
  const grip = piece("div", "fader-thumb-inner", {
    "data-orientation": orientation,
  });
  const grips = Number(el.getAttribute("thumb-marks") ?? 3);
  for (let index = 0; index < grips; index += 1) {
    grip.appendChild(
      piece("div", "fader-thumb-mark", { "data-orientation": orientation })
    );
  }
  thumb.appendChild(grip);
  if (el.getAttribute("value-label") !== "hidden") {
    thumb.appendChild(piece("audio-ui-fader-value", "fader-value"));
  }
  const control = piece("audio-ui-fader-control", "fader-control");
  control.appendChild(track);
  control.appendChild(thumb);
  el.appendChild(control);
}

/** The scale of `marks` beside the track, a mark each with its tick and its label; drawn again when they change. */
function composeMarks(el: HTMLElement) {
  el.querySelector('[data-slot="fader-scale"][data-generated]')?.remove();
  const marks = marksOf(el);
  const control = el.querySelector(":scope > audio-ui-fader-control");
  if (marks.length === 0 || !control) {
    return;
  }
  const scale = piece("div", "fader-scale", {
    "aria-hidden": "true",
    "data-generated": "",
  });
  for (const { label, value } of marks.map(markParts)) {
    const mark = document.createElement("audio-ui-fader-mark");
    mark.setAttribute("value", String(value));
    mark.appendChild(piece("span", "fader-mark-tick"));
    if (label !== undefined) {
      const text = piece("span", "fader-mark-label");
      text.textContent = label;
      mark.appendChild(text);
    }
    scale.appendChild(mark);
  }
  control.insertBefore(scale, control.querySelector("audio-ui-fader-thumb"));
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
  const marks = marksOf(el);
  if (marks.length === 0) {
    el.removeAttribute("data-marks");
  } else {
    el.setAttribute(
      "data-marks",
      marks.some((mark) => markParts(mark).label !== undefined)
        ? "labels"
        : "ticks"
    );
  }
}

wear(parts.Root, (el) => {
  compose(el);
  composeMarks(el);
  writeState(el);
  const undress = dress(el, faderParts, faderSizes);
  const attributes = new MutationObserver(() => {
    composeMarks(el);
    writeState(el);
  });
  attributes.observe(el, { attributeFilter: ["marks", "size", "value-label"] });
  return () => {
    attributes.disconnect();
    undress();
  };
});
