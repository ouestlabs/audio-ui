import { PinIcon } from "@audio-ui/icons/react";
import * as React from "react";
import {
  Frame,
  FrameContent,
  FrameHeader,
} from "@/components/site/layout/frame";
import { Button } from "@/components/ui/button";
import { useFramework } from "@/hooks/use-framework";
import { cn } from "@/lib/utils";

const LINE_WIDTH_BY_DEPTH: Record<number, string> = {
  1: "w-4",
  2: "w-3",
  3: "w-2.5",
  4: "w-2",
  5: "w-2",
  6: "w-2",
};

function lineColor(isActive: boolean, isScrolledOver: boolean) {
  if (isActive) {
    return "bg-site-foreground";
  }
  return isScrolledOver ? "bg-site-foreground/60" : "bg-site-foreground/35";
}

const ACTIVE_HEADING_OFFSET = 120;

function useActiveItem(itemIds: string[]) {
  const [activeId, setActiveId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const elements = itemIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    let ticking = false;

    function activeAt(top: (element: Element) => number) {
      let current: string | null = null;
      for (const element of elements) {
        if (top(element) > ACTIVE_HEADING_OFFSET) {
          break;
        }
        current = element.id;
      }
      setActiveId(current);
    }

    function update() {
      ticking = false;
      activeAt((element) => element.getBoundingClientRect().top);
    }

    function onScroll(event: Event) {
      // Only a scroll that moves the headings: not a timeline's or a code block's scrolling inside the page.
      const { target } = event;
      if (
        ticking ||
        (target instanceof Element && !target.contains(elements[0] ?? null))
      ) {
        return;
      }
      ticking = true;
      requestAnimationFrame(update);
    }

    function syncFromHash() {
      const hashId = window.location.hash.slice(1);
      if (hashId && elements.some((element) => element.id === hashId)) {
        setActiveId(hashId);
        return true;
      }
      return false;
    }

    // The first look is an observer's, given the headings where the page is laid out anyway: a read here, while the page mounts, lays it out again.
    const first = new IntersectionObserver((entries, observer) => {
      observer.disconnect();
      const tops = new Map(
        entries.map((entry) => [entry.target, entry.boundingClientRect.top])
      );
      activeAt((element) => tops.get(element) ?? Number.POSITIVE_INFINITY);
    });
    if (!syncFromHash()) {
      for (const element of elements) {
        first.observe(element);
      }
    }

    const controller = new AbortController();
    const { signal } = controller;
    // The page scrolls inside the inset, not the window: capture reaches it.
    window.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
      signal,
    });
    window.addEventListener("resize", onScroll, { signal });
    window.addEventListener("hashchange", syncFromHash, { signal });

    return () => {
      first.disconnect();
      controller.abort();
    };
  }, [itemIds]);

  return activeId;
}

/**
 * The headings of the page that are on it: a block for another framework
 * (`<ForFrameworks>`) takes its headings with it. Read again whenever the
 * framework changes; all of them on the server and before the page hydrates.
 */
function useShownHeadings<Item extends { url: string }>(written: Item[]) {
  const [framework] = useFramework();
  // Which framework the headings were read for, with them.
  const [shown, setShown] = React.useState({ framework, items: written });
  React.useEffect(() => {
    const on = written.filter((item) =>
      document.getElementById(decodeURIComponent(item.url.slice(1)))
    );
    setShown({ framework, items: on.length === written.length ? written : on });
  }, [framework, written]);
  return shown.items;
}

