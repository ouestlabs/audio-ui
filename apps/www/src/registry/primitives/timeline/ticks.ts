import { css, type SlotDefinition, type SlotFactory } from "@ui-sdk/core";
import type { TimelineApi, TimelinePublicState, TimelineState } from "./core";
import { OFFSET_PROPERTY, UNIT_PROPERTY } from "./layout";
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

/** The ticks of the window shown, and half a window either side, so a scroll shows no gap before they are painted again. */
function ticksOf(state: TimelineState, api: TimelineApi, scale: TicksScale) {
  const [from, to] = state.range;
  const metrics = api.viewport.get();
  const lane = Math.max(1, metrics.width - metrics.origin);
  const half = (to - from) / 2;
  const span: [number, number] = [
    Math.max(0, from - half),
    Math.min(state.duration, to + half),
  ];
  const width = (lane * (span[1] - span[0])) / Math.max(to - from, 1e-9);
  return scale === "time"
    ? timeTicks(span, width, state.tempo, state.tempi)
    : barTicks(span, width, state.signature, state.signatures);
}

/** Writes `ticks` as the element's own spans, kept from one paint to the next. */
function paint(el: HTMLElement, ticks: readonly RulerTick[]) {
  const spans = el.children;
  for (const [index, tick] of ticks.entries()) {
    let span = spans[index] as HTMLElement | undefined;
    if (!span) {
      span = document.createElement("span");
      span.dataset.slot = "timeline-tick";
      span.style.position = "absolute";
      span.style.left = `calc(var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`;
      el.appendChild(span);
    }
    span.style.setProperty(OFFSET_PROPERTY, String(tick.value));
    span.toggleAttribute("data-major", tick.label !== null);
    if (span.textContent !== (tick.label ?? "")) {
      span.textContent = tick.label ?? "";
    }
  }
  while (spans.length > ticks.length) {
    el.lastElementChild?.remove();
  }
}

const ticksSlot = (
  slot: SlotFactory<TimelineState, TimelineApi>,
  scale: TicksScale
) =>
  // The ruler's ticks over a lane: drawn straight in the DOM as the window moves, so a scroll never renders.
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
    bind: (el, part) => {
      const run = () => paint(el, ticksOf(part.store.get(), part.api, scale));
      run();
      const offView = part.api.viewport.subscribe(run);
      let last = part.store.get();
      const offStore = part.store.subscribe(() => {
        const now = part.store.get();
        if (
          now.signature !== last.signature ||
          now.signatures !== last.signatures ||
          now.tempi !== last.tempi ||
          now.tempo !== last.tempo ||
          now.duration !== last.duration ||
          now.range !== last.range
        ) {
          last = now;
          run();
        }
      });
      return () => {
        offView();
        offStore();
        el.replaceChildren();
      };
    },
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
