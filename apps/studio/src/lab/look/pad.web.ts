import { createParts, wrappedButton } from "@ui-sdk/web";
import { pad } from "@/components/audio-ui/pad/core";
import { cn } from "@/lib/utils";

/*
 * What the pads wear in this framework: the same classes as `react.tsx` gives
 * its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the pads is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the props: the React pads apply these classes,
 * and `registry:build` writes them as plain CSS on the parts for every other
 * framework. The root reads its columns from `--pad-columns`.
 */
export const padParts = Object.freeze({
  pad: "grid w-full select-none grid-cols-[repeat(var(--pad-columns),minmax(0,1fr))] gap-2 data-disabled:opacity-50",
  "pad-item":
    "rounded-[min(var(--radius-md),10px)] border bg-muted/60 text-muted-foreground outline-none transition-[background-color,border-color,color,transform] duration-100 ease-out hover:not-data-active:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-selected:scale-[0.97] data-selected:border-primary data-selected:bg-[color-mix(in_oklab,var(--primary)_calc(55%_+_var(--pad-velocity,1)*45%),var(--muted))] data-selected:text-primary-foreground data-selected:duration-0 motion-reduce:transition-none motion-reduce:data-selected:scale-100 focus-visible:border-ring flex aspect-square min-w-0 cursor-pointer items-end justify-start p-2 text-left font-medium text-xs data-disabled:pointer-events-none",
});

/** Gives each pad of the grid the classes of its part, also those written later. */
function wear(
  el: HTMLElement,
  _instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  el.setAttribute("class", cn(padParts.pad, el.getAttribute("class")));
  const dress = () => {
    for (const item of el.querySelectorAll('[data-slot="pad-item"]')) {
      if (!item.hasAttribute("data-worn")) {
        item.setAttribute("data-worn", "");
        item.setAttribute(
          "class",
          cn(padParts["pad-item"], item.getAttribute("class"))
        );
      }
    }
  };
  dress();
  queueMicrotask(dress);
  const observer = new MutationObserver(dress);
  observer.observe(el, { childList: true, subtree: true });
  return () => observer.disconnect();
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
    render: wear,
    kinds: { activePads: (value) => (value ? JSON.parse(value) : undefined) },
    tag: "audio-ui-pad",
  },
});
