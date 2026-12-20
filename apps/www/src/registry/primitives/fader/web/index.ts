import { createParts, wrappedChild } from "@ui-sdk/web";
import { type FaderState, fader, viewOf } from "@/primitives/fader";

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

/**
 * What React renders as children, the fader draws here: the value's text, on
 * every change, or the field the reader types a value into. The fader
 * connects before its parts are parsed, so it draws again once they bind.
 */
function drawValue(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  const draw = () => {
    const state = instance.get() as FaderState;
    const view = viewOf(state);
    // While the reader types a value, the readout holds its field in place of the text.
    for (const value of el.querySelectorAll("audio-ui-fader-value")) {
      const field = value.querySelector("audio-ui-fader-value-input");
      if (state.editing === null) {
        field?.remove();
        writeText(value, view.formatted);
      } else if (!field) {
        const part = document.createElement("audio-ui-fader-value-input");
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
  return instance.subscribe(draw);
}

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

/**
 * What a styled element draws on a fader as it connects, and how it takes it
 * off: the styled custom element (`audio-ui/fader/element.ts`) sets it on
 * the fader's class, `Root.look`.
 */
type Look = (
  root: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) => () => void;

/**
 * Wears the fader's look, if a styled element gave it one, once the modules
 * that import this one have run, and takes it off with `stop` when the
 * fader leaves.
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
    events: { onValueChange: "input", onValueCommit: "change" },
    kinds: {
      format: jsonAttribute,
      locale: "string",
      orientation: "string",
    },
    // `format` is also a property, over the attribute: Intl options as JSON in HTML, a function from a script.
    properties: ["format"],
    render: (el, instance) => wearLook(el, instance, drawValue(el, instance)),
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
  "value-input": {
    display: "contents",
    tag: "audio-ui-fader-value-input",
    target: wrappedChild("input"),
  },
});
