import { useLocation } from "@tanstack/react-router";
import {
  Drawer,
  DrawerBackdrop,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer";
import { usePreference } from "@ui-sdk/react/preferences";
import {
  mergeProps,
  type RenderProp,
  renderElement,
} from "@ui-sdk/react/primitive";
import {
  createResizableController,
  Resizable,
  ResizableHandle,
  ResizablePanel,
} from "@ui-sdk/react/resizable";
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
import { outsideTypeahead } from "@/lib/site/outside-typeahead";
import { customizer, navigation } from "@/lib/site/sidebars";
import { cn } from "@/lib/utils";

export type Side = "left" | "right";

const PANELS: Record<Side, string> = {
  left: "site-navigation",
  right: "site-customizer",
};

const PREFERENCES = { left: navigation, right: customizer };

const SIZES: Record<
  Side,
  { defaultSize: `${number}px`; maxSize: `${number}px`; minSize: `${number}px` }
> = {
  left: { defaultSize: "240px", maxSize: "360px", minSize: "200px" },
  right: { defaultSize: "256px", maxSize: "400px", minSize: "240px" },
};

/** What a reader does to a column, as against the layout ui-sdk restores or a sidebar's button sets. */
const MOVES = new Set(["collapse", "drag", "step-key"]);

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
 * The columns of the page: a sidebar on each side of `SidebarInset`, which
 * the reader resizes or shuts, and which come back as they were left. Shut or
 * open is a preference, so it is drawn from the first paint; the widths are
 * the layout ui-sdk keeps, back once the page is hydrated. On a narrow window
 * a sidebar slides over the page. `mod+b` and `p` show and hide the
 * navigation, `c` the customizer.
 */
export function SidebarProvider({
  className,
  sides,
  ...props
}: Omit<
  ComponentProps<typeof Resizable>,
  "autoSaveId" | "controller" | "onLayoutChange" | "onLayoutCommit"
> & { sides: readonly Side[] }) {
  const wide = useWide();
  const controller = useMemo(() => createResizableController(), []);
  const left = usePreference(navigation).value;
  const right = usePreference(customizer).value;
  const [drawer, setDrawer] = useState<Side | null>(null);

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

  // The layout follows the preference: the one restored, or chosen in another tab.
  useEffect(() => {
    if (!wide) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      for (const side of sides) {
        const shut = (side === "left" ? left : right) === "closed";
        if (controller.isCollapsed(PANELS[side]) !== shut) {
          if (shut) {
            controller.collapse(PANELS[side]);
          } else {
            controller.expand(PANELS[side]);
          }
        }
      }
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [controller, left, right, sides, wide]);

  // And the reader's own moves are kept as the preference.
  const follow = useCallback(
    (_layout: number[], { reason }: { reason: string }) => {
      if (!MOVES.has(reason)) {
        return;
      }
      for (const side of sides) {
        PREFERENCES[side].set(
          controller.isCollapsed(PANELS[side]) ? "closed" : "open"
        );
      }
    },
    [controller, sides]
  );

  const setOpen = useCallback(
    (side: Side, open: boolean) => {
      if (wide) {
        PREFERENCES[side].set(open ? "open" : "closed");
      } else {
        setDrawer(open ? side : null);
      }
    },
    [wide]
  );
  const toggle = useCallback(
    (side: Side) => {
      if (wide) {
        const shut = PREFERENCES[side].get().value === "closed";
        PREFERENCES[side].set(shut ? "open" : "closed");
      } else {
        setDrawer((shown) => (shown === side ? null : side));
      }
    },
    [wide]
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
      open: wide
        ? { left: left === "open", right: right === "open" }
        : { left: drawer === "left", right: drawer === "right" },
      setDrawer,
      setOpen,
      toggle,
      wide,
    }),
    [drawer, left, right, setOpen, toggle, wide]
  );

  return (
    <SidebarContext value={value}>
      <Resizable
        autoSaveId="site-columns"
        className={cn("w-full", className)}
        controller={controller}
        onLayoutChange={follow}
        onLayoutCommit={follow}
        {...props}
      />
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
  const { drawer, setDrawer, wide } = useSidebar();
  const slide = useCallback(
    (open: boolean) => {
      setDrawer(open ? side : null);
    },
    [setDrawer, side]
  );
  // A link followed from the drawer shuts it at once, before its page has loaded.
  const followLink = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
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
      <Drawer onOpenChange={slide} open={drawer === side} side={side}>
        <DrawerBackdrop className="fixed inset-0 bg-black/30" />
        <DrawerContent
          className="flex h-full w-80 max-w-[85vw] flex-col overflow-hidden bg-site-background text-site-foreground shadow-lg outline-none"
          onClick={followLink}
        >
          <DrawerTitle className="sr-only">{title}</DrawerTitle>
          {description ? (
            <DrawerDescription className="sr-only">
              {description}
            </DrawerDescription>
          ) : null}
          {children}
        </DrawerContent>
      </Drawer>
    );
  }
  const handle = (
    <ResizableHandle
      aria-label={`Resize ${title.toLowerCase()}`}
      className="w-px bg-transparent outline-none transition-colors focus-visible:bg-ring data-dragging:bg-ring data-hovering:bg-site-border max-lg:hidden"
    />
  );
  return (
    <>
      {side === "right" ? handle : null}
      <ResizablePanel
        className="overflow-hidden max-lg:hidden"
        collapsible
        id={PANELS[side]}
        {...SIZES[side]}
      >
        <aside
          aria-label={title}
          className={cn("flex h-full flex-col", className)}
          data-slot="site-sidebar"
        >
          {children}
        </aside>
      </ResizablePanel>
      {side === "left" ? handle : null}
    </>
  );
}

/** The column between the sidebars, where the page itself is. */
export function SidebarInset({ children }: { children: ReactNode }) {
  return (
    <ResizablePanel className="overflow-hidden" id="site-inset" minSize="360px">
      {children}
    </ResizablePanel>
  );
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
