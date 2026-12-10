import { useLocation } from "@tanstack/react-router";
import { usePreference } from "@ui-sdk/react/preferences";
import {
  mergeProps,
  type RenderProp,
  renderElement,
} from "@ui-sdk/react/primitive";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import {
  type ComponentProps,
  createContext,
  type MouseEvent,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { outsideTypeahead } from "@/lib/site/outside-typeahead";
import { customizer, navigation } from "@/lib/site/sidebars";
import { cn } from "@/lib/utils";

export type Side = "left" | "right";

const COLUMNS: Record<Side, { enter: string; id: string; width: string }> = {
  left: { enter: "slide-in-from-left-4", id: "site-navigation", width: "w-60" },
  right: {
    enter: "slide-in-from-right-4",
    id: "site-customizer",
    width: "w-64",
  },
};

/** On a narrow window, the sheet a sidebar slides in: the customizer's takes the whole width of a phone. */
const SHEETS: Record<Side, string> = {
  left: "gap-0 bg-sidebar p-0 text-sidebar-foreground",
  right: "w-full! gap-0",
};

const PREFERENCES = { left: navigation, right: customizer };

const WIDE = "(min-width: 1024px)";

function subscribeWide(onChange: () => void) {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

/** Whether the window is wide enough for the sidebars to sit beside the page, rather than slide over it. */
function useWide() {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => true
  );
}

interface SidebarState {
  drawer: Side | null;
  /** The sidebars the reader opened or shut on this page: only they ease in, never one drawn as it was left. */
  moved: Partial<Record<Side, true>>;
  open: Record<Side, boolean>;
  setDrawer: (side: Side | null) => void;
  setOpen: (side: Side, open: boolean) => void;
  toggle: (side: Side) => void;
  wide: boolean;
}

const SidebarContext = createContext<SidebarState | null>(null);

export function useSidebar() {
  const state = use(SidebarContext);
  if (state === null) {
    throw new Error("Sidebar parts need a SidebarProvider.");
  }
  return state;
}

/**
 * The columns of the page: a sidebar on each side of `SidebarInset`, which the
 * reader shuts and which come back as they were left. Shut or open is a
 * preference, so it is drawn from the first paint. On a narrow window a
 * sidebar slides over the page. `mod+b` and `p` show and hide the navigation,
 * `c` the customizer.
 */
export function SidebarProvider({
  className,
  sides,
  ...props
}: ComponentProps<"div"> & { sides: readonly Side[] }) {
  const wide = useWide();
  const left = usePreference(navigation).value;
  const right = usePreference(customizer).value;
  const [drawer, setDrawer] = useState<Side | null>(null);
  const [moved, setMoved] = useState<Partial<Record<Side, true>>>({});
  const move = useCallback((side: Side) => {
    setMoved((done) => (done[side] ? done : { ...done, [side]: true }));
  }, []);

  if (wide && drawer !== null) {
    setDrawer(null);
  }

  // A page reached from the drawer's links is read without it.
  const pathname = useLocation({ select: (location) => location.pathname });
  useEffect(() => {
    if (pathname) {
      setDrawer(null);
    }
  }, [pathname]);

  const setOpen = useCallback(
    (side: Side, open: boolean) => {
      if (wide) {
        move(side);
        PREFERENCES[side].set(open ? "open" : "closed");
      } else {
        setDrawer(open ? side : null);
      }
    },
    [move, wide]
  );
  const toggle = useCallback(
    (side: Side) => {
      if (wide) {
        move(side);
        const shut = PREFERENCES[side].get().value === "closed";
        PREFERENCES[side].set(shut ? "open" : "closed");
      } else {
        setDrawer((shown) => (shown === side ? null : side));
      }
    },
    [move, wide]
  );

  const toggleNavigation = useCallback(() => {
    toggle("left");
  }, [toggle]);
  const toggleCustomizer = useCallback(() => {
    toggle("right");
  }, [toggle]);
  useShortcut("mod+b", toggleNavigation, {
    description: "Toggle navigation",
  });
  useShortcut("p", toggleNavigation, {
    description: "Toggle navigation",
    when: outsideTypeahead,
  });
  useShortcut(sides.includes("right") ? "c" : null, toggleCustomizer, {
    description: "Toggle customizer",
    when: outsideTypeahead,
  });

  const value = useMemo<SidebarState>(
    () => ({
      drawer,
      moved,
      open: wide
        ? { left: left === "open", right: right === "open" }
        : { left: drawer === "left", right: drawer === "right" },
      setDrawer,
      setOpen,
      toggle,
      wide,
    }),
    [drawer, left, moved, right, setOpen, toggle, wide]
  );

  return (
    <SidebarContext value={value}>
      <div className={cn("flex w-full", className)} {...props} />
    </SidebarContext>
  );
}

/** A sidebar of the page, named by `title`: a column on a wide window, a drawer over the page on a narrow one. */
export function Sidebar({
  children,
  className,
  description,
  side,
  title,
}: {
  children: ReactNode;
  className?: string;
  /** What the drawer holds, for a screen reader. */
  description?: string;
  side: Side;
  title: string;
}) {
  const { drawer, moved, open, setDrawer, wide } = useSidebar();
  const slide = useCallback(
    (shown: boolean) => {
      setDrawer(shown ? side : null);
    },
    [setDrawer, side]
  );
  // A link followed from the drawer shuts it at once, before its page has loaded.
  const followLink = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (
        event.target instanceof Element &&
        event.target.closest("a[href]") !== null
      ) {
        setDrawer(null);
      }
    },
    [setDrawer]
  );
  if (!wide) {
    return (
      <Sheet onOpenChange={slide} open={drawer === side}>
        <SheetContent
          className={SHEETS[side]}
          onClick={followLink}
          showCloseButton={false}
          side={side}
        >
          <SheetTitle className="sr-only">{title}</SheetTitle>
          {description ? (
            <SheetDescription className="sr-only">
              {description}
            </SheetDescription>
          ) : null}
          <div className="flex h-full w-full flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    );
  }
  // Shut, it has no width and leaves the tab order (`default.css`). The width changes at once, so the page is laid out once; what is shown eases in.
  return (
    <aside
      aria-label={title}
      className={cn(
        "shrink-0 overflow-hidden max-lg:hidden",
        COLUMNS[side].width
      )}
      data-slot="site-sidebar"
      id={COLUMNS[side].id}
    >
      <div
        className={cn(
          "flex h-full flex-col",
          COLUMNS[side].width,
          moved[side] &&
            open[side] && [
              "fade-in-0 animate-in duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none",
              COLUMNS[side].enter,
            ],
          className
        )}
      >
        {children}
      </div>
    </aside>
  );
}

