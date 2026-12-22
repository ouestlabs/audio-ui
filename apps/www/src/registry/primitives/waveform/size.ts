/**
 * `el`'s size as its last layout gave it: read once, then again only when it
 * is resized, so a painter that runs on every change of the store reads no
 * layout. `onResize` paints again with the new size.
 */
export function sizeOf(el: HTMLElement, onResize: () => void) {
  let size: { height: number; width: number } | undefined;
  const read = () => {
    size = { height: el.clientHeight, width: el.clientWidth };
    return size;
  };
  // The element's own window's, so an element in a frame is observed there.
  const Observer =
    el.ownerDocument.defaultView?.ResizeObserver ??
    (typeof ResizeObserver === "undefined" ? undefined : ResizeObserver);
  const observer = Observer
    ? new Observer(() => {
        read();
        onResize();
      })
    : undefined;
  observer?.observe(el);
  return {
    // With no observer to say when it changes, read each time.
    get: () => (observer ? (size ?? read()) : read()),
    stop: () => observer?.disconnect(),
  };
}
