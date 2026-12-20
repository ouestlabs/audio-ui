import { createParts } from "@ui-sdk/web";
import {
  channelLabel,
  type MeterState,
  meter,
} from "@/components/audio-ui/meter/core";
import { cn } from "@/lib/utils";

/*
 * What the meter wears in this framework: the same classes as `react.tsx`
 * gives its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the meter is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the meter's props: the React meter applies
 * these classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework. The root carries `data-orientation`, `data-size` and
 * `data-marks` when it has a scale.
 */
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

/** An element of the anatomy: its `data-slot`, and the classes the meter gives that part. */
function piece(tag: string, slot: string, orientation?: string) {
  const element = document.createElement(tag);
  element.setAttribute("data-slot", slot);
  element.setAttribute("class", meterParts[slot as keyof typeof meterParts]);
  if (orientation) {
    element.setAttribute("data-orientation", orientation);
  }
  return element;
}

const decibels = (formattedValue: string) => `${formattedValue} dB`;

/** Makes, or takes away, the channels so there are `count`, as the React meter writes one for each level. */
function syncChannels(el: HTMLElement, count: number, peaks: boolean) {
  const label = el.getAttribute("aria-label");
  const present = [...el.children].filter(
    (child) =>
      child.localName === "audio-ui-meter-channel" &&
      child.hasAttribute("data-generated")
  );
  for (let index = present.length; index < count; index += 1) {
    const channel = piece("audio-ui-meter-channel", "meter-channel");
    channel.setAttribute("data-generated", "");
    channel.setAttribute("index", String(index));
    (channel as HTMLElement & { getAriaValueText?: unknown }).getAriaValueText =
      decibels;
    channel.append(piece("audio-ui-meter-indicator", "meter-indicator"));
    if (peaks) {
      channel.append(piece("audio-ui-meter-peak", "meter-peak"));
    }
    el.insertBefore(
      channel,
      el.querySelector("audio-ui-meter-mark[data-generated]")
    );
  }
  for (let index = present.length - 1; index >= count; index -= 1) {
    present[index]?.remove();
  }
  [...el.children]
    .filter(
      (child) =>
        child.localName === "audio-ui-meter-channel" &&
        child.hasAttribute("data-generated")
    )
    .forEach((channel, index) => {
      if (label) {
        channel.setAttribute("aria-label", channelLabel(label, index, count));
      }
    });
}

/** The graduations the meter was given, one mark each, with its tick and its label. */
function composeMarks(el: HTMLElement, orientation: string) {
  const marks = el.hasAttribute("marks")
    ? (JSON.parse(el.getAttribute("marks") ?? "[]") as number[])
    : [];
  if (marks.length === 0) {
    return;
  }
  el.setAttribute("data-marks", "labels");
  for (const level of marks) {
    const mark = piece("audio-ui-meter-mark", "meter-mark");
    mark.setAttribute("data-generated", "");
    mark.setAttribute("value", String(level));
    const tick = piece("span", "meter-mark-tick", orientation);
    tick.setAttribute("aria-hidden", "true");
    const text = piece("span", "meter-mark-label");
    text.textContent = String(level);
    mark.append(tick, text);
    el.append(mark);
  }
}

/**
 * What React renders as children, the meter draws here: one channel for each
 * level the meter holds or its source gives, and a mark for each graduation.
 * A live source writes the levels itself, frame by frame. The meter connects
 * before its parts are parsed, so it draws again once they bind.
 */
function draw(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  const size = el.getAttribute("size") ?? "default";
  const orientation = el.getAttribute("orientation") ?? "vertical";
  el.setAttribute("data-size", size);
  el.setAttribute(
    "class",
    cn(
      meterParts.meter,
      meterSizes.meter[size as keyof typeof meterSizes.meter],
      el.getAttribute("class")
    )
  );
  // The anatomy is made once the meter's own parts have had their turn to bind, and only for a meter written with none.
  let ready = false;
  const paint = () => {
    if (!ready) {
      return;
    }
    const state = instance.get() as MeterState;
    syncChannels(
      el,
      state.channelCount,
      el.getAttribute("peak-marks") !== "hidden"
    );
  };
  queueMicrotask(() => {
    ready =
      el.querySelector("audio-ui-meter-channel:not([data-generated])") === null;
    if (ready) {
      composeMarks(el, orientation);
    }
    paint();
  });
  return instance.subscribe(paint);
}

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

/** The whole web adapter of the meter: a tag for each part, and how attributes read. */
export const parts = createParts(meter, {
  channel: { display: "block", tag: "audio-ui-meter-channel" },
  indicator: { display: "block", tag: "audio-ui-meter-indicator" },
  label: "audio-ui-meter-label",
  mark: "audio-ui-meter-mark",
  peak: { display: "block", tag: "audio-ui-meter-peak" },
  root: {
    display: "block",
    kinds: {
      format: jsonAttribute,
      locale: "string",
      orientation: "string",
      peak: jsonAttribute,
      scale: (value) => value ?? undefined,
      value: jsonAttribute,
    },
    render: draw,
    tag: "audio-ui-meter",
  },
  track: { display: "block", tag: "audio-ui-meter-track" },
  value: "audio-ui-meter-value",
});
