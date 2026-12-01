/** How each part of a component is drawn, by its `data-slot`: what the styled components export as `<name>Parts`. */
export type PartClasses = Readonly<Record<string, string>>;
/** The same by size, as `<name>Sizes`: a part, then a size. */
export type SizeClasses = Readonly<
  Record<string, Readonly<Record<string, string>>>
>;

/**
 * A bench's shim, not the registry's way: the web adapters ship no classes of
 * their own, so a page dresses them here. The adapter should carry them, as
 * the React component does.
 *
 * Gives the parts of a custom element the classes the React component gives
 * its own, so a custom element and its React twin are drawn by the same
 * strings. A part is found by its `data-slot`, also when an adapter makes it
 * later. Returns how to stop.
 */
export function dress(
  root: Element,
  parts: PartClasses,
  sizes: SizeClasses = {},
  size = "default"
) {
  const dressed = new WeakSet<Element>();
  const apply = (element: Element) => {
    const slot = element.getAttribute("data-slot");
    if (!slot || dressed.has(element)) {
      return;
    }
    const classes = `${parts[slot] ?? ""} ${sizes[slot]?.[size] ?? ""}`
      .split(" ")
      .filter(Boolean);
    if (classes.length > 0) {
      dressed.add(element);
      element.classList.add(...classes);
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
    attributeFilter: ["data-slot"],
    attributes: true,
    childList: true,
    subtree: true,
  });
  return () => observer.disconnect();
}
