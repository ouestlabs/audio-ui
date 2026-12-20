export const meterParts = Object.freeze({
  // Room for the scale's labels beside the channels.
  meter:
    "relative flex select-none gap-1 data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-fit data-[orientation=horizontal]:flex-col data-marks:data-[orientation=vertical]:me-8 data-marks:data-[orientation=horizontal]:mb-6",
  "meter-channel":
    "rounded-[min(var(--radius-sm),6px)] bg-[color:var(--audio-groove,color-mix(in_oklab,var(--input)_70%,transparent))] transition-shadow duration-150 ease-out data-clipping:ring-2 data-clipped:ring-2 data-clipping:ring-destructive data-clipped:ring-destructive relative flex-1 overflow-hidden data-[orientation=horizontal]:h-(--meter-thickness,auto) data-[orientation=horizontal]:flex-none data-[orientation=vertical]:w-(--meter-thickness,auto) data-[orientation=vertical]:flex-none",
  "meter-indicator":
    "bg-[color:var(--audio-level,var(--success))] data-warning:bg-[color:var(--audio-warn,var(--warning))] data-clipping:bg-[color:var(--audio-clip,var(--destructive))] data-clipped:bg-[color:var(--audio-clip,var(--destructive))] absolute inset-0",
  "meter-peak":
    "bg-[color:var(--audio-readout,var(--foreground))] absolute data-[orientation=horizontal]:top-0 data-[orientation=horizontal]:bottom-0 data-[orientation=horizontal]:w-0.5 data-[orientation=vertical]:right-0 data-[orientation=vertical]:left-0 data-[orientation=vertical]:h-0.5",
  "meter-mark":
    "text-[color:var(--audio-print,var(--muted-foreground))] flex items-center gap-1 text-[10px] tabular-nums data-[orientation=vertical]:left-full data-[orientation=vertical]:ms-1 data-[orientation=horizontal]:top-full data-[orientation=horizontal]:mt-1 data-[orientation=horizontal]:-translate-x-1/2 data-[orientation=vertical]:translate-y-1/2 data-[orientation=horizontal]:flex-col",
  "meter-mark-tick":
    "bg-current opacity-40 data-[orientation=horizontal]:h-1 data-[orientation=horizontal]:w-px data-[orientation=vertical]:h-px data-[orientation=vertical]:w-1.5",
  "meter-mark-label":
    "min-w-4 text-end data-[orientation=horizontal]:text-center",
});

/** The parts whose look changes with the meter's `data-size`, by size. */
export const meterSizes = Object.freeze({
  meter: Object.freeze({
    default:
      "data-[orientation=vertical]:h-48 data-[orientation=vertical]:[--meter-thickness:--spacing(3.5)] data-[orientation=horizontal]:[--meter-thickness:--spacing(3)]",
    lg: "data-[orientation=vertical]:h-64 data-[orientation=vertical]:[--meter-thickness:--spacing(4.5)] data-[orientation=horizontal]:[--meter-thickness:--spacing(4)]",
    sm: "data-[orientation=vertical]:h-32 data-[orientation=vertical]:[--meter-thickness:--spacing(2.5)] data-[orientation=horizontal]:[--meter-thickness:--spacing(2)]",
  }),
});
