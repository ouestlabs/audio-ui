import { PanelLeftIcon, SlidersHorizontalIcon } from "@audio-ui/icons/react";
import { useMatches } from "@tanstack/react-router";
import { useShortcutHint } from "@ui-sdk/react/shortcuts";
import { Suspense, useCallback, useMemo } from "react";
import {
  CustomizerContext,
  type CustomizerContextValue,
  useCustomizer,
} from "@/components/customizer/customizer-context";
import { CustomizerPanel } from "@/components/customizer/panel/panel";
import {
  Frame,
  FrameContent,
  FrameHeader,
} from "@/components/site/layout/frame";
import { CustomizerSkeleton } from "@/components/site/layout/framed-skeleton";
import {
  type Side,
  Sidebar,
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from "@/components/site/layout/sidebar";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useCustomizerScope } from "@/hooks/use-customizer-scope";
import { cn } from "@/lib/utils";

/** What the bar adds from `lg` while the navigation is shut, from the preference on the page: right from the first paint. */
const CLOSED_BLOCK = "hidden lg:[html[data-navigation=closed]_&]:block";
const CLOSED_FLEX = "hidden lg:[html[data-navigation=closed]_&]:flex";

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    /** The page's first screen fills the frame to its foot, as the home's editor does: the fade at the foot waits for a scroll. */
    fillsFrame?: boolean;
  }
}

const BOTH_SIDES: readonly Side[] = ["left", "right"];
const LEFT_SIDE: readonly Side[] = ["left"];

/**
 * The inset's place: an even margin all round, except where a sidebar already
 * leaves one, so both sides keep the same distance. Which sides is told by the
 * stylesheet (see `.inset-pane`), from the sidebars' preferences on the page,
 * so it is right on the first paint.
 */
function InsetPane({ children }: { children: React.ReactNode }) {
  return (
    <div className="inset-pane h-full min-h-0 min-w-0 p-2 pt-0 lg:pt-2">
      {children}
    </div>
  );
}

/** At the start of the bar: shows and hides the navigation sidebar. The P key and mod+B do the same. */
function NavigationToggle() {
  const { open, toggle, wide } = useSidebar();
  const hint = useShortcutHint("p mod+b");
  const press = useCallback(() => {
    toggle("left");
  }, [toggle]);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-controls={wide ? "site-navigation" : undefined}
            aria-expanded={open.left}
            aria-keyshortcuts={hint.ariaKeyshortcuts}
            aria-label="Toggle navigation"
            className="text-site-muted-foreground"
            onClick={press}
            size="icon"
            variant="outline"
          >
            <PanelLeftIcon aria-hidden />
          </Button>
        }
      />
      <TooltipContent className="flex items-center gap-2" side="bottom">
        {open.left ? "Hide" : "Show"} navigation <Kbd>P</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}

/** At the end of the bar: shows and hides the customizer. The C key does the same. */
function CustomizeToggle() {
  const { customizerOpen, toggleCustomizer } = useCustomizer();
  const { wide } = useSidebar();
  const hint = useShortcutHint("c");
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-controls={wide ? "site-customizer" : undefined}
            aria-expanded={customizerOpen}
            aria-keyshortcuts={hint.ariaKeyshortcuts}
            aria-label="Customize"
            className="text-site-muted-foreground"
            onClick={toggleCustomizer}
            size="icon"
            variant="outline"
          >
            <SlidersHorizontalIcon aria-hidden />
          </Button>
        }
      />
      <TooltipContent className="flex items-center gap-2" side="bottom">
        Customize <Kbd>C</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}

/** The customizer's state, for what reads it by its own context: its panel, the icons' grid, the bar's button. */
function CustomizerState({ children }: { children: React.ReactNode }) {
  const { open, setOpen, toggle } = useSidebar();
  const customizer = useMemo<CustomizerContextValue>(
    () => ({
      customizerOpen: open.right,
      setCustomizerOpen: (next) => setOpen("right", next),
      toggleCustomizer: () => toggle("right"),
    }),
    [open.right, setOpen, toggle]
  );
  return <CustomizerContext value={customizer}>{children}</CustomizerContext>;
}

