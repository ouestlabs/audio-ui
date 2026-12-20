export const timelineParts = Object.freeze({
  timeline: "[--timeline-grid-color:color-mix(in_oklab,var(--border)_70%,transparent)] [--timeline-grid-accent-color:color-mix(in_oklab,var(--foreground)_16%,transparent)] flex w-full min-w-0 flex-col data-disabled:opacity-50",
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
  "timeline-playhead":
    "bg-primary pointer-events-none inset-y-0 w-px",
  "timeline-region":
    "bg-primary/25 ring-inset hover:bg-primary/35 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 @container/region inset-y-0 cursor-grab touch-none data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
  // Its true length against the ruler, while the region is drawn wider to keep its handles apart: half of it, and 32px.
  "timeline-region-extent":
    "bg-primary pointer-events-none absolute start-0 bottom-0 h-0.5 w-[calc(200%-64px)] @min-[4rem]/region:hidden",
  // Over a marker's label at the same place (z-10), under the sticky track headers (z-20). The edge that punches in or out is wider.
  // The room to aim at grows away from the other handle, never over it.
  "timeline-region-handle":
    "bg-primary/60 transition-colors hover:bg-primary has-focus-visible:bg-primary active:bg-primary motion-reduce:transition-none in-data-punch-in:data-[edge=start]:bg-destructive in-data-punch-out:data-[edge=end]:bg-destructive absolute inset-y-0 z-15 w-0.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 in-data-punch-in:data-[edge=start]:w-1 in-data-punch-out:data-[edge=end]:w-1 after:absolute after:inset-y-0 data-[edge=end]:after:-right-1.5 data-[edge=end]:after:left-0 data-[edge=start]:after:right-0 data-[edge=start]:after:-left-1.5 pointer-coarse:data-[edge=end]:after:-right-3 pointer-coarse:data-[edge=start]:after:-left-3",
  // Its outline is drawn over what it holds (a waveform, notes), from a layer of its own.
  "timeline-clip":
    "rounded-none overflow-clip bg-primary/25 data-[selected]:bg-primary/40 after:ring-1 after:ring-primary/60 after:ring-inset data-[selected]:after:ring-2 data-[selected]:after:ring-primary has-focus-visible:after:ring-2 has-focus-visible:after:ring-ring group/clip isolate inset-y-0 touch-none [--clip-fade-top:1.25rem] after:pointer-events-none after:absolute after:inset-0 after:z-40 after:rounded-[inherit] data-carried:z-10 data-dragging:z-10 data-disabled:cursor-not-allowed",
  "timeline-clip-header":
    "bg-primary/30 data-[selected]:bg-primary/50 border-primary/60 border-b relative z-10 flex h-5 cursor-grab items-center overflow-clip px-2 text-xs data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
  // In view while its clip scrolls out, as far as the clip goes: past the track headers, as wide as `--timeline-header-width`.
  "timeline-clip-title":
    "sticky left-2 min-w-0 truncate [[data-slot=timeline-track-header]~*_&]:left-[calc(var(--timeline-header-width,11rem)+0.5rem)]",
  "timeline-clip-handle":
    "bg-primary/0 hover:bg-primary/60 has-focus-visible:bg-primary absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 after:absolute after:-inset-x-1.5 after:inset-y-0 pointer-coarse:after:-inset-x-3",
  // It starts under the header (`--clip-fade-top`, set on the clip), and its drawing reaches half a pixel up, so the curve's 1px line lies on the header's border line.
  "timeline-clip-fade":
    "text-primary/60 [--clip-fade-shade:color-mix(in_oklab,var(--background)_55%,transparent)] !top-[calc(var(--clip-fade-top)-0.5px)] !h-[calc(100%-var(--clip-fade-top)+0.5px)] overflow-visible [&_path]:[stroke-linecap:round] [&_path]:[stroke-width:1px]",
  // A flat square at the clip's top corner with the fade's curve drawn in it: dragged for its length, clicked for the next curve.
  "timeline-clip-fade-handle":
    "bg-background/90 text-muted-foreground hover:text-foreground data-dragging:text-foreground has-focus-visible:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 top-(--clip-fade-top) z-20 size-4 cursor-ew-resize outline-none after:absolute after:-inset-0.5 pointer-coarse:after:-inset-2 [&>svg]:size-full",
  "timeline-ticks": "border-foreground/30 text-[0.625rem] text-muted-foreground",
  "timeline-scrollbar":
    "h-2 border-y bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50 w-full shrink-0 cursor-pointer data-whole:cursor-default",
  "timeline-scroll-thumb":
    "bg-foreground/25 hover:bg-foreground/40 inset-y-0 min-w-2 in-data-whole:invisible",
  "timeline-track-scrollbar":
    "w-2 border-s bg-muted [&>[data-slot=timeline-track-scroll-thumb]]:bg-foreground/25 [&>[data-slot=timeline-track-scroll-thumb]]:hover:bg-foreground/40 shrink-0 cursor-pointer [&[hidden]]:hidden [&>[data-slot=timeline-track-scroll-thumb]]:min-h-2",
});