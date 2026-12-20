/**
 * The timeline's look in the studio's Vue and web views, by `data-slot`: the
 * classes the styled React timeline writes on its parts, for the views that
 * draw the timeline's headless parts themselves.
 */

/** A fade's handle: a flat square at the clip's top corner with the fade's curve drawn in it. */
const FADE_HANDLE_CLASS =
  "top-(--clip-fade-top) z-20 size-4 cursor-ew-resize bg-background/90 text-muted-foreground outline-none hover:text-foreground data-dragging:text-foreground has-focus-visible:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 after:absolute after:-inset-0.5 pointer-coarse:after:-inset-2 [&>svg]:size-full";

export const timelineParts = Object.freeze({
  timeline:
    "[--timeline-grid-color:color-mix(in_oklab,var(--border)_70%,transparent)] [--timeline-grid-accent-color:color-mix(in_oklab,var(--foreground)_16%,transparent)] flex w-full min-w-0 flex-col data-disabled:opacity-50",
  "timeline-viewport":
    "bg-background relative min-h-0 min-w-0 overscroll-x-contain",
  "timeline-ruler":
    "h-7 border-b bg-background text-muted-foreground text-xs has-focus-visible:bg-muted shrink-0 cursor-pointer touch-none select-none data-disabled:pointer-events-none",
  "timeline-lane": "h-14 border-b bg-muted/30",
  "timeline-track-header":
    "w-(--timeline-header-width,11rem) border-e bg-background text-sm data-[selected]:bg-muted hover:[--timeline-track-header-z:30] focus-within:[--timeline-track-header-z:30]",
  "timeline-track-resize-handle":
    "-bottom-px inset-x-0 z-10 h-0.5 cursor-row-resize bg-primary/0 hover:bg-primary/40 has-focus-visible:bg-primary/60 data-[resizing]:bg-primary/60 absolute touch-none outline-none before:absolute before:inset-x-0 before:-top-2 before:bottom-0 before:content-['']",
  "timeline-mark":
    "border-s ps-1.5 tabular-nums pointer-events-none inset-y-0 flex items-center data-dragging:z-10",
  "timeline-playhead": "bg-primary pointer-events-none inset-y-0 w-px",
  "timeline-region":
    "bg-primary/25 ring-inset hover:bg-primary/35 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 @container/region inset-y-0 cursor-grab touch-none data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
  // Over a marker's label at the same place (z-10), under the sticky track headers (z-20).
  // Punch in and out are the loop's edges: the edge that punches is the recording colour, and wider.
  // The room to aim at grows away from the other handle, never over it.
  "timeline-region-handle":
    "bg-primary/60 transition-colors hover:bg-primary has-focus-visible:bg-primary active:bg-primary motion-reduce:transition-none absolute inset-y-0 z-15 w-0.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 in-data-punch-in:data-[edge=start]:w-1 in-data-punch-in:data-[edge=start]:bg-destructive in-data-punch-out:data-[edge=end]:w-1 in-data-punch-out:data-[edge=end]:bg-destructive after:absolute after:inset-y-0 data-[edge=end]:after:-right-1.5 data-[edge=end]:after:left-0 data-[edge=start]:after:right-0 data-[edge=start]:after:-left-1.5 pointer-coarse:data-[edge=end]:after:-right-3 pointer-coarse:data-[edge=start]:after:-left-3",
  "timeline-clip":
    "overflow-clip bg-primary/25 data-[selected]:bg-primary/40 after:pointer-events-none after:absolute after:inset-0 after:z-40 after:ring-1 after:ring-primary/60 after:ring-inset data-[selected]:after:ring-2 data-[selected]:after:ring-primary has-focus-visible:after:ring-2 has-focus-visible:after:ring-ring group/clip isolate inset-y-0 touch-none [--clip-fade-top:1.25rem] data-carried:z-10 data-dragging:z-10 data-disabled:cursor-not-allowed",
  "timeline-clip-header":
    "bg-primary/30 data-[selected]:bg-primary/50 relative z-10 flex h-5 cursor-grab border-primary/60 border-b items-center overflow-clip px-2 text-xs data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
  // In view while its clip scrolls out, as far as the clip goes: past the track headers, as wide as `--timeline-header-width`.
  "timeline-clip-title":
    "sticky left-2 min-w-0 truncate [[data-slot=timeline-track-header]~*_&]:left-[calc(var(--timeline-header-width,11rem)+0.5rem)]",
  "timeline-clip-handle":
    "bg-primary/0 hover:bg-primary/60 has-focus-visible:bg-primary absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 after:absolute after:-inset-x-1.5 after:inset-y-0 pointer-coarse:after:-inset-x-3",
  "timeline-clip-fade":
    "text-primary/60 [--clip-fade-shade:color-mix(in_oklab,var(--background)_55%,transparent)] overflow-visible [&_path]:[stroke-linecap:round] [&_path]:[stroke-width:1px] !top-[calc(var(--clip-fade-top)-0.5px)] !h-[calc(100%-var(--clip-fade-top)+0.5px)]",
  "timeline-ticks":
    "select-none text-[0.625rem] text-muted-foreground tabular-nums *:top-auto *:bottom-0 *:h-1 *:border-s *:border-foreground/30 *:whitespace-nowrap [&>[data-major]]:h-full [&>[data-major]]:ps-1 [&>[data-major]]:leading-5",
  "timeline-scrollbar":
    "h-2 w-full shrink-0 cursor-pointer border-y bg-muted data-whole:cursor-default has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
  "timeline-track-scrollbar":
    "w-2 shrink-0 cursor-pointer border-s bg-muted [&>[data-slot=timeline-track-scroll-thumb]]:min-h-2 [&>[data-slot=timeline-track-scroll-thumb]]:bg-foreground/25 [&>[data-slot=timeline-track-scroll-thumb]]:hover:bg-foreground/40 [&[hidden]]:hidden",
  "timeline-region-extent":
    "bg-primary pointer-events-none absolute start-0 bottom-0 h-0.5 w-[calc(var(--timeline-unit)*var(--timeline-length))] @min-[4rem]/range:hidden",
  "timeline-scroll-thumb":
    "inset-y-0 min-w-2 bg-foreground/25 hover:bg-foreground/40 in-data-whole:invisible",
  "timeline-clip-fade-handle": FADE_HANDLE_CLASS,
});
