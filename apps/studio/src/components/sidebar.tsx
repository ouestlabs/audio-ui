import { SidebarSimpleIcon } from "@phosphor-icons/react";
import { createResizableController } from "@ui-sdk/react/resizable";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { cn } from "cn";
import {
  type ComponentProps,
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { cx } from "@/lib/cx";
import { outsideTypeahead } from "@/lib/site/outside-typeahead";
import {
  layoutStorage,
  readSavedLayout,
  useFirstSize,
} from "@/lib/site/saved-layout";
import { useWide } from "@/lib/site/use-wide";

type Side = "left" | "right";

interface SidebarState {
  desktop: boolean;
  drawer: Side | null;
  open: Record<Side, boolean>;
  reset: (side: Side) => void;
  saved: Partial<Record<Side, number>>;
  setDrawer: (side: Side | null) => void;
  toggle: (side: Side) => void;
}

const panelId = (side: Side) => `sidebar-${side}`;

const defaultSizes: Record<Side, `${number}px`> = {
  left: "224px",
  right: "360px",
};

const COLUMNS = "sidebar-columns";
const BOTH_SIDES: Side[] = ["left", "right"];

function readSaved(sides: Side[]): Partial<Record<Side, number>> {
  const panels = [
    ...(sides.includes("left") ? [panelId("left")] : []),
    "sidebar-inset",
    ...(sides.includes("right") ? [panelId("right")] : []),
  ];
  const layout = readSavedLayout(COLUMNS, panels);
  return {
    left: layout?.[panels.indexOf(panelId("left"))],
    right: layout?.[panels.indexOf(panelId("right"))],
  };
}

const SidebarContext = createContext<SidebarState | null>(null);

function useSidebar() {
  const state = use(SidebarContext);
  if (state === null) {
    throw new Error("Sidebar parts need a SidebarProvider.");
  }
  return state;
}

/**
 * The columns of the page: a sidebar on each side of `SidebarInset`, which
 * a person resizes or shuts, and which come back as they were left. On a
 * narrow window a sidebar slides over the page instead.
 */
export function SidebarProvider({
  className,
  sides = BOTH_SIDES,
  ...props
}: Omit<ComponentProps<typeof ResizablePanelGroup>, "controller"> & {
  sides?: Side[];
}) {
  const desktop = useWide();
  const controller = useMemo(() => createResizableController(), []);
  const saved = useMemo(() => readSaved(sides), [sides]);
  const [open, setOpen] = useState({
    left: saved.left !== 0,
    right: saved.right !== 0,
  });
  const [drawer, setDrawer] = useState<Side | null>(null);

  if (desktop && drawer !== null) {
    setDrawer(null);
  }

  const read = useCallback(() => {
    const left = !controller.isCollapsed(panelId("left"));
    const right = !controller.isCollapsed(panelId("right"));
    setOpen((shown) =>
      shown.left === left && shown.right === right ? shown : { left, right }
    );
  }, [controller]);
  useEffect(() => {
    const frame = desktop ? requestAnimationFrame(read) : undefined;
    return () => {
      if (frame !== undefined) {
        cancelAnimationFrame(frame);
      }
    };
  }, [desktop, read]);

  const toggle = useCallback(
    (side: Side) => {
      if (!desktop) {
        setDrawer(side);
      } else if (controller.isCollapsed(panelId(side))) {
        controller.expand(panelId(side));
      } else {
        controller.collapse(panelId(side));
      }
    },
    [desktop, controller]
  );

  const reset = useCallback(
    (side: Side) => {
      controller.resize(panelId(side), defaultSizes[side]);
    },
    [controller]
  );

  const toggleLeft = useCallback(() => {
    toggle("left");
  }, [toggle]);
  const toggleRight = useCallback(() => {
    toggle("right");
  }, [toggle]);
  useShortcut("mod+b", toggleLeft, { description: "Toggle left sidebar" });
  useShortcut("o", toggleRight, {
    description: "Toggle right sidebar",
    when: outsideTypeahead,
  });

  const value = useMemo(
    () => ({ desktop, drawer, open, reset, saved, setDrawer, toggle }),
    [desktop, drawer, open, reset, saved, toggle]
  );

  return (
    <SidebarContext value={value}>
      <ResizablePanelGroup
        autoSaveId={COLUMNS}
        className={cx(
          "relative h-svh rounded-none border-0 inset-ring-0",
          className
        )}
        controller={controller}
        data-slot="sidebar-provider"
        onLayoutChange={read}
        onLayoutCommit={read}
        storage={layoutStorage}
        {...props}
      />
    </SidebarContext>
  );
}

/** A sidebar of the page, named by `title`: a column on a wide window, a drawer over the page on a narrow one. */
export function Sidebar({
  children,
  className,
  side = "left",
  title,
  ...props
}: Omit<ComponentProps<"aside">, "ref"> & { side?: Side; title: string }) {
  const { desktop, drawer, reset, saved, setDrawer } = useSidebar();
  const firstSize = useFirstSize(saved[side], defaultSizes[side]);
  const slide = useCallback(
    (next: boolean) => {
      setDrawer(next ? side : null);
    },
    [setDrawer, side]
  );
  const restore = useCallback(() => {
    reset(side);
  }, [reset, side]);
  if (!desktop) {
    return (
      <Drawer onOpenChange={slide} open={drawer === side} swipeDirection={side}>
        <DrawerContent {...props} className="w-80 max-w-[85vw] gap-0 p-0">
          <DrawerTitle className="sr-only">{title}</DrawerTitle>
          {children}
        </DrawerContent>
      </Drawer>
    );
  }
  const handle = (
    <ResizableHandle
      aria-label={`Resize ${title.toLowerCase()}`}
      className="max-lg:hidden"
      data-agent-hidden
      onReset={restore}
    />
  );
  return (
    <>
      {side === "right" && handle}
      <ResizablePanel
        className="overflow-hidden max-lg:hidden"
        collapsible
        defaultSize={firstSize}
        id={panelId(side)}
        maxSize={side === "left" ? "400px" : "640px"}
        minSize={side === "left" ? "200px" : "280px"}
      >
        <aside
          aria-label={title}
          className={cn(
            "flex h-full flex-col bg-sidebar text-sidebar-foreground",
            className
          )}
          data-slot="sidebar"
          {...props}
        >
          {children}
        </aside>
      </ResizablePanel>
      {side === "left" && handle}
    </>
  );
}

export function SidebarHeader({
  className,
  ...props
}: ComponentProps<"header">) {
  return (
    <header
      className={cn(
        "flex h-12 shrink-0 items-center gap-2 border-b px-3 in-data-[slot=sidebar-inset]:bg-sidebar in-data-[slot=sidebar-inset]:text-sidebar-foreground",
        className
      )}
      data-slot="sidebar-header"
      {...props}
    />
  );
}

export function SidebarContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-4 p-3", className)}
      data-slot="sidebar-content"
      {...props}
    />
  );
}

