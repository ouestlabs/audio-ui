import { css, type SlotDefinition, type SlotFactory } from "@ui-sdk/core";
import type { TimelineApi, TimelinePublicState, TimelineState } from "./core";
import { placedOver } from "./layout";
import { barTicks, type RulerTick, timeTicks } from "./ruler";

/** What the ticks count in: bars and beats, or the time they take at the tempo. */
export type TicksScale = "bars" | "time";

interface TicksProps {
  id?: string;
}

type TicksSlot = SlotDefinition<
  TimelineState,
  TimelineApi,
  TicksProps,
  TimelinePublicState
>;

/** The ticks slots, by name: one per scale, so two rulers over one timeline never share a part. */
export type TicksSlots = {
  "bar-ticks": TicksSlot;
  "time-ticks": TicksSlot;
};

/** How tall a tick with no label stands from the foot of the ruler, in px: a labelled one takes its whole height. */
const MINOR_HEIGHT = 4;
/** Where a label starts after its tick, in px. */
const LABEL_INSET = 5;
/** The middle of the line a label is written on, from the top, in px. */
const LABEL_MIDDLE = 10;

/**
 * The stretch the canvas covers, in units: the window shown and half a window
 * either side, so a scroll of less than half a window draws nothing again.
 * Two windows long at any zoom, and past the ends too, the canvas keeps its
 * size from one zoom to the next: a new size clears it and allocates it again.
 */
function stretchOf(state: TimelineState): [number, number] {
  const [from, to] = state.range;
  const half = (to - from) / 2;
  return [from - half, to + half];
}