/** The column between the sidebars, where the page itself is. */
export function SidebarInset({ children }: { children: ReactNode }) {
  return <div className="min-w-0 flex-1 overflow-hidden">{children}</div>;
}

export function SidebarContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "no-scrollbar flex min-h-0 flex-1 flex-col gap-0 overflow-auto",
        className
      )}
      data-slot="sidebar-content"
      {...props}
    />
  );
}

export function SidebarGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("relative flex w-full min-w-0 flex-col p-2", className)}
      data-slot="sidebar-group"
      {...props}
    />
  );
}

export function SidebarGroupLabel({
  className,
  render,
  ...props
}: ComponentProps<"div"> & { render?: RenderProp }) {
  return renderElement(
    "div",
    mergeProps(
      { "data-slot": "sidebar-group-label" },
      {
        className: cn(
          "flex h-8 shrink-0 items-center rounded-md px-2 font-medium text-sidebar-foreground/70 text-xs outline-hidden ring-sidebar-ring focus-visible:ring-2 [&>svg]:size-4 [&>svg]:shrink-0",
          className
        ),
      },
      props
    ),
    render
  );
}

export function SidebarGroupContent({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      className={cn("w-full text-sm", className)}
      data-slot="sidebar-group-content"
      {...props}
    />
  );
}

export function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      className={cn("flex w-full min-w-0 flex-col gap-0", className)}
      data-slot="sidebar-menu"
      {...props}
    />
  );
}

export function SidebarMenuItem({ className, ...props }: ComponentProps<"li">) {
  return (
    <li
      className={cn("group/menu-item relative", className)}
      data-slot="sidebar-menu-item"
      {...props}
    />
  );
}

export function SidebarMenuButton({
  className,
  isActive = false,
  render,
  ...props
}: ComponentProps<"button"> & { isActive?: boolean; render?: RenderProp }) {
  return renderElement(
    "button",
    mergeProps(
      {
        "data-active": isActive ? "" : undefined,
        "data-slot": "sidebar-menu-button",
      },
      {
        className: cn(
          "peer/menu-button group/menu-button flex h-8 w-full items-center gap-2 overflow-hidden rounded-md p-2 text-start text-sm outline-hidden ring-sidebar-ring hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-accent-foreground [&>span:last-child]:truncate [&_svg]:size-4 [&_svg]:shrink-0",
          className
        ),
      },
      props
    ),
    render
  );
}