/**
 * The framed layout of the docs and the icons: a navigation sidebar on
 * the left, the page in an inset frame (a bar, the page scrolling under it,
 * an optional footer) and the customizer in a sidebar on the right. The
 * reader resizes and shuts them, and they come back as they were left. Below
 * `lg` each slides over the page in a drawer, and the header keeps its menu.
 */
export function FramedLayout({
  closedEnd,
  closedStart,
  siteEnd,
  children,
  footer,
  nav,
  start,
}: {
  /** In the bar, from `lg`, while the navigation is shut: what its header held. */
  closedEnd?: React.ReactNode;
  closedStart?: React.ReactNode;
  /** In the bar, from `lg`, always: after the page's tools, set apart from them. */
  siteEnd?: React.ReactNode;
  children: React.ReactNode;
  /** Under the page, on the frame. */
  footer?: React.ReactNode;
  /** What the navigation sidebar holds. */
  nav: React.ReactNode;
  /** In the bar, after the navigation's button. */
  start?: React.ReactNode;
}) {
  // A page where nothing follows the customizer shows neither it nor its button.
  const scope = useCustomizerScope();
  const customizable = scope !== "none";
  const fillsFrame = useMatches({
    select: (matches) => matches.at(-1)?.staticData.fillsFrame === true,
  });

  return (
    <SidebarProvider
      className="h-[calc(100svh-var(--header-height))] min-h-0 flex-none [--sidebar-width:15rem] [--top-spacing:0]"
      data-customizable={customizable ? "" : undefined}
      data-framed-layout=""
      sides={customizable ? BOTH_SIDES : LEFT_SIDE}
    >
      <CustomizerState>
        <Sidebar
          className="text-sidebar-foreground"
          side="left"
          title="Navigation"
        >
          {nav}
        </Sidebar>
        <SidebarInset>
          <InsetPane>
            <Frame className="h-full">
              <FrameHeader
                className="min-h-11 shrink-0 flex-row items-center gap-2 px-2 py-1.5"
                data-agent-hidden=""
              >
                <NavigationToggle />
                <Separator className={CLOSED_BLOCK} orientation="vertical" />
                <div className={CLOSED_BLOCK}>{closedStart}</div>
                {start}
                <div className="ml-auto flex items-center gap-2">
                  <div className="hidden items-center gap-2 lg:flex">
                    <div className={cn("items-center gap-2", CLOSED_FLEX)}>
                      {closedEnd}
                      <Separator orientation="vertical" />
                    </div>
                    {siteEnd}
                  </div>
                  {customizable ? (
                    <>
                      <Separator
                        className="hidden lg:block"
                        orientation="vertical"
                      />
                      <CustomizeToggle />
                    </>
                  ) : null}
                </div>
              </FrameHeader>
              <FrameContent className="flex min-h-0 flex-1 flex-col [timeline-scope:--frame-y]">
                {/* The router names it by this id: it scrolls to the top on a new page and back to where it was on a page it saw. */}
                <div
                  className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto [scroll-timeline:--frame-y_y]"
                  data-scroll-restoration-id="page"
                >
                  {children}
                </div>
                <div aria-hidden="true" className="frame-fade-t" />
                <div
                  aria-hidden="true"
                  className="frame-fade-b"
                  data-fills-frame={fillsFrame ? "" : undefined}
                />
              </FrameContent>
              {footer}
            </Frame>
          </InsetPane>
        </SidebarInset>
        {/* The choices read the URL: their own boundary keeps the page around them rendered. */}
        {customizable ? (
          <Sidebar
            description={
              scope === "icons"
                ? "Pick the weight and the size, then copy or save the icon."
                : "Adjust the style, colors, fonts, and other design system options."
            }
            side="right"
            title="Customize"
          >
            <Suspense fallback={<CustomizerSkeleton />}>
              <CustomizerPanel />
            </Suspense>
          </Sidebar>
        ) : null}
      </CustomizerState>
    </SidebarProvider>
  );
}
