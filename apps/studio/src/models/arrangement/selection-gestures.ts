import { ariaKeyshortcuts, bindDrag, matchesShortcut } from "@ui-sdk/core";
import { isApple } from "@ui-sdk/core/renderer";
import {
  createEdgeScroll,
  scrollParent,
} from "@/components/audio-ui/timeline/core/edge-scroll";
import {
  bypassesGrid,
  SNAP_RADIUS_PX,
  snapToGrid,
} from "@/components/audio-ui/timeline/core/grid";
import {
  LENGTH_PROPERTY,
  OFFSET_PROPERTY,
  UNIT_PROPERTY,
} from "@/components/audio-ui/timeline/core/layout";
import { laneAt, sayKeys, watchRows } from "@/models/arrangement/gestures";
import type { Meter } from "@/models/meter";
import type { Selected, Selection } from "@/models/selection";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
const LANE = "[data-track]";
const HEADER = '[data-slot="timeline-track-header"]';
/** A track's name in its header, the button that takes its keys. */
const NAME = "[data-track-label]";
/** What of a clip answers its own press: its title bar, its edges and its fades' handles. The rest of it is its lane. */
const OWN = [
  "timeline-clip-header",
  "timeline-clip-trim-start",
  "timeline-clip-trim-end",
  "timeline-clip-fade-in-handle",
  "timeline-clip-fade-out-handle",
]
  .map((slot) => `[data-slot="${slot}"]`)
  .join(", ");

/** The stretch selected on one track, its left edge the insert marker. */
const SELECTED_CLASS =
  "pointer-events-none absolute inset-y-0 z-30 border-foreground border-s bg-foreground/15 outline-none focus-visible:border-s-2 focus-visible:border-ring";

const POINTERS = new Set<string>(["mouse", "pen", "touch"]);

/** The keys over the whole arrangement. */
export const selectionShortcuts = { all: "Mod+A", clear: "Escape" } as const;

/** The keys of the insert marker: Shift with one takes the selection there. */
const MARKER_KEYS = [
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
];
const MARKER_SHORTCUTS = ariaKeyshortcuts(
  MARKER_KEYS.flatMap((key) => [key, `Shift+${key}`]).join(" ")
);

/** The grid line after `at`, or before it: a whole step from one line to the next. */
export function gridLineFrom(at: number, direction: -1 | 1, step: number) {
  const lines = at / step;
  const line =
    direction > 0 ? Math.floor(lines + 1e-6) + 1 : Math.ceil(lines - 1e-6) - 1;
  return line * step;
}

/**
 * The selection over a whole arrangement, whatever draws it: a press on a
 * lane, or on a clip under its title bar, puts the insert marker there, a drag
 * selects time through the tracks it crosses, Shift extends what is selected
 * and Cmd or Ctrl leaves the grid; under the last track, a press is on that
 * one. A press on a track's header selects its lane, Shift every lane to it and
 * Cmd or Ctrl that one too, and gives its name the keys. Focused, the marker
 * moves by grid line (the left and right arrows), by track (up and down), by
 * clip edge (Page Up and Page Down) and to the ends (Home and End), Shift
 * extending. `root` holds the lanes, each with its track's id in `data-track`;
 * the selection is drawn in them. Returns how to stop.
 */
