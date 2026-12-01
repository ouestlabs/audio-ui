import { cn } from "@/lib/utils";

/** How each part of a component is drawn, by its `data-slot`: what the styled components export as `<name>Parts`. */
export type PartClasses = Readonly<Record<string, string>>;
/** The same by size, as `<name>Sizes`: a part, then a size. */
export type SizeClasses = Readonly<
  Record<string, Readonly<Record<string, string>>>
>;

/** The attribute a table's `slot[attribute]` entry reads: `data-beat` for `sequencer-cell[data-beat]`. */
const ATTRIBUTE = /^[^[]+\[([a-z-]+)\]$/;

/**
 * A bench's shim, not the registry's way: the web adapters ship no classes of
 * their own, so a page dresses them here. The adapter should carry them, as
 * the React component does.
 *
 * Gives the parts of a custom element the classes the React component gives
 * its own, so a custom element and its React twin are drawn by the same
 * strings: the table's, then the size's, then the author's own, merged as
 * `cn` merges them. A part is found by its `data-slot`, also when an adapter
 * makes it later, and an entry such as `sequencer-cell[data-beat]` follows its
 * attribute. Returns how to stop.
 */
export function dress(
  root: Element,
  parts: PartClasses,
  sizes: SizeClasses = {},
  size = "default"
) {
  const authored = new WeakMap<Element, string>();
  const watched = [
    ...new Set(
      Object.keys(parts).flatMap((key) => ATTRIBUTE.exec(key)?.[1] ?? [])
    ),
  ];
  const apply = (element: Element) => {
    const slot = element.getAttribute("data-slot");
    if (!slot) {
      return;
    }
    if (!authored.has(element)) {
      authored.set(element, element.getAttribute("class") ?? "");
    }
    const variants = Object.keys(parts)
      .filter((key) => key.startsWith(`${slot}[`))
      .filter((key) => {
        const attribute = ATTRIBUTE.exec(key)?.[1];
        return attribute ? element.hasAttribute(attribute) : false;
      })
      .map((key) => parts[key]);
    const next = cn(
      parts[slot],
      sizes[slot]?.[size],
      ...variants,
      authored.get(element)
    );
    if (next && next !== element.getAttribute("class")) {
      element.setAttribute("class", next);
    }
  };
  const all = () => {
    apply(root);
    for (const element of root.querySelectorAll("[data-slot]")) {
      apply(element);
    }
  };
  all();
  const observer = new MutationObserver(all);
  observer.observe(root, {
    attributeFilter: ["data-slot", ...watched],
    attributes: true,
    childList: true,
    subtree: true,
  });
  return () => observer.disconnect();
}
