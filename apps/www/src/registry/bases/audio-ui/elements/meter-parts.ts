/**
 * How each part of the meter is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the meter's props: the meter wears these
 * classes in React, Vue, Svelte and as a custom element, and `registry:build`
 * writes them as plain CSS on the parts for a page without Tailwind. The root
 * carries `data-orientation`, `data-size` and `data-marks` when it has a scale.
 */
export const meterParts = Object.freeze({
  // Room for the scale's labels beside the channels.
  meter:
    "cn-meter flex select-none gap-1 data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-fit data-[orientation=horizontal]:flex-col data-marks:data-[orientation=vertical]:me-8 data-marks:data-[orientation=horizontal]:mb-6",
  "meter-channel":
    "cn-meter-channel relative flex-1 overflow-hidden data-[orientation=horizontal]:h-(--meter-thickness,auto) data-[orientation=horizontal]:flex-none data-[orientation=vertical]:w-(--meter-thickness,auto) data-[orientation=vertical]:flex-none",
  "meter-indicator": "cn-meter-fill absolute inset-0",
  "meter-peak":
    "cn-meter-peak absolute data-[orientation=horizontal]:top-0 data-[orientation=horizontal]:bottom-0 data-[orientation=horizontal]:w-0.5 data-[orientation=vertical]:right-0 data-[orientation=vertical]:left-0 data-[orientation=vertical]:h-0.5",
  "meter-mark":
    "cn-meter-mark flex items-center gap-1 text-[10px] tabular-nums data-[orientation=vertical]:left-full data-[orientation=vertical]:ms-1 data-[orientation=horizontal]:top-full data-[orientation=horizontal]:mt-1 data-[orientation=horizontal]:-translate-x-1/2 data-[orientation=vertical]:translate-y-1/2 data-[orientation=horizontal]:flex-col",
  "meter-mark-tick":
    "bg-current opacity-40 data-[orientation=horizontal]:h-1 data-[orientation=horizontal]:w-px data-[orientation=vertical]:h-px data-[orientation=vertical]:w-1.5",
  "meter-mark-label":
    "min-w-4 text-end data-[orientation=horizontal]:text-center",
});

/** The parts whose look changes with the meter's `data-size`, by size. */
export const meterSizes = Object.freeze({
  meter: Object.freeze({
    default: "cn-meter-size-default",
    lg: "cn-meter-size-lg",
    sm: "cn-meter-size-sm",
  }),
});