export function bindSelection(
  root: HTMLElement,
  models: { meter: Meter; selection: Selection },
  place: {
    /** Places that pull harder than the grid: clips' edges, locators. */
    points?: () => readonly number[];
    step: () => number;
  }
) {
  const { meter, selection } = models;
  const nodes = new Map<string, HTMLElement>();
  let stopDrag: (() => void) | undefined;

  const lanes = () => [...root.querySelectorAll<HTMLElement>(LANE)];
  const trackOf = (lane: Element) => lane.getAttribute("data-track") as string;
  const nameOfTrack = (track: string) =>
    lanes()
      .find((lane) => trackOf(lane) === track)
      ?.parentElement?.getAttribute("aria-label") ?? track;

  // Drawn: a band a track, from one element kept for each
  const nodeOf = (track: string) => {
    const known = nodes.get(track);
    if (known) {
      return known;
    }
    const node = document.createElement("div");
    node.className = SELECTED_CLASS;
    node.setAttribute("data-slot", "timeline-time-selection");
    node.style.left = `calc(var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`;
    node.style.width = `calc(var(${UNIT_PROPERTY}) * var(${LENGTH_PROPERTY}))`;
    nodes.set(track, node);
    return node;
  };

  /** The band a person focuses, where the selection goes to; the others only show it. */
  const describe = (node: HTMLElement, now: Selected) => {
    const through = now.tracks.map(nameOfTrack).join(", ");
    const { range } = now;
    const when = range
      ? `${meter.nameOf(range[0])} to ${meter.nameOf(range[1])}`
      : meter.nameOf(now.marker);
    const said = {
      "aria-keyshortcuts": MARKER_SHORTCUTS,
      "aria-label": "Insert marker",
      "aria-valuemax": String(meter.length()),
      "aria-valuemin": "0",
      "aria-valuenow": String(now.head.at),
      "aria-valuetext": `${when}, ${through}`,
      role: "slider",
      tabindex: "0",
    };
    for (const [name, text] of Object.entries(said)) {
      node.setAttribute(name, text);
    }
    node.removeAttribute("aria-hidden");
  };
  const hide = (node: HTMLElement) => {
    for (const name of node.getAttributeNames()) {
      if (name.startsWith("aria-") || name === "role" || name === "tabindex") {
        node.removeAttribute(name);
      }
    }
    node.setAttribute("aria-hidden", "true");
  };

  const show = () => {
    const now = selection.get();
    const [from, to] = now.range ?? [now.marker, now.marker];
    const focused = [...nodes.values()].includes(
      document.activeElement as HTMLElement
    );
    for (const lane of lanes()) {
      const track = trackOf(lane);
      const node = nodeOf(track);
      if (!now.tracks.includes(track)) {
        node.remove();
        continue;
      }
      node.style.setProperty(OFFSET_PROPERTY, String(from));
      node.style.setProperty(LENGTH_PROPERTY, String(to - from));
      node.toggleAttribute("data-range", now.range !== null);
      if (track === now.head.track) {
        describe(node, now);
      } else {
        hide(node);
      }
      if (node.parentElement !== lane) {
        lane.append(node);
      }
    }
    const head = nodes.get(now.head.track);
    if (focused && head !== document.activeElement) {
      head?.focus({ preventScroll: true });
    }
  };

  /** Where the tracks are seen, between the rows that stay over the top and the bottom of their view. */
  const seen = (view: HTMLElement) => {
    const box = view.getBoundingClientRect();
    const over = (row: Element | null, side: "bottom" | "top") =>
      row && getComputedStyle(row).position === "sticky"
        ? row.getBoundingClientRect()[side]
        : box[side === "bottom" ? "top" : "bottom"];
    return [
      over(view.firstElementChild, "bottom"),
      over(view.lastElementChild, "top"),
    ] as const;
  };

  /** Scrolls the tracks to the one the selection went to, when it is out of sight. */
  const reveal = () => {
    const { track } = selection.get().head;
    const row = lanes().find((lane) => trackOf(lane) === track);
    const view = row && scrollParent(row, "y");
    if (!view) {
      return;
    }
    const [top, bottom] = seen(view);
    const box = row.getBoundingClientRect();
    if (box.top < top) {
      view.scrollTop -= top - box.top;
    } else if (box.bottom > bottom) {
      // One taller than the view is shown from its top.
      view.scrollTop += Math.min(box.bottom - bottom, box.top - top);
    }
  };

  // The pointer
  const beatAt = (lane: Element, event: MouseEvent) => {
    const rect = lane.getBoundingClientRect();
    const unit = meter.length() / Math.max(rect.width, 1);
    const beat = (event.clientX - rect.left) * unit;
    const step = place.step();
    const at =
      step > 0 && !bypassesGrid(event)
        ? snapToGrid(beat, {
            offset: 0,
            points: place.points?.(),
            radius: SNAP_RADIUS_PX * unit,
            step,
          })
        : beat;
    return Math.min(meter.length(), Math.max(0, at));
  };
  /** The track a pointer is over, or the nearest, above the first or under the last. */
  const trackAt = (clientY: number) => {
    const rows = lanes();
    const over =
      rows.find((lane) => clientY < lane.getBoundingClientRect().bottom) ??
      rows.at(-1);
    return over ? trackOf(over) : undefined;
  };

  const pressLane = (lane: HTMLElement, event: PointerEvent) => {
    const origin = { reason: "press", source: event.pointerType || "mouse" };
    selection.begin(origin);
    if (event.shiftKey) {
      selection.extendTo(beatAt(lane, event), trackOf(lane), origin);
    } else {
      selection.place(beatAt(lane, event), trackOf(lane), origin);
    }
    nodes.get(selection.get().head.track)?.focus({ preventScroll: true });
    let last = event;
    const follow = () => {
      selection.extendTo(beatAt(lane, last), trackAt(last.clientY), {
        ...origin,
        reason: "drag",
      });
    };
    const x = scrollParent(lane, "x");
    const y = scrollParent(lane, "y");
    const edges = createEdgeScroll(
      {
        x: x && {
          // The headers stay over the start of the view.
          covered:
            lane.getBoundingClientRect().left +
            x.scrollLeft -
            x.getBoundingClientRect().left,
          element: x,
        },
        y: y && {
          covered: seen(y)[0] - y.getBoundingClientRect().top,
          element: y,
        },
      },
      follow
    );
    stopDrag?.();
    stopDrag = bindDrag(root, event, {
      cancelOnEscape: true,
      onEnd: (_, canceled) => {
        edges.stop();
        stopDrag = undefined;
        if (canceled) {
          selection.cancel();
        } else {
          selection.end();
        }
      },
      onMove: ({ event: move }) => {
        last = move;
        follow();
        edges.follow(move.clientX, move.clientY);
      },
      threshold: 3,
    });
  };

  const press = (event: PointerEvent) => {
    const target = event.target as Element | null;
    if (event.button !== 0 || !target || target.closest(TYPED)) {
      return;
    }
    const lane = laneAt(root, target);
    if (lane && !target.closest(OWN)) {
      event.preventDefault();
      event.stopPropagation();
      pressLane(lane, event);
      return;
    }
    const header = target.closest(HEADER);
    const track = header?.parentElement?.querySelector(LANE);
    const button = target.closest("button, input, a");
    if (!(header && track) || (button && !button.matches(NAME))) {
      return;
    }
    event.preventDefault();
    if (event.ctrlKey && isApple()) {
      // A right-click, on a Mac: the header's menu.
      return;
    }
    const origin = { reason: "press", source: event.pointerType || "mouse" };
    if (event.metaKey || event.ctrlKey) {
      selection.toggleTrack(trackOf(track), origin);
    } else {
      selection.selectTrack(trackOf(track), event.shiftKey, origin);
    }
    // Its name takes the track's keys; a header with none leaves them to the insert marker.
    (
      header.querySelector<HTMLElement>(NAME) ?? nodes.get(trackOf(track))
    )?.focus({ preventScroll: true });
  };

  // The keys
  const markerKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return false;
    }
    const origin = { reason: "keyboard", source: "keyboard" as const };
    const { at, track } = selection.get().head;
    const go = (to: number, on = track) => {
      const held = Math.min(meter.length(), Math.max(0, to));
      if (event.shiftKey) {
        selection.extendTo(held, on, origin);
      } else {
        selection.place(held, on, origin);
      }
    };
    const ids = lanes().map(trackOf);
    const beside = (by: number) => ids[ids.indexOf(track) + by] ?? track;
    const keys: Record<string, () => void> = {
      ArrowDown: () => go(at, beside(1)),
      ArrowLeft: () => go(gridLineFrom(at, -1, place.step() || 1)),
      ArrowRight: () => go(gridLineFrom(at, 1, place.step() || 1)),
      ArrowUp: () => go(at, beside(-1)),
      End: () => go(meter.length()),
      Home: () => go(0),
      PageDown: () => selection.moveToEdge(1, event.shiftKey, origin),
      PageUp: () => selection.moveToEdge(-1, event.shiftKey, origin),
    };
    const move = keys[event.key];
    move?.();
    return move !== undefined;
  };

  const key = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (target?.closest(TYPED)) {
      return;
    }
    const origin = { source: "keyboard" as const };
    const onMarker = [...nodes.values()].includes(target as HTMLElement);
    let taken = onMarker && markerKey(event);
    if (!taken && matchesShortcut(event, selectionShortcuts.all)) {
      selection.selectAll(origin);
      taken = true;
    } else if (!taken && matchesShortcut(event, selectionShortcuts.clear)) {
      // With nothing to put down, Escape is whatever is around it.
      taken = selection.clear(origin).ok;
    }
    if (taken) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  sayKeys(root, selectionShortcuts);
  root.addEventListener("pointerdown", press, true);
  root.addEventListener("keydown", key, true);
  const stops = [
    selection.subscribe((change) => {
      show();
      // A pointer selects what it sees; a key or an agent can go out of sight.
      if (change.type === "commit" && !POINTERS.has(change.source)) {
        reveal();
      }
    }),
    meter.subscribe(show),
    // A track's row is new: the marker is drawn in it, and the keys follow it there.
    watchRows(root, show),
  ];
  show();
  return {
    /** Draws it again, once a view has made its lanes anew. */
    show,
    stop: () => {
      stopDrag?.();
      root.removeEventListener("pointerdown", press, true);
      root.removeEventListener("keydown", key, true);
      for (const stop of stops) {
        stop();
      }
      for (const node of nodes.values()) {
        node.remove();
      }
    },
  };
}
