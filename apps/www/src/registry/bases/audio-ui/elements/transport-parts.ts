import { cn } from "@/registry/lib/utils";

/** shadcn's `buttonVariants`, written out so that Vue and the custom elements wear it with no React. */
const BUTTON =
  "cn-button group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0";
/** A ghost icon button, as `buttonVariants({ size: "icon-sm", variant: "ghost" })` draws it, merged as shadcn's `Button` merges it. */
export const ghostButton = cn(
  `${BUTTON} cn-button-variant-ghost cn-button-size-icon-sm`
);
const PLAY = cn(`${BUTTON} cn-button-variant-default cn-button-size-icon-sm`);

/**
 * How each part of the transport is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the options: `data-playing` and `data-loop`
 * on the root and the buttons, `aria-pressed` on the switches.
 */
export const transportParts = Object.freeze({
  transport:
    "@container/transport flex w-full min-w-0 items-center gap-3 @max-3xs/transport:gap-1",
  "transport-automation-arm": cn(
    ghostButton,
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-count-in": cn(
    ghostButton,
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-extra":
    "m-0 shrink-0 overflow-visible border-0 p-0 text-inherit not-in-data-extra-folded:static not-in-data-extra-folded:block not-in-data-extra-folded:bg-transparent in-data-extra-folded:rounded-lg in-data-extra-folded:bg-popover in-data-extra-folded:p-2.5 in-data-extra-folded:shadow-md in-data-extra-folded:ring-1 in-data-extra-folded:ring-foreground/10",
  "transport-loop": cn(
    ghostButton,
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-metronome": cn(
    ghostButton,
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-needle":
    "origin-[12.1px_15.1px] [transform-box:view-box] motion-safe:in-data-metronome:in-data-playing:rotate-(--transport-swing)",
  "transport-play": cn(PLAY, "[--icon-accent:currentColor]"),
  "transport-punch-in": cn(
    ghostButton,
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-punch-out": cn(
    ghostButton,
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-position":
    "w-16 shrink-0 font-mono text-sm tabular-nums in-data-counting:text-destructive",
  "transport-record": cn(
    ghostButton,
    "text-destructive aria-pressed:bg-destructive! aria-pressed:text-background! aria-pressed:[--icon-record:currentColor] motion-safe:data-counting:animate-pulse motion-safe:data-record-waiting:animate-pulse"
  ),
  "transport-rewind": ghostButton,
  "transport-seek":
    "cn-transport-seek min-w-24 flex-1 @max-2xl/transport:hidden",
  "transport-time":
    "whitespace-nowrap font-mono text-muted-foreground text-xs tabular-nums @max-2xl/transport:hidden",
});

/** The More menu's trigger, a ui component, named by `data-part`. */
export const transportMore = cn(
  ghostButton,
  "not-in-data-extra-folded:@min-lg/transport:hidden"
);

/** shadcn's tooltip and menu, written out so that Vue and the custom elements draw the bar's hints and its ⋯ menu as React does. */
export const transportChrome = Object.freeze({
  hint: "cn-tooltip-content w-fit max-w-xs origin-(--transform-origin) bg-foreground text-background",
  key: "cn-kbd pointer-events-none inline-flex items-center justify-center select-none",
  // Its color and surface: the customizer's on the site, the theme's popover in a project.
  menu: [
    "cn-dropdown-menu-content max-h-(--available-height) w-max origin-(--transform-origin) overflow-x-hidden overflow-y-auto outline-none data-closed:overflow-hidden",
    "cn-menu-target cn-menu-translucent",
  ].join(" "),
  "menu-indicator": "cn-dropdown-menu-item-indicator pointer-events-none",
  "menu-label": "cn-dropdown-menu-label",
  "menu-item":
    "cn-dropdown-menu-checkbox-item relative flex cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  "menu-radio-item":
    "cn-dropdown-menu-radio-item relative flex cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  "menu-separator": "cn-dropdown-menu-separator",
});
