import { cn } from "@/lib/utils";

/** shadcn's `buttonVariants`, written out so that Vue and the custom elements wear it with no React. */
const BUTTON =
  "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-3 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&_svg:not([class*='size-'])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0";
/** A ghost icon button, as `buttonVariants({ size: "icon-sm", variant: "ghost" })` draws it, merged as shadcn's `Button` merges it. */
export const ghostButton = cn(
  `${BUTTON} hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg`
);
const PLAY = cn(
  `${BUTTON} bg-primary text-primary-foreground hover:bg-primary/80 size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg`
);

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
    "h-3 cursor-pointer appearance-none bg-transparent outline-none disabled:cursor-default disabled:opacity-50 [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--primary)_var(--transport-played,0%),var(--muted)_var(--transport-played,0%))] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:box-border [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-ring [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:ring-ring/50 [&::-webkit-slider-thumb]:transition-[color,box-shadow] hover:[&::-webkit-slider-thumb]:ring-3 focus-visible:[&::-webkit-slider-thumb]:ring-3 active:[&::-webkit-slider-thumb]:ring-3 [&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-muted [&::-moz-range-progress]:h-1 [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-primary [&::-moz-range-thumb]:box-border [&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-ring [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:ring-ring/50 [&::-moz-range-thumb]:transition-[color,box-shadow] hover:[&::-moz-range-thumb]:ring-3 focus-visible:[&::-moz-range-thumb]:ring-3 active:[&::-moz-range-thumb]:ring-3 min-w-24 flex-1 @max-2xl/transport:hidden",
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
  hint: "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs has-data-[slot=kbd]:pr-1.5 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm w-fit max-w-xs origin-(--transform-origin) bg-foreground text-background",
  key: "bg-muted text-muted-foreground in-data-[slot=tooltip-content]:bg-background/20 in-data-[slot=tooltip-content]:text-background dark:in-data-[slot=tooltip-content]:bg-background/10 h-5 w-fit min-w-5 gap-1 rounded-sm px-1 font-sans text-xs font-medium [&_svg:not([class*='size-'])]:size-3 pointer-events-none inline-flex items-center justify-center select-none",
  // Its color and surface: the customizer's on the site, the theme's popover in a project.
  menu: [
    "data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-foreground/10 bg-popover text-popover-foreground min-w-32 rounded-lg p-1 shadow-md ring-1 duration-100 max-h-(--available-height) w-max origin-(--transform-origin) overflow-x-hidden overflow-y-auto outline-none data-closed:overflow-hidden",
    "",
  ].join(" "),
  "menu-indicator":
    "absolute right-2 flex items-center justify-center pointer-events-none",
  "menu-label":
    "text-muted-foreground px-1.5 py-1 text-xs font-medium data-inset:pl-7",
  "menu-item":
    "focus:bg-accent focus:text-accent-foreground focus:**:text-accent-foreground gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm data-inset:pl-7 [&_svg:not([class*='size-'])]:size-4 relative flex cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  "menu-radio-item":
    "focus:bg-accent focus:text-accent-foreground focus:**:text-accent-foreground gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm data-inset:pl-7 [&_svg:not([class*='size-'])]:size-4 relative flex cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  "menu-separator": "bg-border -mx-1 my-1 h-px",
});
