import { createParts } from "@ui-sdk/web";
import { channelView, type MeterState, meter } from "@/primitives/meter";

/** Writes the level's text as one text node's data, so a change restyles nothing else. */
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
 * What React renders as children, the meter draws here: each value part's
 * text, from the levels it holds. A live source writes the text itself, frame
 * by frame. The meter connects before its parts are parsed, so it draws again
 * once they bind.
 */
function drawValues(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  const draw = () => {
    const state = instance.get() as MeterState;
    for (const channel of el.querySelectorAll("audio-ui-meter-channel")) {
      const index = Number(channel.getAttribute("index"));
      const value = channel.querySelector("audio-ui-meter-value");
      if (value) {
        writeText(value, channelView(state, index).text);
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
 * What a styled element draws on a meter as it connects, and how it takes it
 * off: the styled custom element (`audio-ui/meter/element.ts`) sets it on
 * the meter's class, `Root.look`.
 */
type Look = (
  root: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) => () => void;

/**
 * Wears the meter's look, if a styled element gave it one, once the modules
 * that import this one have run, and takes it off with `stop` when the
 * meter leaves.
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

/** The whole web adapter of the meter: a tag for each part, and how attributes read. */
export const parts = createParts(meter, {
  channel: { display: "block", tag: "audio-ui-meter-channel" },
  indicator: { display: "block", tag: "audio-ui-meter-indicator" },
  label: "audio-ui-meter-label",
  mark: "audio-ui-meter-mark",
  peak: { display: "block", tag: "audio-ui-meter-peak" },
  root: {
    display: "block",
    kinds: {
      format: jsonAttribute,
      locale: "string",
      orientation: "string",
      peak: jsonAttribute,
      scale: (value) => value ?? undefined,
      value: jsonAttribute,
    },
    // `format` is also a property, over the attribute: Intl options as JSON in HTML, a function from a script.
    properties: ["format"],
    render: (el, instance) => wearLook(el, instance, drawValues(el, instance)),
    tag: "audio-ui-meter",
  },
  track: { display: "block", tag: "audio-ui-meter-track" },
  value: "audio-ui-meter-value",
});
