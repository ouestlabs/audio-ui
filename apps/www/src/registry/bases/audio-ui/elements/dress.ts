import { cn } from "@/registry/lib/utils";

/** The classes of each part, by its `data-slot`. */
export type Parts = Readonly<Record<string, string>>;

/** The classes of the parts that change with the root's `data-size`, by part, then by size. */
export type Sizes = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** What a primitive's custom element shows: its state, and how to follow it. */
export interface Instance {
  get: () => object;
  subscribe: (listener: () => void) => () => void;
}

/** What a styled element draws on a root as it connects, from the state it shows, and how it takes it off. */
export type Look = (root: HTMLElement, instance: Instance) => () => void;

/**
 * Gives the root of a headless custom element its look: each root of its tag
 * wears it as it connects, and those that connected while the modules loaded.
 * Pass the class of the adapter's root, `parts.Root`.
 */
export function wear(Root: CustomElementConstructor | undefined, look: Look) {
  if (Root) {
    Object.assign(Root, { look });
  }
}

/** A key that names a part by more than its `data-slot`: an attribute it has, its size, or the part it is in (`piano-roll-keys piano-key`). */
const SELECTOR = /[\s[:]/;
const NAME = /^([a-z][\w-]*)/;
const ATTRIBUTE = /\[([\w-]+)/g;

/** A key as a selector: each name in it is a `data-slot`, and the last one is the part it dresses. */
function selectorOf(key: string) {
  const names = key.split(" ").map((token) => {
    const [, name = ""] = NAME.exec(token) ?? [];
    return { name, selector: token.replace(NAME, `[data-slot="${name}"]`) };
  });
  return {
    selector: names.map((name) => name.selector).join(" "),
    slot: names.at(-1)?.name ?? "",
  };
}

/**
 * Writes on the root and on every part inside it the classes its `data-slot`
 * wears, with those of the root's size and those of a key that names the part
 * by more than its slot (`sequencer-cell[data-beat]`,
 * `piano-roll-keys piano-key`), after the classes the author gave it, as the
 * React element merges its `className`: now, and on each part that comes, is
 * named, changes such an attribute or is given other classes later. The
 * parts inside what `skip` selects, another element of their own, are left
 * as they are. Returns how to stop.
 */
export function dress(
  root: HTMLElement,
  parts: Parts,
  sizes: Sizes = {},
  skip?: string
) {
  const qualified = Object.keys(parts)
    .filter((key) => SELECTOR.test(key))
    .map((key) => ({ key, ...selectorOf(key) }));
  const slots = new Set([
    ...Object.keys(parts).filter((key) => !SELECTOR.test(key)),
    ...qualified.map((q) => q.slot),
  ]);
  const own = new WeakMap<Element, string>();
  const written = new WeakMap<Element, string>();
  const classes = (element: Element) => {
    const slot = element.getAttribute("data-slot");
    if (!(slot && slots.has(slot)) || (skip && element.closest(skip))) {
      return;
    }
    const now = element.getAttribute("class") ?? "";
    if (!own.has(element) || written.get(element) !== now) {
      own.set(element, now);
    }
    const size = root.getAttribute("data-size") ?? "default";
    const next = cn(
      parts[slot],
      ...qualified
        .filter((q) => q.slot === slot && element.matches(q.selector))
        .map((q) => parts[q.key]),
      sizes[slot]?.[size],
      own.get(element)
    );
    written.set(element, next);
    if (now !== next) {
      element.setAttribute("class", next);
    }
  };
  const all = (from: Element) => {
    classes(from);
    for (const element of from.querySelectorAll("[data-slot]")) {
      classes(element);
    }
  };
  all(root);
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "childList") {
        for (const node of record.addedNodes) {
          if (node instanceof Element) {
            all(node);
          }
        }
      } else if (
        record.target === root &&
        record.attributeName === "data-size"
      ) {
        all(root);
      } else {
        classes(record.target as Element);
      }
    }
  });
  const attributes = new Set(["class", "data-size", "data-slot"]);
  for (const { key } of qualified) {
    for (const [, name] of key.matchAll(ATTRIBUTE)) {
      attributes.add(name ?? "");
    }
  }
  observer.observe(root, {
    attributeFilter: [...attributes],
    childList: true,
    subtree: true,
  });
  return () => observer.disconnect();
}

/** A part of the anatomy, named by its `data-slot`, with the attributes given. */
export function piece(
  tag: string,
  slot: string,
  attributes: Record<string, string> = {}
) {
  const element = document.createElement(tag);
  element.setAttribute("data-slot", slot);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

/** The attributes that name a control, moved from the root to the part that takes the focus. */
export function moveName(from: Element, to: Element) {
  for (const name of ["aria-describedby", "aria-label", "aria-labelledby"]) {
    const value = from.getAttribute(name);
    if (value !== null) {
      to.setAttribute(name, value);
      from.removeAttribute(name);
    }
  }
}

/** Whether a root holds only what was drawn for it, so it gets the React element's anatomy. */
export const unwritten = (root: Element) =>
  [...root.children].every((child) => child.hasAttribute("data-generated"));

/** A graduation: a value, or a value and its label. */
export type Mark = number | { label?: string; value: number };

/** The graduations of the root's `marks` attribute, as JSON. */
export const marksOf = (root: Element): Mark[] =>
  JSON.parse(root.getAttribute("marks") || "[]");

/** A mark's value and its label. */
export const markParts = (mark: Mark) =>
  typeof mark === "number"
    ? { label: undefined, value: mark }
    : { label: mark.label, value: mark.value };
