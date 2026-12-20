/**
 * How each part of the fader is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the fader's props: the fader wears these
 * classes in React, Vue, Svelte and as a custom element, and `registry:build`
 * writes them as plain CSS on the parts for a page without Tailwind. The root
 * carries `data-orientation`, `data-size`, `data-marks` (`ticks` or `labels`)
 * and `data-readout` (`auto` or `always`).
 */
export const faderParts = Object.freeze({
  fader:
    "group/fader relative data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-disabled:cursor-not-allowed data-[marks=ticks]:data-[orientation=horizontal]:pb-3 data-[marks=ticks]:data-[orientation=vertical]:ps-3 data-[marks=labels]:data-[orientation=horizontal]:pb-6 data-[marks=labels]:data-[orientation=vertical]:ps-10",
  "fader-control":
    "relative flex w-full touch-none select-none items-center data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-[var(--fader-min-height,10rem)] data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col data-[orientation=horizontal]:w-full data-[orientation=horizontal]:min-w-32 transition-opacity duration-150 ease-out motion-reduce:transition-none data-disabled:pointer-events-none data-disabled:opacity-50",
  "fader-track":
    "cn-fader-track relative grow cursor-pointer select-none overflow-hidden",
  "fader-indicator":
    "cn-fader-range absolute select-none data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full data-[orientation=vertical]:bottom-0",
  "fader-scale":
    "pointer-events-none absolute group-data-[orientation=vertical]/fader:inset-y-0 group-data-[orientation=vertical]/fader:end-[calc(50%+0.75rem)] group-data-[orientation=horizontal]/fader:inset-x-0 group-data-[orientation=horizontal]/fader:top-[calc(50%+0.75rem)]",
  // A graduation is its tick, then its label: beside a vertical track the label reads first.
  "fader-mark":
    "flex items-center gap-1 group-data-[orientation=vertical]/fader:end-0 group-data-[orientation=vertical]/fader:translate-y-1/2 group-data-[orientation=vertical]/fader:flex-row-reverse group-data-[orientation=horizontal]/fader:-translate-x-1/2 group-data-[orientation=horizontal]/fader:flex-col",
  "fader-mark-tick":
    "cn-fader-mark-tick group-data-[orientation=vertical]/fader:h-px group-data-[orientation=vertical]/fader:w-1.5 group-data-[orientation=horizontal]/fader:h-1.5 group-data-[orientation=horizontal]/fader:w-px",
  "fader-mark-label": "cn-fader-mark-label",
  "fader-thumb":
    "cn-fader-thumb before:-inset-2 absolute z-10 block shrink-0 cursor-grab select-none outline-none before:absolute before:content-[''] active:cursor-grabbing data-disabled:pointer-events-none",
  "fader-thumb-inner":
    "flex h-full w-full items-center justify-center gap-0.5 data-[orientation=horizontal]:flex-row data-[orientation=vertical]:flex-col",
  "fader-thumb-mark": "cn-fader-thumb-mark",
  // Beside the thumb, shown on demand while the fader is hovered, dragged or focused.
  "fader-value":
    "cn-fader-value pointer-events-none absolute z-20 whitespace-nowrap data-editable:pointer-events-auto data-editable:cursor-text group-data-[orientation=vertical]/fader:start-full group-data-[orientation=vertical]/fader:top-1/2 group-data-[orientation=vertical]/fader:ms-2 group-data-[orientation=vertical]/fader:-translate-y-1/2 group-data-[orientation=horizontal]/fader:bottom-full group-data-[orientation=horizontal]/fader:left-1/2 group-data-[orientation=horizontal]/fader:mb-2 group-data-[orientation=horizontal]/fader:-translate-x-1/2 in-data-[readout=auto]:opacity-0 in-data-[readout=auto]:transition-opacity in-data-[readout=auto]:duration-150 in-data-[readout=auto]:ease-out in-data-[readout=auto]:motion-reduce:transition-none group-hover/fader:opacity-100 group-has-focus-visible/fader:opacity-100 group-has-data-dragging/fader:opacity-100 data-editing:opacity-100 text-center [&_input]:w-full [&_input]:min-w-[8ch] [&_input]:bg-transparent [&_input]:outline-none [&_input]:aria-invalid:underline [&_input]:aria-invalid:decoration-destructive [&_input]:aria-invalid:decoration-wavy",
});

/** The parts whose look changes with the fader's `data-size`, by size. */
export const faderSizes = Object.freeze({
  "fader-track": Object.freeze({
    default: "cn-fader-track-size-default",
    lg: "cn-fader-track-size-lg",
    sm: "cn-fader-track-size-sm",
  }),
  "fader-thumb": Object.freeze({
    default: "cn-fader-thumb-size-default",
    lg: "cn-fader-thumb-size-lg",
    sm: "cn-fader-thumb-size-sm",
  }),
  "fader-thumb-inner": Object.freeze({
    default: "cn-fader-thumb-inner-size-default",
    lg: "cn-fader-thumb-inner-size-lg",
    sm: "cn-fader-thumb-inner-size-sm",
  }),
  "fader-thumb-mark": Object.freeze({
    default: "cn-fader-thumb-mark-size-default",
    lg: "cn-fader-thumb-mark-size-lg",
    sm: "cn-fader-thumb-mark-size-sm",
  }),
});
