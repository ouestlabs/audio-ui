import { createParts, wrappedChild } from "@ui-sdk/web";
import {
  type FaderState,
  fader,
  viewOf,
} from "@/components/audio-ui/fader/core";
import { cn } from "@/lib/utils";

/*
 * What the fader wears in this framework: the same classes as `react.tsx`
 * gives its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the fader is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the fader's props: the React fader applies
 * these classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework. The root carries `data-orientation`, `data-size`,
 * `data-marks` (`ticks` or `labels`) and `data-readout` (`auto` or `always`).
 */
export const faderParts = Object.freeze({
  fader:
    "group/fader relative data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-disabled:cursor-not-allowed data-[marks=ticks]:data-[orientation=horizontal]:pb-3 data-[marks=ticks]:data-[orientation=vertical]:ps-3 data-[marks=labels]:data-[orientation=horizontal]:pb-6 data-[marks=labels]:data-[orientation=vertical]:ps-10",
  "fader-control":
    "relative flex w-full touch-none select-none items-center data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-[var(--fader-min-height,10rem)] data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col data-[orientation=horizontal]:w-full data-[orientation=horizontal]:min-w-32 transition-opacity duration-150 ease-out motion-reduce:transition-none data-disabled:pointer-events-none data-disabled:opacity-50",
  "fader-track":
    "rounded-full bg-[color:var(--audio-groove,color-mix(in_oklab,var(--input)_90%,transparent))] relative grow cursor-pointer select-none overflow-hidden",
  "fader-indicator":
    "bg-[color:var(--audio-accent,var(--primary))] absolute select-none data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full data-[orientation=vertical]:bottom-0",
  "fader-scale":
    "pointer-events-none absolute group-data-[orientation=vertical]/fader:inset-y-0 group-data-[orientation=vertical]/fader:end-[calc(50%+0.75rem)] group-data-[orientation=horizontal]/fader:inset-x-0 group-data-[orientation=horizontal]/fader:top-[calc(50%+0.75rem)]",
  // A graduation is its tick, then its label: beside a vertical track the label reads first.
  "fader-mark":
    "flex items-center gap-1 group-data-[orientation=vertical]/fader:end-0 group-data-[orientation=vertical]/fader:translate-y-1/2 group-data-[orientation=vertical]/fader:flex-row-reverse group-data-[orientation=horizontal]/fader:-translate-x-1/2 group-data-[orientation=horizontal]/fader:flex-col",
  "fader-mark-tick":
    "bg-[color:var(--audio-print,color-mix(in_oklab,var(--muted-foreground)_40%,transparent))] transition-colors duration-150 ease-out in-data-[selected]:data-[color]:bg-[color:var(--audio-accent,var(--primary))] motion-reduce:transition-none group-data-[orientation=vertical]/fader:h-px group-data-[orientation=vertical]/fader:w-1.5 group-data-[orientation=horizontal]/fader:h-1.5 group-data-[orientation=horizontal]/fader:w-px",
  "fader-mark-label":
    "text-[10px] leading-none text-[color:var(--audio-print,var(--muted-foreground))] tabular-nums in-data-[selected]:text-[color:var(--audio-readout,var(--foreground))]",
  "fader-thumb":
    "border-ring border bg-[color:var(--audio-cap,var(--card))] transition-[color,box-shadow] hover:ring-2 hover:ring-ring/40 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 motion-reduce:transition-none before:-inset-2 absolute z-10 block shrink-0 cursor-grab select-none outline-none before:absolute before:content-[''] active:cursor-grabbing data-disabled:pointer-events-none",
  "fader-thumb-inner":
    "flex h-full w-full items-center justify-center gap-0.5 data-[orientation=horizontal]:flex-row data-[orientation=vertical]:flex-col",
  "fader-thumb-mark":
    "bg-[color:var(--audio-accent,var(--primary))] opacity-50",
  // Beside the thumb, shown on demand while the fader is hovered, dragged or focused.
  "fader-value-input":
    "w-full min-w-[8ch] bg-transparent text-center outline-none aria-invalid:underline aria-invalid:decoration-destructive aria-invalid:decoration-wavy",
  "fader-value":
    "rounded-[min(var(--radius-sm),6px)] bg-[color:var(--audio-readout,var(--foreground))] px-1.5 py-0.5 font-medium text-[10px] text-[color:var(--audio-readout-ink,var(--background))] tabular-nums leading-none shadow-sm pointer-events-none absolute z-20 whitespace-nowrap data-editable:pointer-events-auto data-editable:cursor-text group-data-[orientation=vertical]/fader:start-full group-data-[orientation=vertical]/fader:top-1/2 group-data-[orientation=vertical]/fader:ms-2 group-data-[orientation=vertical]/fader:-translate-y-1/2 group-data-[orientation=horizontal]/fader:bottom-full group-data-[orientation=horizontal]/fader:left-1/2 group-data-[orientation=horizontal]/fader:mb-2 group-data-[orientation=horizontal]/fader:-translate-x-1/2 in-data-[readout=auto]:opacity-0 in-data-[readout=auto]:transition-opacity in-data-[readout=auto]:duration-150 in-data-[readout=auto]:ease-out in-data-[readout=auto]:motion-reduce:transition-none group-hover/fader:opacity-100 group-has-focus-visible/fader:opacity-100 group-has-data-dragging/fader:opacity-100 data-editing:opacity-100",
});

