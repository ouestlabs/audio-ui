import { useEffect, useRef } from "react";

/**
 * Where a framework other than React draws a component: a box the component
 * is mounted into when the page has loaded, and taken out of when this goes.
 * `mount` is the component's own, imported when it is needed.
 */
export function Mounted({
  className,
  mount,
}: {
  className?: string;
  mount: (into: Element) => Promise<{ remove: () => void }>;
}) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Each mount gets a box of its own, so one that is still loading when the effect runs again cannot take the next one's place.
    const host = document.createElement("div");
    into.current?.append(host);
    let remove: (() => void) | undefined;
    let gone = false;
    mount(host).then((made) => {
      if (gone) {
        made.remove();
        return;
      }
      ({ remove } = made);
    });
    return () => {
      gone = true;
      remove?.();
      host.remove();
    };
  }, [mount]);
  return <div className={className} ref={into} />;
}
