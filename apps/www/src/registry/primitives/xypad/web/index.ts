import { createParts } from "@ui-sdk/web";
import { viewOf, type XYPadState, xypad } from "@/primitives/xypad";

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
      writeText(value, view.formattedPair);
    }
  };
  draw();
  queueMicrotask(draw);
  return instance.subscribe(draw);
}

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

/**
 * What a styled element draws on a pad as it connects, and how it takes it
 * off: the styled custom element (`audio-ui/xypad/element.ts`) sets it on
 * the pad's class, `Root.look`.
 */
type Look = (
  root: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) => () => void;

/**
 * Wears the pad's look, if a styled element gave it one, once the modules
 * that import this one have run, and takes it off with `stop` when the
 * pad leaves.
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
    // `format` is also a property, over the attribute: Intl options as JSON in HTML, a function from a script.
    properties: ["format"],
    render: (el, instance) => wearLook(el, instance, drawValue(el, instance)),
    state: {
      value: {
        get: (api) => api.value(),
        set: (api, value: { x: number; y: number }) => api.set(value),
      },
    },
    tag: "audio-ui-xypad",
  },
  // The thumb is the pad's one focusable part: a slider of two axes, named by its `aria-label`.
  thumb: { display: "block", tag: "audio-ui-xypad-thumb" },
  value: "audio-ui-xypad-value",
});