/** The parts whose look changes with the fader's `data-size`, by size. */
export const faderSizes = Object.freeze({
  "fader-track": Object.freeze({
    default:
      "data-[orientation=horizontal]:h-2 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-2",
    lg: "data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-2.5",
    sm: "data-[orientation=horizontal]:h-1.5 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-1.5",
  }),
  "fader-thumb": Object.freeze({
    default:
      "rounded-[min(var(--radius-md),10px)] data-[orientation=horizontal]:h-4 data-[orientation=vertical]:h-6 data-[orientation=horizontal]:w-6 data-[orientation=vertical]:w-4",
    lg: "rounded-[min(var(--radius-lg),12px)] data-[orientation=horizontal]:h-5 data-[orientation=vertical]:h-7 data-[orientation=horizontal]:w-7 data-[orientation=vertical]:w-5",
    sm: "rounded-[min(var(--radius-sm),8px)] data-[orientation=horizontal]:h-3.5 data-[orientation=vertical]:h-5 data-[orientation=horizontal]:w-5 data-[orientation=vertical]:w-3.5",
  }),
  "fader-thumb-inner": Object.freeze({
    default:
      "data-[orientation=horizontal]:px-1.5 data-[orientation=horizontal]:py-1 data-[orientation=vertical]:px-1 data-[orientation=vertical]:py-1.5",
    lg: "data-[orientation=horizontal]:px-2 data-[orientation=horizontal]:py-1 data-[orientation=vertical]:px-1 data-[orientation=vertical]:py-2",
    sm: "data-[orientation=horizontal]:px-1 data-[orientation=horizontal]:py-0.5 data-[orientation=vertical]:px-0.5 data-[orientation=vertical]:py-1",
  }),
  "fader-thumb-mark": Object.freeze({
    default:
      "data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:h-px data-[orientation=horizontal]:w-px data-[orientation=vertical]:w-2.5",
    lg: "data-[orientation=horizontal]:h-3 data-[orientation=vertical]:h-px data-[orientation=horizontal]:w-px data-[orientation=vertical]:w-3",
    sm: "data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:h-px data-[orientation=horizontal]:w-px data-[orientation=vertical]:w-2.5",
  }),
});

/** A thumb's attributes that name its input instead, so they are read once. */
const INPUT_NAMES = ["aria-describedby", "aria-label", "aria-labelledby"];

/**
 * The thumb holds the native range input, which takes focus, the keys, the
 * name and the form value. Its own `input` and `change` events stop at the
 * fader, whose events of those names report the value with a reason.
 */
function renderThumb(thumb: HTMLElement) {
  if (thumb.querySelector("input")) {
    return;
  }
  const part = document.createElement("audio-ui-fader-input");
  const input = document.createElement("input");
  for (const name of INPUT_NAMES) {
    const value = thumb.getAttribute(name);
    if (value !== null) {
      input.setAttribute(name, value);
      thumb.removeAttribute(name);
    }
  }
  for (const type of ["input", "change"]) {
    input.addEventListener(type, (event) => event.stopPropagation());
  }
  part.appendChild(input);
  thumb.appendChild(part);
}

/** Writes the value's text as one text node's data, so a change restyles nothing else. */
function writeText(part: Element, text: string) {
  const node =
    part.firstChild instanceof Text
      ? part.firstChild
      : part.appendChild(document.createTextNode(""));
  if (node.data !== text) {
    node.data = text;
  }
}

/** An element of the anatomy: its `data-slot`, and the classes the fader gives that part at this size. */
function piece(tag: string, slot: string, size: string, orientation?: string) {
  const element = document.createElement(tag);
  element.setAttribute("data-slot", slot);
  if (orientation) {
    element.setAttribute("data-orientation", orientation);
  }
  const classes = cn(
    faderParts[slot as keyof typeof faderParts],
    (faderSizes as Record<string, Record<string, string>>)[slot]?.[size]
  );
  if (classes) {
    element.setAttribute("class", classes);
  }
  return element;
}

