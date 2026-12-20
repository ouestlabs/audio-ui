import { createParts, wrappedButton } from "@ui-sdk/web";
import { pad } from "@/primitives/pad";

/**
 * What a styled element draws on a grid as it connects, and how it takes it
 * off: the styled custom element (`audio-ui/pad/element.ts`) sets it on
 * the grid's class, `Root.look`.
 */
type Look = (
  root: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) => () => void;

/**
 * Wears the grid's look, if a styled element gave it one, once the modules
 * that import this one have run, and takes it off with `stop` when the
 * grid leaves.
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

/**
 * The whole web adapter of the pad grid: a tag for each part. A pad's own
 * element is a wrapper, and the button inside it is the pad: it takes the
 * focus, the keys and the state attributes.
 */
export const parts = createParts(pad, {
  item: {
    display: "contents",
    tag: "audio-ui-pad-item",
    target: wrappedButton,
  },
  root: {
    display: "block",
    events: { onPadOff: "padoff", onPadOn: "padon" },
    render: (el, instance) => wearLook(el, instance),
    kinds: { activePads: (value) => (value ? JSON.parse(value) : undefined) },
    tag: "audio-ui-pad",
  },
});
