import {
  bindDrag,
  css,
  type SlotDefinition,
  type SlotFactory,
} from "@ui-sdk/core";
import type {
  DescribePosition,
  TimelineApi,
  TimelinePublicState,
  TimelineState,
} from ".";

/**
 * The scrollbar, the waveform's: a thin bar with the window shown inside it,
 * the thumb dragged, a press off it bringing the window there, its keys on a
 * native input. Its parts follow the window straight in the DOM, so a scroll
 * never renders.
 */

/** A native input inside its part: it keeps the focus, the keys and the name, and draws nothing. */
const hiddenInput = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  margin: 0,
  padding: 0,
  border: 0,
  opacity: 0,
  overflow: "hidden",
  "clip-path": "inset(50%)",
  "white-space": "nowrap",
};

interface PartProps {
  id?: string;
}

type Slot<Props, Public = TimelinePublicState> = SlotDefinition<
  TimelineState,
  TimelineApi,
  Props,
  Public
>;

/** The scrollbar slots, by name. */
export type ScrollbarSlots = {
  scrollbar: Slot<PartProps>;
  "scroll-input": Slot<
    PartProps & { getAriaValueText?: DescribePosition },
    object
  >;
  "scroll-thumb": Slot<PartProps>;
};

/** What the timeline's `api` gives the scrollbar. */
export interface ScrollbarApi {
  /** Handles a key on the scrollbar's input. Returns whether it scrolled. */
  scrollKey: (event: KeyboardEvent) => boolean;
  /** Starts a drag of the scrollbar from `element`, its track; a press off the thumb brings the window there first. */
  scrollPress: (event: PointerEvent, element: HTMLElement) => void;
}

/** The scrollbar's presses and keys, over the window as `range` reads it and `scrollTo` moves it. */
export function createScrollbarApi({
  disabled,
  duration,
  range,
  scrollTo,
}: {
  disabled: () => boolean;
  duration: () => number;
  range: () => readonly [number, number];
  scrollTo: (start: number) => boolean;
}): ScrollbarApi {
  let stop: (() => void) | undefined;
  return {
    scrollKey: (event) => {
      if (disabled()) {
        return false;
      }
      const [start, end] = range();
      const page = end - start;
      const target = {
        ArrowDown: start - page / 10,
        ArrowLeft: start - page / 10,
        ArrowRight: start + page / 10,
        ArrowUp: start + page / 10,
        End: duration(),
        Home: 0,
        PageDown: start - page,
        PageUp: start + page,
      }[event.key];
      if (target === undefined) {
        return false;
      }
      scrollTo(target);
      return true;
    },
    scrollPress: (event, element) => {
      if (disabled() || event.button !== 0) {
        return;
      }
      const rect = element.getBoundingClientRect();
      const perPixel = () => duration() / Math.max(rect.width, 1);
      const pressed = (event.clientX - rect.left) * perPixel();
      const [from, to] = range();
      // Off the thumb, the window comes centred under the pointer, and the drag goes on from there.
      if (pressed < from || pressed > to) {
        scrollTo(pressed - (to - from) / 2);
      }
      const [origin] = range();
      const startX = event.clientX;
      element.setPointerCapture?.(event.pointerId);
      stop?.();
      stop = bindDrag(element, event, {
        onEnd: () => undefined,
        onMove: ({ event: move }) => {
          scrollTo(origin + (move.clientX - startX) * perPixel());
        },
      });
    },
  };
}

const percent = (share: number) => `${share * 100}%`;

const describeNumber = (value: number) => String(Math.round(value * 100) / 100);

const publicOf = (state: TimelineState): TimelinePublicState => ({
  disabled: state.view.disabled,
  fitted: state.view.fitted,
  scrubbing: state.view.scrubbing,
});

/** Where the thumb sits in the bar, as shares of it, and whether the whole timeline is shown. */
function layoutOf({ duration, range: [from, to] }: TimelineState) {
  return {
    left: duration > 0 ? from / duration : 0,
    whole: to - from >= duration,
    width: duration > 0 ? (to - from) / duration : 1,
  };
}

/** Runs `write` on each move of the window, outside any render. */
const follow = (
  part: { api: TimelineApi; store: { get: () => TimelineState } },
  write: (state: TimelineState) => void
) => part.api.viewport.subscribe(() => write(part.store.get()));

export function scrollbarSlots(
  slot: SlotFactory<TimelineState, TimelineApi>
): ScrollbarSlots {
  return {
    // Where the window is in the whole timeline; its thumb hidden while all of it is shown.
    scrollbar: slot<PartProps, TimelinePublicState>({
      attrs: (state: TimelineState) => ({
        "data-disabled": state.view.disabled ? "" : undefined,
        "data-whole": layoutOf(state).whole ? "" : undefined,
        style: css({ position: "relative", "touch-action": "none" }),
      }),
      bind: (el, part) =>
        follow(part, (state) => {
          el.toggleAttribute("data-whole", layoutOf(state).whole);
        }),
      on: {
        pointerdown: (event, { api, el }) => {
          if (!el || event.button !== 0) {
            return;
          }
          event.preventDefault();
          el.querySelector<HTMLInputElement>('input[type="range"]')?.focus({
            preventScroll: true,
          });
          api.scrollPress(event, el);
        },
      },
      state: (state: TimelineState) => publicOf(state),
    }),
    "scroll-input": slot<PartProps & { getAriaValueText?: DescribePosition }>({
      attrs: (state, { props }) => {
        const [from, to] = state.range;
        return {
          "aria-valuetext": (props.getAriaValueText ?? describeNumber)(
            from,
            state.duration
          ),
          disabled: state.view.disabled ? "" : undefined,
          max: String(Math.max(0, state.duration - (to - from))),
          min: "0",
          step: "any",
          style: css(hiddenInput),
          type: "range",
          value: String(from),
        };
      },
      bind: (el, part) =>
        follow(part, ({ duration, range: [from, to] }) => {
          const input = el as HTMLInputElement;
          input.max = String(Math.max(0, duration - (to - from)));
          input.value = String(from);
          input.setAttribute(
            "aria-valuetext",
            (part.props.getAriaValueText ?? describeNumber)(from, duration)
          );
        }),
      on: {
        change: (_event, { api, el }) => {
          api.scrollTo(Number((el as HTMLInputElement).value));
        },
        keydown: (event, { api }) => {
          if (api.scrollKey(event)) {
            event.preventDefault();
          }
        },
      },
      props: { getAriaValueText: "value" },
    }),
    "scroll-thumb": slot<PartProps, TimelinePublicState>({
      attrs: (state: TimelineState) => {
        const { left, width } = layoutOf(state);
        return {
          style: css({
            left: percent(left),
            position: "absolute",
            width: percent(width),
          }),
        };
      },
      bind: (el, part) =>
        follow(part, (state) => {
          const { left, width } = layoutOf(state);
          el.style.left = percent(left);
          el.style.width = percent(width);
        }),
      state: (state: TimelineState) => publicOf(state),
    }),
  };
}
