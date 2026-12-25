import { useLocation } from "@tanstack/react-router";
import { usePreference } from "@ui-sdk/react/preferences";
import {
  mergeProps,
  type RenderProp,
  renderElement,
} from "@ui-sdk/react/primitive";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { cva, type VariantProps } from "class-variance-authority";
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
          data-agent-hidden=""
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
      data-agent-hidden=""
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

// The parts below are shadcn's sidebar parts, their `cn-*` classes resolved by the sheet of the style the customizer picks.

/** The top of a sidebar: the logo, the menus and the search. */
export function SidebarHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("cn-sidebar-header flex flex-col", className)}
      data-slot="sidebar-header"
      {...props}
    />
  );
}

export function SidebarContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "cn-sidebar-content flex min-h-0 flex-1 flex-col overflow-auto",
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
      className={cn(
        "cn-sidebar-group relative flex w-full min-w-0 flex-col",
        className
      )}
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
          "cn-sidebar-group-label flex shrink-0 items-center outline-hidden [&>svg]:shrink-0",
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
      className={cn("cn-sidebar-group-content w-full", className)}
      data-slot="sidebar-group-content"
      {...props}
    />
  );
}

export function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      className={cn("cn-sidebar-menu flex w-full min-w-0 flex-col", className)}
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

const sidebarMenuButtonVariants = cva(
  "cn-sidebar-menu-button peer/menu-button group/menu-button flex w-full items-center overflow-hidden outline-hidden disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&>span:last-child]:truncate [&_svg]:size-4 [&_svg]:shrink-0",
  {
    defaultVariants: { size: "default", variant: "default" },
    variants: {
      size: {
        default: "cn-sidebar-menu-button-size-default",
        lg: "cn-sidebar-menu-button-size-lg",
        sm: "cn-sidebar-menu-button-size-sm",
      },
      variant: {
        default: "cn-sidebar-menu-button-variant-default",
        outline: "cn-sidebar-menu-button-variant-outline",
      },
    },
  }
);

export function SidebarMenuButton({
  className,
  isActive = false,
  render,
  size = "default",
  variant = "default",
  ...props
}: ComponentProps<"button"> & {
  isActive?: boolean;
  render?: RenderProp;
} & VariantProps<typeof sidebarMenuButtonVariants>) {
  return renderElement(
    "button",
    mergeProps(
      {
        "data-active": isActive ? "" : undefined,
        "data-size": size,
        "data-slot": "sidebar-menu-button",
      },
      {
        className: cn(sidebarMenuButtonVariants({ size, variant }), className),
      },
      props
    ),
    render
  );
}