export function DocsTableOfContents({
  toc: written,
  className,
}: {
  toc: {
    title?: React.ReactNode;
    url: string;
    depth: number;
  }[];
  className?: string;
}) {
  const toc = useShownHeadings(written);
  const [pinned, setPinned] = React.useState(false);
  const itemIds = React.useMemo(
    () => toc.map((item) => item.url.replace("#", "")),
    [toc]
  );
  const activeHeading = useActiveItem(itemIds);
  const activeIndex = toc.findIndex((item) => item.url === `#${activeHeading}`);
  const activeItemUrl = toc[activeIndex]?.url;
  const itemRefs = React.useRef<Map<string, HTMLLIElement> | null>(null);
  const togglePinned = React.useCallback(() => setPinned((prev) => !prev), []);
  // One callback for every entry: each names itself with data-url, and forgets itself on unmount.
  const registerItem = React.useCallback((element: HTMLLIElement | null) => {
    const url = element?.dataset.url;
    if (!(element && url)) {
      return;
    }
    itemRefs.current ??= new Map();
    itemRefs.current.set(url, element);
    return () => {
      itemRefs.current?.delete(url);
    };
  }, []);

  React.useEffect(() => {
    if (!(pinned && activeItemUrl)) {
      return;
    }
    itemRefs.current
      ?.get(activeItemUrl)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [pinned, activeItemUrl]);

  if (!toc?.length) {
    return null;
  }

  return (
    <div
      className={cn(
        "group/toc -translate-y-1/2 fixed top-1/2 right-4 z-40 beside-customizer:right-66",
        className
      )}
      data-pinned={pinned}
    >
      <div className="relative flex flex-col items-end gap-3 py-2 before:absolute before:-inset-y-2 before:-inset-x-6 beside-customizer:before:-right-2 beside-customizer:before:-left-4 before:content-[''] transition-opacity duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/toc:opacity-0 group-hover/toc:duration-250 group-focus-within/toc:opacity-0 group-focus-within/toc:duration-250 group-data-[pinned=true]/toc:opacity-0 group-data-[pinned=true]/toc:duration-250">
        {toc.map((item, index) => (
          <span
            className={cn(
              "h-0.5 rounded-full transition-colors",
              LINE_WIDTH_BY_DEPTH[item.depth] ?? "w-2",
              lineColor(
                index === activeIndex,
                activeIndex !== -1 && index < activeIndex
              )
            )}
            key={item.url}
          />
        ))}
      </div>
      <nav className="-translate-y-1/2 pointer-events-none absolute top-1/2 right-0 w-60 origin-right scale-[0.97] opacity-0 transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/toc:pointer-events-auto group-hover/toc:scale-100 group-hover/toc:opacity-100 group-hover/toc:duration-250 group-focus-within/toc:pointer-events-auto group-focus-within/toc:scale-100 group-focus-within/toc:opacity-100 group-focus-within/toc:duration-250 group-data-[pinned=true]/toc:pointer-events-auto group-data-[pinned=true]/toc:scale-100 group-data-[pinned=true]/toc:opacity-100 group-data-[pinned=true]/toc:duration-250 motion-reduce:scale-100 motion-reduce:transition-opacity">
        <Frame className="max-h-[60vh] bg-[color-mix(in_oklab,var(--site-muted)_50%,var(--site-background))] shadow-lg">
          <FrameHeader className="shrink-0 flex-row items-center justify-between gap-2 py-1 pr-1 pl-2">
            <span className="font-medium text-site-muted-foreground text-xs">
              On This Page
            </span>
            <Button
              aria-label={pinned ? "Unpin outline" : "Pin outline"}
              aria-pressed={pinned}
              className={cn(
                "before:-inset-1.5 relative before:absolute before:content-['']",
                pinned ? "text-site-foreground" : "text-site-muted-foreground"
              )}
              onClick={togglePinned}
              size="icon-sm"
              variant="ghost"
            >
              <PinIcon aria-hidden="true" className="size-4" />
            </Button>
          </FrameHeader>
          <FrameContent className="flex min-h-0 flex-col">
            <ul className="no-scrollbar scroll-fade-y overflow-y-auto p-1">
              {toc.map((item, index) => (
                <li data-url={item.url} key={item.url} ref={registerItem}>
                  <Button
                    className={cn(
                      "w-full justify-start",
                      index === activeIndex && "underline"
                    )}
                    render={
                      <a href={item.url}>
                        <span className="truncate">{item.title}</span>
                      </a>
                    }
                    size="sm"
                    style={{ paddingLeft: `${(item.depth - 1) * 12 + 8}px` }}
                    variant={index === activeIndex ? "link" : "ghost"}
                  />
                </li>
              ))}
            </ul>
          </FrameContent>
        </Frame>
      </nav>
    </div>
  );
}
