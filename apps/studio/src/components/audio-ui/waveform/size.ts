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