/** What the ticks are drawn in, from the part's style: the labels in its text colour and font, the lines in its border colour. */
function inksOf(el: Element) {
  const style = getComputedStyle(el);
  return {
    font: `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
    label: style.color,
    line: style.borderTopColor,
  };
}

type Inks = ReturnType<typeof inksOf>;

const contextOf = (canvas: HTMLCanvasElement) =>
  typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;

/**
 * What draws ticks over a stretch on the canvas `shown`, `width` by `height`
 * px, each line on a device pixel so it stays sharp. They are drawn on a canvas
 * out of the page, then copied: a text written on one in the page has the
 * browser style and lay the page out first, at every step of a zoom. It sets
 * the font only once that canvas is cleared by a new size or the inks change.
 */
function painter(shown: HTMLCanvasElement) {
  const canvas = shown.ownerDocument.createElement("canvas");
  const context = contextOf(canvas);
  const copy = contextOf(shown);
  let styled: Inks | undefined;
  return (
    ticks: readonly RulerTick[],
    stretch: readonly [number, number],
    { height, width }: { height: number; width: number },
    inks: Inks
  ) => {
    const ratio = globalThis.devicePixelRatio || 1;
    const pixels = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) {
      [canvas.width, canvas.height] = pixels as [number, number];
      [shown.width, shown.height] = pixels as [number, number];
      styled = undefined;
    }
    if (!(context && copy)) {
      return;
    }
    if (styled !== inks) {
      context.font = inks.font;
      context.textBaseline = "middle";
      styled = inks;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const length = Math.max(stretch[1] - stretch[0], 1e-9);
    const xOf = (value: number) =>
      Math.round(((value - stretch[0]) / length) * width * ratio) / ratio;
    context.fillStyle = inks.line;
    for (const tick of ticks) {
      const top = tick.label === null ? height - MINOR_HEIGHT : 0;
      context.fillRect(xOf(tick.value), top, 1, height - top);
    }
    context.fillStyle = inks.label;
    for (const tick of ticks) {
      if (tick.label !== null) {
        context.fillText(
          tick.label,
          xOf(tick.value) + LABEL_INSET,
          LABEL_MIDDLE
        );
      }
    }
    copy.clearRect(0, 0, shown.width, shown.height);
    copy.drawImage(canvas, 0, 0);
  };
}

/**
 * Draws the ruler's ticks on one canvas placed over the stretch they cover:
 * a zoom draws it again and a scroll does once it leaves that stretch, with
 * no element per tick to style and lay out. Returns what removes it.
 */
function followTicks(
  el: HTMLElement,
  part: {
    api: TimelineApi;
    store: {
      get: () => TimelineState;
      subscribe: (l: () => void) => () => void;
    };
  },
  scale: TicksScale
) {
  const canvas = el.ownerDocument.createElement("canvas");
  canvas.style.height = "100%";
  canvas.style.position = "absolute";
  canvas.style.top = "0";
  el.appendChild(canvas);
  const draw = painter(canvas);
  // Its height as its observer last gave it, so a draw reads no layout; with no observer, read at each draw.
  let height: number | undefined;
  let inks: Inks | undefined;
  let drawn: { key: string; stretch: [number, number] } | undefined;
  const paint = (again = false) => {
    const state = part.store.get();
    const { zoom } = part.api.viewport.get();
    const tall = observer ? height : el.clientHeight;
    // Nothing to draw before the lanes are measured, or until the observer gives the height.
    if (!(zoom > 0 && tall)) {
      return;
    }
    const [from, to] = state.range;
    const key = `${zoom} ${tall} ${state.duration}`;
    if (
      !again &&
      drawn?.key === key &&
      from >= drawn.stretch[0] &&
      to <= drawn.stretch[1]
    ) {
      return;
    }
    const stretch = stretchOf(state);
    const length = stretch[1] - stretch[0];
    drawn = { key, stretch };
    for (const [name, value] of Object.entries(
      placedOver(stretch[0], length)
    )) {
      canvas.style.setProperty(name, value);
    }
    // The ticks are counted inside the timeline only.
    const counted: [number, number] = [
      Math.max(0, stretch[0]),
      Math.min(state.duration, stretch[1]),
    ];
    const across = zoom * Math.max(0, counted[1] - counted[0]);
    inks ??= inksOf(el);
    draw(
      scale === "time"
        ? timeTicks(counted, across, state.tempo, state.tempi)
        : barTicks(counted, across, state.signature, state.signatures),
      stretch,
      { height: tall, width: Math.round(zoom * length) },
      inks
    );
  };
  const Observer =
    el.ownerDocument.defaultView?.ResizeObserver ??
    (typeof ResizeObserver === "undefined" ? undefined : ResizeObserver);
  // Its width follows the zoom, which draws it already: only a new height draws it again.
  const observer = Observer
    ? new Observer(([entry]) => {
        const tall = entry?.contentRect.height;
        if (tall !== height) {
          height = tall;
          inks = undefined;
          paint(true);
        }
      })
    : undefined;
  observer?.observe(el);
  // A theme changes a class on the part or around it: its inks are read again. Not on a style, which the lanes rewrite at every zoom.
  const page = el.ownerDocument.defaultView;
  const restyled = page?.MutationObserver
    ? new page.MutationObserver(() => {
        inks = undefined;
        paint(true);
      })
    : undefined;
  for (let node: Element | null = el; node; node = node.parentElement) {
    restyled?.observe(node, { attributeFilter: ["class"] });
  }
  paint();
  const offView = part.api.viewport.subscribe(() => paint());
  let last = part.store.get();
  const offStore = part.store.subscribe(() => {
    const now = part.store.get();
    const counted =
      now.signature !== last.signature ||
      now.signatures !== last.signatures ||
      now.tempi !== last.tempi ||
      now.tempo !== last.tempo;
    if (counted || now.duration !== last.duration || now.range !== last.range) {
      last = now;
      paint(counted);
    }
  });
  return () => {
    offView();
    offStore();
    observer?.disconnect();
    restyled?.disconnect();
    canvas.remove();
  };
}

const ticksSlot = (
  slot: SlotFactory<TimelineState, TimelineApi>,
  scale: TicksScale
) =>
  // The ruler's ticks over a lane, drawn on a canvas as the window moves, so a scroll never renders.
  slot<TicksProps, TimelinePublicState>({
    attrs: (state: TimelineState) => ({
      "aria-hidden": "true",
      "data-disabled": state.view.disabled ? "" : undefined,
      "data-scale": scale,
      style: css({
        inset: "0",
        overflow: "hidden",
        "pointer-events": "none",
        position: "absolute",
      }),
    }),
    bind: (el, part) => followTicks(el, part, scale),
    state: (state: TimelineState) => ({
      disabled: state.view.disabled,
      fitted: state.view.fitted,
      scrubbing: state.view.scrubbing,
    }),
  });

export const ticksSlots = (
  slot: SlotFactory<TimelineState, TimelineApi>
): TicksSlots => ({
  "bar-ticks": ticksSlot(slot, "bars"),
  "time-ticks": ticksSlot(slot, "time"),
});
