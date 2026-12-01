import { createParts, wrappedChild } from "@ui-sdk/web";
import { dress } from "@/components/audio-ui/dress";
import { editableReadout, type FaderState, fader, viewOf } from "./core";
import { faderParts, faderSizes } from "./skin";

/** A thumb's attributes that name its input instead, so they are read once. */
const INPUT_NAMES = ["aria-describedby", "aria-label", "aria-labelledby"];

/**
 * The thumb holds the native range input, which takes focus, the keys, the
 * name and the form value. Its own `input` and `change` events stop at the
 * fader, whose events of those names report the value with a reason.
 */
function renderThumb(thumb: HTMLElement) {
  if (thumb.querySelector("input")) {
    return;
  }
  const part = document.createElement("audio-ui-fader-input");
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

/** An element of the anatomy, with the `data-slot` the fader's skin reads. */
function piece(tag: string, slot?: string, orientation?: string) {
  const element = document.createElement(tag);
  if (slot) {
    element.setAttribute("data-slot", slot);
  }
  if (orientation) {
    element.setAttribute("data-orientation", orientation);
  }
  return element;
}

/** The marks on the thumb, as the React fader draws them. */
const THUMB_MARKS = 3;

/**
 * The anatomy of the React fader, for a fader written with none: the track
 * and its fill, the thumb with its grip, and the readout on the thumb. The
 * name goes on the thumb, the one control. A fader written with parts of its
 * own is left alone.
 */
function compose(el: HTMLElement) {
  if (el.childElementCount > 0) {
    return;
  }
  const orientation = el.getAttribute("orientation") ?? "vertical";
  const thumb = piece("audio-ui-fader-thumb");
  for (const name of INPUT_NAMES) {
    const value = el.getAttribute(name);
    if (value !== null) {
      thumb.setAttribute(name, value);
      el.removeAttribute(name);
    }
  }
  const grip = piece("div", "fader-thumb-inner", orientation);
  for (let index = 0; index < THUMB_MARKS; index += 1) {
    grip.appendChild(piece("div", "fader-thumb-mark", orientation));
  }
  thumb.appendChild(grip);
  if (el.getAttribute("value-label") !== "hidden") {
    thumb.appendChild(piece("audio-ui-fader-value"));
  }
  const track = piece("audio-ui-fader-track");
  track.appendChild(piece("audio-ui-fader-indicator"));
  const control = piece("audio-ui-fader-control");
  control.append(track, thumb);
  el.appendChild(control);
}

/**
 * What React renders as children, the fader draws here: the value's text,
 * on every change, and the field of an editable readout. The fader connects before its parts are parsed, so it
 * draws again once they bind.
 */
function drawValue(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  // A readout given `editable` lays a field over the text the fader keeps drawing.
  const editable = new Map<Element, () => void>();
  const bindEditable = () => {
    for (const [readout, detach] of editable) {
      if (!(readout.isConnected && readout.hasAttribute("editable"))) {
        detach();
        editable.delete(readout);
      }
    }
    for (const readout of el.querySelectorAll<HTMLElement>(
      "audio-ui-fader-value[editable]"
    )) {
      if (!editable.has(readout)) {
        editable.set(readout, editableReadout(readout, "fader"));
      }
    }
  };
  const draw = () => {
    bindEditable();
    const view = viewOf(instance.get() as FaderState);
    for (const value of el.querySelectorAll("audio-ui-fader-value")) {
      writeText(value, view.formatted);
    }
  };
  draw();
  const size = el.getAttribute("size") ?? "default";
  const readout = el.getAttribute("value-label");
  el.setAttribute("data-size", size);
  if (readout !== "hidden") {
    el.setAttribute("data-readout", readout ?? "auto");
  }
  // A fader written with no parts gets the React fader's, once its own parts have had their turn to bind.
  queueMicrotask(() => {
    compose(el);
    draw();
  });
  const stop = dress(el, faderParts, faderSizes, size);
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

/** The whole web adapter of the fader: a tag for each part, and how attributes read. */
export const parts = createParts(fader, {
  control: { display: "block", tag: "audio-ui-fader-control" },
  indicator: { display: "block", tag: "audio-ui-fader-indicator" },
  input: {
    display: "contents",
    tag: "audio-ui-fader-input",
    target: wrappedChild("input"),
  },
  label: { display: "block", tag: "audio-ui-fader-label" },
  mark: "audio-ui-fader-mark",
  root: {
    api: ["setValue"],
    display: "block",
    events: { onValueChange: "input", onValueCommitted: "change" },
    kinds: {
      locale: "string",
      orientation: "string",
    },
    render: drawValue,
    state: {
      value: {
        get: (api) => api.value(),
        set: (api, value: number) => api.set(value),
      },
    },
    tag: "audio-ui-fader",
  },
  thumb: { display: "block", render: renderThumb, tag: "audio-ui-fader-thumb" },
  track: { display: "block", tag: "audio-ui-fader-track" },
  value: "audio-ui-fader-value",
});