/** The column between the sidebars, where the page itself is. */
export function SidebarInset({ className, ...props }: ComponentProps<"div">) {
  return (
    <ResizablePanel
      className="overflow-hidden"
      id="sidebar-inset"
      minSize="360px"
    >
      <div
        className={cn("flex h-full min-w-0 flex-col bg-background", className)}
        data-slot="sidebar-inset"
        {...props}
      />
    </ResizablePanel>
  );
}

/** The button that shows or hides a sidebar, with `mod+b` for the left one and `o` for the right one. */
export function SidebarTrigger({
  label,
  side = "left",
  ...props
}: ComponentProps<typeof Button> & { label: string; side?: Side }) {
  const { desktop, drawer, open, toggle } = useSidebar();
  const press = useCallback(() => {
    toggle(side);
  }, [toggle, side]);
  return (
    <Hint label={label} shortcut={side === "left" ? "mod+b" : "o"}>
      <Button
        aria-controls={desktop ? panelId(side) : undefined}
        aria-expanded={desktop ? open[side] : drawer === side}
        aria-label={label}
        onClick={press}
        size="icon"
        variant="outline"
        {...props}
      >
        <SidebarSimpleIcon
          aria-hidden
          className={
            side === "right"
              ? "-scale-x-100 rtl:scale-x-100"
              : "rtl:-scale-x-100"
          }
        />
      </Button>
    </Hint>
  );
}
