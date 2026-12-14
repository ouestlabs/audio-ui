export const HANDLE =
  "rounded-[min(var(--radius-sm),6px)] bg-primary/60 has-focus-visible:bg-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50 pointer-events-auto absolute inset-y-0 w-1.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 after:absolute after:-inset-x-1.5 after:inset-y-0 pointer-coarse:after:-inset-x-3";

/** A fade's corner of the selection. */
const FADE =
  "top-px z-10 hidden size-4 cursor-ew-resize bg-background/90 text-muted-foreground @min-[3rem]:not-[[hidden]]:block has-focus-visible:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 hover:text-foreground data-editing:text-foreground after:absolute after:-inset-0.5 pointer-coarse:after:-inset-2 [&>svg]:size-full";

/**
 * How each part of the waveform is drawn, by its `data-slot`: the React
 * waveform applies these classes, and `registry:build` writes them as plain
 * CSS on the parts for every other framework. A part's look follows its
 * attributes, never the waveform's props: the root carries `data-outside`
 * while the playhead is out of view, a region's handle its `data-edge`. The
 * `relative h-20 rounded-none-*` classes are the hooks each style draws.
 */
export const waveformParts = Object.freeze({
  // The level ruler stands beside the sound, the times under the sound alone.
  waveform:
    "group/waveform w-full min-w-0 data-disabled:cursor-not-allowed has-data-[slot=waveform-level-ruler]:grid has-data-[slot=waveform-level-ruler]:grid-cols-[minmax(0,1fr)_auto]",
  // Where the sound runs on past the window, the edges say so, and the control lends its layers the width they fade over.
  "waveform-control":
    "relative h-20 rounded-none col-start-1 relative w-full min-w-0 cursor-pointer touch-none select-none overflow-hidden has-[>[data-slot=waveform-edges][data-start]:not([hidden])]:[--waveform-fade-start:--spacing(6)] has-[>[data-slot=waveform-edges][data-end]:not([hidden])]:[--waveform-fade-end:--spacing(6)] has-focus-visible:ring-3 has-focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 data-loading:cursor-progress data-aiming:cursor-crosshair data-cue:cursor-col-resize data-[press=add]:cursor-copy data-[press=extend]:cursor-text data-[grab=move]:cursor-grab data-[grab=copy]:cursor-copy data-[grab=open]:cursor-col-resize data-dragging:data-[grab=move]:cursor-grabbing data-[gain=line]:cursor-ns-resize data-[gain=point]:cursor-move",
  // The shape of the sound, in the text colour: drawn by the waveform's `paint`.
  // Positioned, so it is drawn over the grid behind it.
  "waveform-wave":
    "pointer-events-none relative block size-full text-foreground/70 [mask-image:linear-gradient(to_right,transparent,black_var(--waveform-fade-start,0px),black_calc(100%_-_var(--waveform-fade-end,0px)),transparent)]",
  // Its silence is the ground under it, its loudest the text colour. Over the
  // wave's place, which a web host keeps while the wave is hidden.
  "waveform-spectrogram":
    "pointer-events-none absolute inset-0 block size-full text-foreground [mask-image:linear-gradient(to_right,transparent,black_var(--waveform-fade-start,0px),black_calc(100%_-_var(--waveform-fade-end,0px)),transparent)]",
  // A voice's notes on a piano's keys, its pitch line in the primary colour.
  "waveform-notes":
    "pointer-events-none absolute inset-0 block size-full text-foreground [--waveform-pitch:var(--primary)] [mask-image:linear-gradient(to_right,transparent,black_var(--waveform-fade-start,0px),black_calc(100%_-_var(--waveform-fade-end,0px)),transparent)]",
  // A take being recorded, over what it replaces.
  "waveform-take":
    "pointer-events-none absolute inset-0 block size-full text-destructive/80 [mask-image:linear-gradient(to_right,transparent,black_var(--waveform-fade-start,0px),black_calc(100%_-_var(--waveform-fade-end,0px)),transparent)]",
  "waveform-playhead":
    "inset-y-0 w-0.5 -translate-x-1/2 bg-primary group-data-outside/waveform:hidden",
  // Its edges part the sound from the times, there or not a thumb to drag.
  // The grid's lines are its own spans, at the ruler's times.
  "waveform-grid":
    "*:inset-y-0 *:w-px *:bg-foreground/5 [&>[data-major]]:bg-foreground/10 data-[grid=paper]:*:bg-foreground/10 data-[grid=paper]:[&>[data-fine]]:bg-foreground/5 data-[grid=paper]:[&>[data-major]]:bg-foreground/20",
  // Draws nothing itself: its `data-start` and `data-end` fade the sound's own layers, so the lines around the sound stay whole, on any ground.
  "waveform-edges": "",
  // Its marks are its own: the stretch that clips, where it crosses full scale, and what is past it.
  "waveform-clipping":
    "[&>[data-slot=waveform-clipping-stretch]]:h-0.5 [&>[data-slot=waveform-clipping-stretch]]:bg-destructive [&>[data-slot=waveform-clipping-over]]:bg-destructive/10 [&>[data-slot=waveform-clipping-cross]]:size-1.75 [&>[data-slot=waveform-clipping-cross]]:-translate-1/2 [&>[data-slot=waveform-clipping-cross]]:before:absolute [&>[data-slot=waveform-clipping-cross]]:before:inset-y-0 [&>[data-slot=waveform-clipping-cross]]:before:left-1/2 [&>[data-slot=waveform-clipping-cross]]:before:w-px [&>[data-slot=waveform-clipping-cross]]:before:-translate-x-1/2 [&>[data-slot=waveform-clipping-cross]]:before:bg-destructive [&>[data-slot=waveform-clipping-cross]]:after:absolute [&>[data-slot=waveform-clipping-cross]]:after:inset-x-0 [&>[data-slot=waveform-clipping-cross]]:after:top-1/2 [&>[data-slot=waveform-clipping-cross]]:after:h-px [&>[data-slot=waveform-clipping-cross]]:after:-translate-y-1/2 [&>[data-slot=waveform-clipping-cross]]:after:bg-destructive",
  // Its rows are its own spans, one a channel, and their lines, at the level ruler's levels: full scale and silence stronger.
  "waveform-level-lines":
    "[&>[data-edited]]:bg-foreground/[0.03] [&>*>*]:inset-x-0 [&>*>*]:h-px [&>*>*]:bg-foreground/5 [&>*>[data-full]]:bg-foreground/25 [&>*>[data-silence]]:bg-foreground/10 [&>*>[data-slot=waveform-level-aim]]:bg-foreground/40 data-[grid=paper]:[&>*]:border-foreground/20 data-[grid=paper]:[&>*]:border-y data-[grid=paper]:[&>*>*]:bg-foreground/10",
  // As its lines, with a label each: at an edge of its row, it stays inside. What is aimed at is a band as wide as the ruler, the line's end.
  "waveform-level-ruler":
    "w-9 select-none border-l text-[0.625rem] text-muted-foreground leading-none tabular-nums has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50 data-zoomable:cursor-ns-resize [&>[data-slot=waveform-gap]]:border-y [&>[data-slot=waveform-gap]]:bg-background [&>*>*]:right-1 [&>*>*]:-translate-y-1/2 [&>*>*]:whitespace-nowrap [&>*>[data-edge=top]]:translate-y-0.5 [&>*>[data-edge=bottom]]:-translate-y-[calc(100%+2px)] [&>*>[data-full]]:text-foreground [&>*>[data-slot=waveform-level-aim]]:inset-x-0 [&>*>[data-slot=waveform-level-aim]]:bg-foreground [&>*>[data-slot=waveform-level-aim]]:px-1 [&>*>[data-slot=waveform-level-aim]]:py-0.5 [&>*>[data-slot=waveform-level-aim]]:text-background [&>*>[data-slot=waveform-level-aim]]:whitespace-pre [&>*>[data-slot=waveform-level-aim]]:text-right",
  // Its strips are its own spans, over everything: each channel stands alone.
  "waveform-gaps":
    "z-20 [&>[data-slot=waveform-gap]]:border-y [&>[data-slot=waveform-gap]]:bg-background [&>[data-slot=waveform-muted]]:bg-background/70",
  // A track's name over its row, the edited one's stronger: on the strip behind it.
  "waveform-track-head":
    "z-30 flex max-w-full cursor-pointer items-center truncate px-2 text-left font-medium text-muted-foreground text-xs outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 data-edited:text-foreground data-colored:before:mr-1.5 data-colored:before:size-2 data-colored:before:rounded-full data-colored:before:bg-(--waveform-track-color) data-colored:before:content-[''] data-locked:cursor-not-allowed",
  // Beside its name, at the end of the strip: whether it is heard, heard alone, and left as it is.
  "waveform-track-mute":
    "z-30 flex w-5 cursor-pointer items-center justify-center font-medium text-[0.625rem] text-muted-foreground/60 leading-none outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 [&_svg]:size-3 right-11 aria-pressed:text-destructive",
  "waveform-track-solo":
    "z-30 flex w-5 cursor-pointer items-center justify-center font-medium text-[0.625rem] text-muted-foreground/60 leading-none outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 [&_svg]:size-3 right-6 aria-pressed:text-foreground",
  "waveform-track-lock":
    "z-30 flex w-5 cursor-pointer items-center justify-center font-medium text-[0.625rem] text-muted-foreground/60 leading-none outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 [&_svg]:size-3 right-1 aria-pressed:text-foreground",
  // The line under its row, dragged for its height.
  "waveform-track-foot":
    "z-30 cursor-row-resize outline-none hover:bg-border focus-visible:bg-ring",
  // How much of the tracks is seen, when they are more than fit.
  "waveform-track-scrollbar":
    "z-30 w-2 [&>[data-slot=waveform-track-scroll-thumb]]:rounded-full [&>[data-slot=waveform-track-scroll-thumb]]:bg-foreground/25 [&>[data-slot=waveform-track-scroll-thumb]]:hover:bg-foreground/40",
  // Its width tells whether its handles fit.
  "waveform-selection":
    "@container bg-primary/15 inset-y-0 data-band:bg-transparent",
  // A box of the spectrogram: its band of the time range, in each row it is in.
  "waveform-box":
    "z-10 has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50 [&_[data-slot=waveform-box-rect]]:bg-primary/20 [&_[data-slot=waveform-box-rect]]:outline [&_[data-slot=waveform-box-rect]]:outline-1 [&_[data-slot=waveform-box-rect]]:outline-primary",
  // A corner of the selection: the curve of its fade, against the line of the edge and never over it.
  "waveform-fade-in": `${FADE} ml-0.5`,
  "waveform-fade-out": `${FADE} -ml-0.5`,
  "waveform-gain":
    "top-0 z-10 hidden h-3 w-9 -translate-x-1/2 cursor-ns-resize rounded-full @min-[4.5rem]:not-[[hidden]]:block has-focus-visible:ring-3 has-focus-visible:ring-ring/50 before:absolute before:inset-x-2 before:top-1 before:h-1 before:rounded-full before:bg-primary/60 before:ring-1 before:ring-background hover:before:bg-primary data-editing:before:bg-primary pointer-coarse:h-6",
  // Its line, mirrored fainter under the middle, its points and the gain of one are its own.
  "waveform-gain-line":
    "z-10 text-foreground has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50 [&_[data-mirrored]]:opacity-40 [&_[data-slot=waveform-gain-point]]:size-2 [&_[data-slot=waveform-gain-point]]:-translate-1/2 [&_[data-slot=waveform-gain-point]]:border [&_[data-slot=waveform-gain-point]]:border-foreground [&_[data-slot=waveform-gain-point]]:bg-background [&_[data-slot=waveform-gain-point][data-selected]]:bg-foreground [&_[data-slot=waveform-gain-label]]:-mt-5 [&_[data-slot=waveform-gain-label]]:ml-2 [&_[data-slot=waveform-gain-label]]:whitespace-nowrap [&_[data-slot=waveform-gain-label]]:rounded-sm [&_[data-slot=waveform-gain-label]]:bg-foreground [&_[data-slot=waveform-gain-label]]:px-1 [&_[data-slot=waveform-gain-label]]:py-0.5 [&_[data-slot=waveform-gain-label]]:font-medium [&_[data-slot=waveform-gain-label]]:text-[0.625rem] [&_[data-slot=waveform-gain-label]]:text-background [&_[data-slot=waveform-gain-label]]:leading-none [&_[data-slot=waveform-gain-label]]:tabular-nums [&_[data-slot=waveform-gain-label][data-under]]:mt-2 [&_[data-slot=waveform-gain-label][data-before]]:-ml-2 [&_[data-slot=waveform-gain-label][data-before]]:-translate-x-full",
  // Over the selection, for the focus: the pointer carries it from anywhere in it.
  "waveform-move":
    "has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50",
  // Its own spans: what a handle does, under it, and the ramps of the edit being made.
  "waveform-edit":
    "z-10 text-foreground [&>[data-slot=waveform-edit-label]]:top-5 [&>[data-slot=waveform-edit-label]]:whitespace-nowrap [&>[data-slot=waveform-edit-label]]:rounded-sm [&>[data-slot=waveform-edit-label]]:bg-foreground [&>[data-slot=waveform-edit-label]]:px-1 [&>[data-slot=waveform-edit-label]]:py-0.5 [&>[data-slot=waveform-edit-label]]:font-medium [&>[data-slot=waveform-edit-label]]:text-[0.625rem] [&>[data-slot=waveform-edit-label]]:text-background [&>[data-slot=waveform-edit-label]]:leading-none [&>[data-slot=waveform-edit-label]]:tabular-nums [&>[data-handle=fade-out]]:-translate-x-full [&>[data-handle=gain]]:-translate-x-1/2",
  // The ranges and the carets beside the active one, its own spans: lighter, a range taken by its edges.
  "waveform-others":
    "*:inset-y-0 *:bg-primary/10 [&>[data-caret]]:w-px [&>[data-caret]]:bg-primary [&>*>*]:inset-y-0 [&>*>*]:w-px [&>*>*]:cursor-ew-resize [&>*>*]:bg-primary/60 [&>*>*]:after:absolute [&>*>*]:after:-inset-x-1.5 [&>*>*]:after:inset-y-0 [&>*>*]:hover:after:bg-primary/15 [&>*>[data-edge=end]]:right-0 [&>*>[data-edge=start]]:left-0",
  // Its lines are its own: the cue moved, or the one the keys are on, and fainter the ones it stays between.
  "waveform-warp":
    "z-10 has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50 [&_[data-slot=waveform-warp-line]]:inset-y-0 [&_[data-slot=waveform-warp-line]]:w-px [&_[data-slot=waveform-warp-line]]:bg-primary [&_[data-pinned]]:opacity-40",
  // Its lines are its own spans, one a cue, while the pointer aims.
  "waveform-cues": "*:inset-y-0 *:w-px *:bg-primary/40",
  // Its lines are its own spans, closed at both ends, each with its length on it or beside it.
  "waveform-measure":
    "font-medium text-[0.625rem] tabular-nums *:bottom-3 *:flex *:h-2 *:items-center *:justify-center *:border-foreground *:border-x *:before:absolute *:before:inset-x-0 *:before:h-px *:before:bg-foreground [&>*>*]:relative [&>*>*]:rounded-sm [&>*>*]:bg-foreground [&>*>*]:px-1 [&>*>*]:text-background [&>[data-beside]>*]:absolute [&>[data-beside=start]>*]:right-full [&>[data-beside=start]>*]:mr-1 [&>[data-beside=end]>*]:left-full [&>[data-beside=end]>*]:ml-1",
  // One colour for what is set, apart from the sound's ink and the selection's.
  "waveform-guides":
    "z-10 text-chart-4 [&>[data-quiet]]:opacity-35 [&_[data-slot=waveform-guide-label]]:whitespace-nowrap [&_[data-slot=waveform-guide-label]]:rounded-sm [&_[data-slot=waveform-guide-label]]:bg-chart-4 [&_[data-slot=waveform-guide-label]]:px-1 [&_[data-slot=waveform-guide-label]]:py-0.5 [&_[data-slot=waveform-guide-label]]:font-medium [&_[data-slot=waveform-guide-label]]:text-[0.625rem] [&_[data-slot=waveform-guide-label]]:text-background [&_[data-slot=waveform-guide-label]]:leading-none [&_[data-slot=waveform-guide-label]]:tabular-nums",
  // A band either side of the line, so the cue shows under a caret or an edge.
  "waveform-snap":
    "inset-y-0 w-2 -translate-x-1/2 bg-primary/25 before:absolute before:inset-x-0 before:top-0 before:h-2 before:bg-primary after:absolute after:inset-x-0 after:bottom-0 after:h-2 after:bg-primary",
  "waveform-selection-start":
    "has-focus-visible:ring-3 has-focus-visible:ring-ring/50 absolute inset-y-0 left-0 w-0.5 cursor-ew-resize bg-primary after:absolute after:-inset-x-1.5 after:inset-y-0 hover:after:bg-primary/15 pointer-coarse:after:-inset-x-3",
  "waveform-selection-end":
    "has-focus-visible:ring-3 has-focus-visible:ring-ring/50 absolute inset-y-0 right-0 w-0.5 cursor-ew-resize bg-primary after:absolute after:-inset-x-1.5 after:inset-y-0 hover:after:bg-primary/15 pointer-coarse:after:-inset-x-3",
  "waveform-scrollbar":
    "col-start-1 h-2 w-full cursor-pointer border-y bg-muted data-whole:cursor-default has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
  "waveform-scroll-thumb":
    "inset-y-0 min-w-2 bg-foreground/25 hover:bg-foreground/40 in-data-whole:invisible",
  // The ticks are the ruler's own spans: a major one carries its label.
  "waveform-ruler":
    "col-start-1 h-5 w-full select-none text-[0.625rem] text-muted-foreground tabular-nums *:top-0 *:h-1 *:border-border *:border-l *:whitespace-nowrap [&>[data-major]]:h-full [&>[data-major]]:pl-1 [&>[data-major]]:leading-5",
  "waveform-thumb": "inset-y-0 my-auto size-3.5 rounded-sm border-2 border-background bg-primary shadow-md group-data-outside/waveform:hidden",
  "waveform-region": "rounded-[min(var(--radius-sm),6px)] bg-primary/15 ring-1 ring-primary/40 ring-inset pointer-events-none inset-y-0",
  "waveform-region-start": HANDLE,
  "waveform-region-end": HANDLE,
  // The markers' names in a strip over the sound: a range's over its stretch, its ends to drag.
  "waveform-markers": [
    "col-start-1 h-6 w-full cursor-default select-none border-b text-xs has-focus-visible:ring-3 has-focus-visible:ring-inset has-focus-visible:ring-ring/50",
    "[&_[data-slot=waveform-marker-tag]]:inset-y-0.5 [&_[data-slot=waveform-marker-tag]]:flex [&_[data-slot=waveform-marker-tag]]:min-w-2 [&_[data-slot=waveform-marker-tag]]:cursor-pointer [&_[data-slot=waveform-marker-tag]]:items-center [&_[data-slot=waveform-marker-tag]]:rounded-r-sm [&_[data-slot=waveform-marker-tag]]:border-chart-3 [&_[data-slot=waveform-marker-tag]]:border-l-2 [&_[data-slot=waveform-marker-tag]]:px-1 [&_[data-slot=waveform-marker-tag]]:text-foreground [&_[data-slot=waveform-marker-tag][data-range]]:rounded-sm [&_[data-slot=waveform-marker-tag][data-range]]:border-r-2 [&_[data-slot=waveform-marker-tag][data-range]]:bg-chart-3/15 [&_[data-slot=waveform-marker-tag]:hover]:bg-chart-3/25 [&_[data-lit]]:bg-chart-3/25 [&_[data-slot=waveform-marker-tag][data-selected]]:bg-chart-3/35 [&_[data-numbered]]:text-muted-foreground [&_[data-elsewhere]]:opacity-50",
    "[&_[data-slot=waveform-marker-name]]:truncate [&_[data-naming]>[data-slot=waveform-marker-name]]:invisible [&_[data-naming]]:z-10 [&_[data-slot=waveform-marker-edge]]:inset-y-0 [&_[data-slot=waveform-marker-edge]]:hidden [&_[data-slot=waveform-marker-edge]]:w-2 [&_[data-slot=waveform-marker-edge]]:cursor-ew-resize [&_[data-range]>[data-slot=waveform-marker-edge]]:block [&_[data-edge=end]]:-right-1 [&_[data-edge=start]]:-left-1 [&_[data-slot=waveform-marker-field]]:absolute [&_[data-slot=waveform-marker-field]]:inset-y-0 [&_[data-slot=waveform-marker-field]]:left-0 [&_[data-slot=waveform-marker-field]]:w-32 [&_[data-slot=waveform-marker-field]]:rounded-sm [&_[data-slot=waveform-marker-field]]:bg-background [&_[data-slot=waveform-marker-field]]:px-1 [&_[data-slot=waveform-marker-field]]:text-foreground [&_[data-slot=waveform-marker-field]]:outline-none [&_[data-slot=waveform-marker-field]]:ring-1 [&_[data-slot=waveform-marker-field]]:ring-inset [&_[data-slot=waveform-marker-field]]:ring-ring",
  ].join(" "),
  // Their lines over the sound, and the place of those pointed at in the strip.
  "waveform-marker-lines":
    "[&>[data-slot=waveform-marker-line]]:w-px [&>[data-slot=waveform-marker-line]]:bg-chart-3/60 [&>[data-selected]]:bg-chart-3 [&>[data-elsewhere]]:opacity-50 [&>[data-slot=waveform-marker-place]]:bg-chart-3/10",
  "waveform-marker": "bg-foreground/50 pointer-events-none inset-y-0 w-px",
  "waveform-marker-label":
    "rounded-[min(var(--radius-sm),6px)] bg-muted px-1 font-medium text-[0.625rem] text-foreground absolute top-0 left-1 whitespace-nowrap",
  "waveform-hover":
    "bg-foreground/40 pointer-events-none inset-y-0 z-10 w-px whitespace-nowrap text-[0.625rem] tabular-nums *:mx-1 *:rounded-sm *:bg-background *:px-1 *:empty:hidden data-flip:[direction:rtl]",
});