/** The marks on the thumb, as the React fader draws them. */
const THUMB_MARKS = 3;

/**
 * The anatomy of the React fader, for a fader written with none: the track
 * and its fill, the thumb with its grip, and the readout on the thumb. The
 * name goes on the thumb, the one control. A fader written with parts of its
 * own is left alone.
 */
function compose(el: HTMLElement, size: string) {
  if (el.childElementCount > 0) {
    return;
  }
  const orientation = el.getAttribute("orientation") ?? "vertical";
  const thumb = piece("audio-ui-fader-thumb", "fader-thumb", size);
  for (const name of INPUT_NAMES) {
    const value = el.getAttribute(name);
    if (value !== null) {
      thumb.setAttribute(name, value);
      el.removeAttribute(name);
    }
  }
  const grip = piece("div", "fader-thumb-inner", size, orientation);
  for (let index = 0; index < THUMB_MARKS; index += 1) {
    grip.appendChild(piece("div", "fader-thumb-mark", size, orientation));
  }
  thumb.appendChild(grip);
  if (el.getAttribute("value-label") !== "hidden") {
    thumb.appendChild(piece("audio-ui-fader-value", "fader-value", size));
  }
  const track = piece("audio-ui-fader-track", "fader-track", size);
  track.appendChild(piece("audio-ui-fader-indicator", "fader-indicator", size));
  const control = piece("audio-ui-fader-control", "fader-control", size);
  control.append(track, thumb);
  el.appendChild(control);
}

/**
 * What React renders as children, the fader draws here: the value's text,
 * on every change, and the field of an editable readout. The fader connects before its parts are parsed, so it
 * draws again once they bind.
 */
function drawValue(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  const draw = () => {
    const view = viewOf(instance.get() as FaderState);
    const editing = (instance.get() as FaderState).editing !== null;
    for (const value of el.querySelectorAll("audio-ui-fader-value")) {
      const field = value.querySelector("audio-ui-fader-value-input");
      if (editing) {
        if (!field) {
          const part = document.createElement("audio-ui-fader-value-input");
          part.setAttribute("data-slot", "fader-value-input");
          part.setAttribute("class", faderParts["fader-value-input"]);
          const input = document.createElement("input");
          const label = value.getAttribute("aria-label");
          if (label) {
            input.setAttribute("aria-label", label);
          }
          part.appendChild(input);
          value.replaceChildren(part);
        }
      } else {
        field?.remove();
        writeText(value, view.formatted);
      }
    }
  };
  draw();
  const size = el.getAttribute("size") ?? "default";
  const readout = el.getAttribute("value-label");
  el.setAttribute("data-size", size);
  if (readout !== "hidden") {
    el.setAttribute("data-readout", readout ?? "auto");
  }
  // A fader written with no parts gets the React fader's, once its own parts have had their turn to bind.
  el.setAttribute("class", cn(faderParts.fader, el.getAttribute("class")));
  queueMicrotask(() => {
    compose(el, size);
    draw();
  });
  const unsubscribe = instance.subscribe(draw);
  return () => {
    unsubscribe();
  };
}

/** The whole web adapter of the fader: a tag for each part, and how attributes read. */
export const parts = createParts(fader, {
  control: { display: "block", tag: "audio-ui-fader-control" },
  indicator: { display: "block", tag: "audio-ui-fader-indicator" },
  input: {
    display: "contents",
    tag: "audio-ui-fader-input",
    target: wrappedChild("input"),
  },
  label: { display: "block", tag: "audio-ui-fader-label" },
  mark: "audio-ui-fader-mark",
  root: {
    api: ["setValue"],
    display: "block",
    events: { onValueChange: "input", onValueCommit: "change" },
    kinds: {
      locale: "string",
      orientation: "string",
    },
    render: drawValue,
    state: {
      value: {
        get: (api) => api.value(),
        set: (api, value: number) => api.set(value),
      },
    },
    tag: "audio-ui-fader",
  },
  thumb: { display: "block", render: renderThumb, tag: "audio-ui-fader-thumb" },
  track: { display: "block", tag: "audio-ui-fader-track" },
  value: "audio-ui-fader-value",
  "value-input": {
    display: "contents",
    tag: "audio-ui-fader-value-input",
    target: wrappedChild("input"),
  },
});
