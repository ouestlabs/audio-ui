import { createParts, wrappedButton } from "@ui-sdk/web";
import {
  type PianoState,
  piano,
  pitchName,
  viewOf,
} from "@/components/audio-ui/piano/core";
import { cn } from "@/lib/utils";

/*
 * What the keyboard wears in this framework: the same classes as `react.tsx`
 * gives its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the keyboard is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the keyboard's props: the React piano applies
 * these classes, and `registry:build` writes them as plain CSS on the parts
 * for every other framework. The root carries `data-size`; a key, its
 * `data-color` and `data-selected`.
 */
export const pianoParts = Object.freeze({
  piano:
    "rounded-xl border border-transparent bg-card ring-1 ring-foreground/10 transition-[color,border-color,box-shadow,opacity] duration-150 ease-out hover:ring-3 hover:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 has-focus-visible:border-ring active:border-ring motion-reduce:transition-none [--piano-key-white:oklch(0.985_0_0)] [--piano-key-black:oklch(0.205_0_0)] w-full touch-none select-none overflow-hidden data-disabled:pointer-events-none data-disabled:opacity-50",
  "piano-key":
    "top-0 outline-none transition-colors duration-100 ease-out focus-visible:z-20 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset data-[color=white]:z-0 data-[color=white]:h-full data-[color=white]:border-[color:color-mix(in_oklab,var(--piano-key-black)_30%,transparent)] data-[color=white]:border-x data-[color=white]:bg-(--piano-key-white) data-[color=black]:z-10 data-[color=black]:h-[60%] data-[color=black]:rounded-b-[min(var(--radius-sm),4px)] data-[color=black]:bg-(--piano-key-black) data-[selected]:data-[color]:bg-primary motion-reduce:transition-none cursor-pointer",
});

/** The parts whose look changes with the keyboard's `data-size`, by size. */
export const pianoSizes = Object.freeze({
  piano: Object.freeze({
    default: "h-32",
    lg: "h-40",
    sm: "h-24",
  }),
});

const KEY = "audio-ui-piano-key";

/**
 * Makes one key for each pitch, unless the author wrote some: the keys of a
 * long keyboard are many, and they follow `min-pitch` and `max-pitch`. A key
 * the author writes carries its own `pitch` and its own content.
 */
function syncKeys(root: HTMLElement, pitches: readonly number[]) {
  const written = [...root.children].some(
    (child) => child.localName === KEY && !child.hasAttribute("data-generated")
  );
  if (written) {
    // Keys made before the author's were parsed give way to them.
    for (const child of [...root.children]) {
      if (child.localName === KEY && child.hasAttribute("data-generated")) {
        child.remove();
      }
    }
    return;
  }
  const generated = new Map(
    [...root.children]
      .filter((child) => child.hasAttribute("data-generated"))
      .map((child) => [Number(child.getAttribute("pitch")), child] as const)
  );
  for (const [pitch, element] of generated) {
    if (!pitches.includes(pitch)) {
      element.remove();
    }
  }
  for (const pitch of pitches) {
    if (!generated.has(pitch)) {
      const element = document.createElement(KEY);
      element.setAttribute("data-generated", "");
      element.setAttribute("pitch", String(pitch));
      element.appendChild(document.createElement("button"));
      root.appendChild(element);
    }
  }
}

/** Writes each label's text, the name of the pitch of the key it sits in. */
function writeLabels(root: HTMLElement) {
  for (const label of root.querySelectorAll("audio-ui-piano-label")) {
    const pitch = Number(label.closest(KEY)?.getAttribute("pitch"));
    if (Number.isFinite(pitch) && label.textContent !== pitchName(pitch)) {
      label.textContent = pitchName(pitch);
    }
  }
}

/**
 * What React renders as children, the keyboard draws here: a key for each
 * pitch, and the name in each label. The keyboard connects before its parts are parsed, so it draws again
 * once they bind.
 */
function draw(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  // A keyboard with `bare` wears nothing: another component, such as the roll's keys, dresses it.
  const bare = el.hasAttribute("bare");
  const size = el.getAttribute("size") ?? "default";
  if (!bare) {
    el.setAttribute("data-size", size);
    el.setAttribute(
      "class",
      cn(
        pianoParts.piano,
        pianoSizes.piano[size as keyof typeof pianoSizes.piano],
        el.getAttribute("class")
      )
    );
  }
  const paint = () => {
    syncKeys(el, viewOf(instance.get() as PianoState).pitches);
    writeLabels(el);
    for (const key of bare
      ? []
      : el.querySelectorAll('[data-slot="piano-key"]')) {
      if (!key.hasAttribute("data-worn")) {
        key.setAttribute("data-worn", "");
        key.setAttribute(
          "class",
          cn(pianoParts["piano-key"], key.getAttribute("class"))
        );
      }
    }
  };
  paint();
  queueMicrotask(paint);
  // The keys and labels an author writes may be parsed after the keyboard connects.
  const observer = new MutationObserver(paint);
  observer.observe(el, { childList: true, subtree: true });
  const unsubscribe = instance.subscribe(paint);
  return () => {
    observer.disconnect();
    unsubscribe();
  };
}

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

/**
 * The whole web adapter of the piano: a tag for each part. A key's own
 * element is a wrapper, and the button inside it is the key: it takes the
 * focus, the keys and the state attributes.
 */
export const parts = createParts(piano, {
  key: {
    display: "contents",
    tag: KEY,
    target: wrappedButton,
  },
  label: "audio-ui-piano-label",
  root: {
    display: "block",
    events: { onNoteOff: "noteoff", onNoteOn: "noteon" },
    kinds: {
      activeNotes: jsonAttribute,
      layout: "string",
      orientation: "string",
      pitches: jsonAttribute,
    },
    render: draw,
    tag: "audio-ui-piano",
  },
});
