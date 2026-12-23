import { ariaKeyshortcuts, bindDrag, matchesShortcut } from "@ui-sdk/core";
import {
  bypassesGrid,
  SNAP_RADIUS_PX,
  snapToGrid,
} from "@/registry/primitives/grid";
import {
  createEdgeScroll,
  scrollParent,
  seenRows,
} from "@/registry/primitives/timeline/edge-scroll";
import {
  LENGTH_PROPERTY,
  OFFSET_PROPERTY,
  UNIT_PROPERTY,
} from "@/registry/primitives/timeline/layout";
import type { Meter } from "../meter";
import type { ChangeOrigin } from "../parameter";
import type { Selected, Selection } from "../selection";
import { type KeysFor, sayKeys } from "../transport/keys";
import { bindHeldPress, laneAt, revealTrack, watchRows } from "./gestures";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
const LANE = "[data-track]";
/** An automation lane's row's lane: what is drawn on it is that lane's. */
const AUTOMATION_LANE = "[data-automation-of] [data-timeline-lane]";
const ROWS = `${LANE}, ${AUTOMATION_LANE}`;
/** What answers its own press: a clip's title bar, its edges and its fades' handles, an automation line, its points and its segments' handles. The rest of a lane is the selection's. */
const OWN = [
  ...[
    "timeline-clip-header",
    "timeline-clip-trim-start",
    "timeline-clip-trim-end",
    "timeline-clip-fade-in-handle",
    "timeline-clip-fade-out-handle",
  ].map((slot) => `[data-slot="${slot}"]`),
  "[data-automation-curve]",
  "[data-automation-line]",
  "[data-automation-point]",
  // A handle over a stretch selected on an automation lane.
  "[data-automation-handle]",
  // An edge of a comp, on a take lane.
  "[data-take-edge]",
  // In the draw mode, the whole of an automation lane draws.
  "[data-automation-of] [data-timeline-lane][data-drawing]",
].join(", ");

/** A stretch kept beside the one being made, added with Alt: drawn as it is, without its marker. */
const KEPT_CLASS =
  "pointer-events-none absolute inset-y-0 z-30 bg-foreground/15";
/** The stretch selected on one track, its left edge the insert marker. */
const SELECTED_CLASS =
  "pointer-events-none absolute inset-y-0 z-30 border-foreground border-s bg-foreground/15 outline-none focus-visible:border-s-2 focus-visible:border-ring";
/**
 * An edge of the stretch selected, as the waveform draws its selection's: a
 * line a pointer drags, wider to aim at than it is drawn. The start's line is
 * the band's own, the end's its own, inside the band.
 */
const EDGE_CLASS =
  "pointer-events-auto absolute inset-y-0 z-30 w-px cursor-ew-resize outline-none after:absolute after:-inset-x-1 after:inset-y-0 hover:after:bg-foreground/15 focus-visible:after:bg-ring/25 data-[edge=end]:-translate-x-full data-[edge=end]:bg-foreground pointer-coarse:after:-inset-x-3";

/** The keys of an edge: a grid line each way, or as far as it goes. */
const EDGE_KEYS = {
  end: ["ArrowLeft", "ArrowRight", "End"],
  start: ["ArrowLeft", "ArrowRight", "Home"],
} as const;

const POINTERS = new Set<string>(["mouse", "pen", "touch"]);
/** Two places closer than this are one, in beats. */
const SAME_PLACE = 1e-6;

type Edge = "end" | "start";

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
 * one. Focused, the marker moves by grid line (the left and right arrows), by
 * track (up and down), by clip edge (Page Up and Page Down) and to the ends
 * (Home and End), Shift extending. `root` holds the lanes, each with its
 * track's id in `data-track`; the selection is drawn in them.
 * `shortcuts.selection` gives Select all and Escape other keys. Returns how to
 * stop.
 */
export function bindSelection(
  root: HTMLElement,
  models: { meter: Meter; selection: Selection },
  place: {
    /** Places that pull harder than the grid: clips' edges, locators. */
    points?: () => readonly number[];
    step: () => number;
  },
  {
    selection: shortcuts = selectionShortcuts,
  }: {
    selection?: KeysFor<typeof selectionShortcuts>;
  } = {}
) {
  const { meter, selection } = models;
  const nodes = new Map<string, HTMLElement>();
  const edges = new Map<string, Record<Edge, HTMLElement>>();
  /** The drag going on, from a lane or an edge of the stretch: how to let it go, its gesture left open. */
  let dragging: (() => void) | undefined;
  /** A drag going on is over before its pointer is up: its gesture committed (`end`), or put back (`cancel`). */
  const dropDrag = (how: "cancel" | "end") => {
    const drop = dragging;
    if (!drop) {
      return;
    }
    dragging = undefined;
    drop();
    selection[how]();
  };

  /** The rows, a track's or an automation lane's, in their order. */
  const lanes = () => [...root.querySelectorAll<HTMLElement>(ROWS)];
  const trackOf = (lane: Element) =>
    lane.getAttribute("data-track") ??
    lane
      .querySelector("[data-automation-lane]")
      ?.getAttribute("data-automation-lane") ??
    "";
  const rowOf = (track: string) =>
    lanes().find((lane) => trackOf(lane) === track);
  /** The rows of the same kind as a track's: the tracks', or the automation lanes'. */
  const rowsLike = (track: string) => {
    const automated = rowOf(track)?.matches(AUTOMATION_LANE) ?? false;
    return lanes().filter(
      (lane) => lane.matches(AUTOMATION_LANE) === automated
    );
  };
  const nameOfTrack = (track: string) => {
    const lane = rowOf(track);
    return (
      (
        lane?.closest("[data-automation-of]") ?? lane?.parentElement
      )?.getAttribute("aria-label") ?? track
    );
  };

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

  // Its edges: a pair a track, from elements kept for each
  const edgesOf = (track: string) => {
    const known = edges.get(track);
    if (known) {
      return known;
    }
    const made = (edge: Edge) => {
      const node = document.createElement("span");
      node.className = EDGE_CLASS;
      node.setAttribute("data-edge", edge);
      node.setAttribute("data-selection-edge", "");
      node.setAttribute("data-slot", "timeline-selection-edge");
      node.style.left = `calc(var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`;
      return node;
    };
    const pair = { end: made("end"), start: made("start") };
    edges.set(track, pair);
    return pair;
  };
  /** The edges of the band a person focuses, which take the keys; the others' only show where they are. */
  const describeEdge = (
    node: HTMLElement,
    edge: Edge,
    [from, to]: readonly [number, number]
  ) => {
    const at = edge === "start" ? from : to;
    const said = {
      "aria-keyshortcuts": ariaKeyshortcuts(EDGE_KEYS[edge].join(" ")),
      "aria-label": edge === "start" ? "Selection start" : "Selection end",
      "aria-valuemax": String(edge === "start" ? to : meter.length()),
      "aria-valuemin": String(edge === "start" ? 0 : from),
      "aria-valuenow": String(at),
      "aria-valuetext": meter.nameOf(at),
      role: "slider",
      tabindex: "0",
    };
    for (const [name, text] of Object.entries(said)) {
      node.setAttribute(name, text);
    }
    node.removeAttribute("aria-hidden");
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
      const pair = edgesOf(track);
      if (!now.tracks.includes(track)) {
        node.remove();
        pair.start.remove();
        pair.end.remove();
        continue;
      }
      showEdges(lane, track, now);
      node.style.setProperty(OFFSET_PROPERTY, String(from));
      node.style.setProperty(LENGTH_PROPERTY, String(to - from));
      node.toggleAttribute("data-range", now.range !== null);
      if (track === now.head.track) {
        describe(node, now);
      } else {
        hide(node);
      }
      if (node.parentElement !== lane) {
        lane.appendChild(node);
      }
    }
    showOthers(now);
    const head = nodes.get(now.head.track);
    if (focused && head !== document.activeElement) {
      head?.focus({ preventScroll: true });
    }
  };

  /** The stretches kept beside the one being made, a band each on each of its rows, as the band is drawn. */
  const others = new Map<string, HTMLElement>();
  function showOthers(now: Selected) {
    const wanted = new Set<string>();
    (now.others ?? []).forEach((stretch, index) => {
      for (const track of stretch.tracks) {
        const lane = lanes().find((each) => trackOf(each) === track);
        if (!lane) {
          continue;
        }
        const key = `${index}:${track}`;
        wanted.add(key);
        let node = others.get(key);
        if (!node) {
          node = document.createElement("div");
          node.className = KEPT_CLASS;
          node.setAttribute("data-selection-kept", "");
          node.style.left = `calc(var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`;
          node.style.width = `calc(var(${UNIT_PROPERTY}) * var(${LENGTH_PROPERTY}))`;
          others.set(key, node);
        }
        node.style.setProperty(OFFSET_PROPERTY, String(stretch.range[0]));
        node.style.setProperty(
          LENGTH_PROPERTY,
          String(stretch.range[1] - stretch.range[0])
        );
        if (node.parentElement !== lane) {
          lane.appendChild(node);
        }
      }
    });
    for (const [key, node] of others) {
      if (!wanted.has(key)) {
        node.remove();
        others.delete(key);
      }
    }
  }

  /** Draws a band's edges where its stretch begins and ends, after the band, or takes them away from a marker alone. */
  function showEdges(lane: HTMLElement, track: string, now: Selected) {
    const pair = edgesOf(track);
    for (const edge of ["start", "end"] as const) {
      const node = pair[edge];
      if (!now.range) {
        node.remove();
        continue;
      }
      node.style.setProperty(
        OFFSET_PROPERTY,
        String(now.range[edge === "start" ? 0 : 1])
      );
      if (track === now.head.track) {
        describeEdge(node, edge, now.range);
      } else {
        hide(node);
      }
      if (node.parentElement !== lane) {
        lane.appendChild(node);
      }
    }
  }

  /** Whether the selection went to a track just made, its row not drawn yet. */
  let awaited = false;
  /** Scrolls the tracks to the one the selection went to, when it is out of sight. */
  const reveal = () => {
    const { track } = selection.get().head;
    const row = rowOf(track);
    awaited = row === undefined;
    if (row) {
      revealTrack(row);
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
  /** The row a pointer is over among those like `track`'s, or the nearest, above the first or under the last. */
  const trackAt = (clientY: number, track: string) => {
    const rows = rowsLike(track);
    const over =
      rows.find((lane) => clientY < lane.getBoundingClientRect().bottom) ??
      rows.at(-1);
    return over ? trackOf(over) : undefined;
  };

  /** A drag from `lane` scrolls the views near their edges: across past the headers that stay over its start, and down. */
  const scrollNear = (lane: HTMLElement, follow: () => void) => {
    const x = scrollParent(lane, "x");
    const y = scrollParent(lane, "y");
    return createEdgeScroll(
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
          covered: seenRows(y)[0] - y.getBoundingClientRect().top,
          element: y,
        },
      },
      follow
    );
  };

  const pressLane = (lane: HTMLElement, event: PointerEvent) => {
    const origin = { reason: "press", source: event.pointerType || "mouse" };
    // Another finger's drag is over: what it did, one step.
    dropDrag("end");
    selection.begin(origin);
    // With Alt, the stretch selected stays beside the one this drag makes: in its gesture, one step with it.
    if (event.altKey && !event.shiftKey) {
      selection.keep();
    }
    if (event.shiftKey) {
      selection.extendTo(beatAt(lane, event), trackOf(lane), origin);
    } else {
      selection.place(beatAt(lane, event), trackOf(lane), origin);
    }
    nodes.get(selection.get().head.track)?.focus({ preventScroll: true });
    let last = event;
    const follow = () => {
      selection.extendTo(
        beatAt(lane, last),
        trackAt(last.clientY, trackOf(lane)),
        {
          ...origin,
          reason: "drag",
        }
      );
    };
    const edgeScroll = scrollNear(lane, follow);
    const stopBound = bindDrag(root, event, {
      cancelOnEscape: true,
      onEnd: (_, canceled) => {
        edgeScroll.stop();
        dragging = undefined;
        if (canceled) {
          selection.cancel();
        } else {
          selection.end();
        }
      },
      onMove: ({ event: move }) => {
        last = move;
        follow();
        edgeScroll.follow(move.clientX, move.clientY);
      },
      threshold: 3,
    });
    dragging = () => {
      stopBound();
      edgeScroll.stop();
    };
  };

  /** The edge of the head's band where the head is, which keeps the focus as the head moves. */
  const focusHeadEdge = () => {
    const now = selection.get();
    if (now.range) {
      edges
        .get(now.head.track)
        ?.[now.head.at <= now.range[0] ? "start" : "end"].focus({
          preventScroll: true,
        });
    }
  };

  /**
   * Takes an edge of the stretch to `at`, the other one staying: from it to
   * the edge moved, the head on the track it is on, so the tracks stay; a
   * gesture of its own unless `held`, a drag's.
   */
  const moveEdge = (
    edge: Edge,
    at: number,
    origin: ChangeOrigin,
    held = false
  ) => {
    const now = selection.get();
    if (!now.range) {
      return;
    }
    const top = now.tracks[0] ?? now.head.track;
    const bottom = now.tracks.at(-1) ?? now.head.track;
    const other = now.head.track === top ? bottom : top;
    if (!held) {
      selection.begin(origin);
    }
    selection.place(now.range[edge === "start" ? 1 : 0], other, origin);
    selection.extendTo(at, now.head.track, origin);
    if (!held) {
      selection.end();
    }
  };

  const pressEdge = (node: HTMLElement, event: PointerEvent) => {
    const lane = node.parentElement;
    const now = selection.get();
    if (!(lane && now.range)) {
      return;
    }
    const edge: Edge =
      node.getAttribute("data-edge") === "end" ? "end" : "start";
    const origin = { reason: "press", source: event.pointerType || "mouse" };
    dropDrag("end");
    selection.begin(origin);
    moveEdge(edge, now.range[edge === "start" ? 0 : 1], origin, true);
    focusHeadEdge();
    let last = event;
    const follow = () =>
      selection.extendTo(beatAt(lane, last), selection.get().head.track, {
        ...origin,
        reason: "drag",
      });
    const edgeScroll = scrollNear(lane, follow);
    const stopBound = bindDrag(root, event, {
      cancelOnEscape: true,
      onEnd: (_, canceled) => {
        edgeScroll.stop();
        dragging = undefined;
        if (canceled) {
          // Put back as it was: the edge taken keeps the focus.
          selection.cancel();
          edges
            .get(selection.get().head.track)
            ?.[edge].focus({ preventScroll: true });
        } else {
          selection.end();
          focusHeadEdge();
        }
      },
      onMove: ({ event: move }) => {
        last = move;
        follow();
        edgeScroll.follow(move.clientX, move.clientY);
      },
    });
    dragging = () => {
      stopBound();
      edgeScroll.stop();
    };
  };

  const edgeKey = (node: HTMLElement, event: KeyboardEvent) => {
    const now = selection.get();
    if (!now.range || event.altKey || event.ctrlKey || event.metaKey) {
      return false;
    }
    const edge: Edge =
      node.getAttribute("data-edge") === "end" ? "end" : "start";
    const [from, to] = now.range;
    const at = edge === "start" ? from : to;
    const step = place.step() || 1;
    const targets: Record<string, number> = {
      ArrowLeft: gridLineFrom(at, -1, step),
      ArrowRight: gridLineFrom(at, 1, step),
      ...(edge === "start" ? { Home: 0 } : { End: meter.length() }),
    };
    const asked = targets[event.key];
    if (asked === undefined) {
      return false;
    }
    // A key takes an edge no further than the other: a stretch, never a marker.
    const next = Math.min(meter.length(), Math.max(0, asked));
    if (edge === "start" ? next < to - SAME_PLACE : next > from + SAME_PLACE) {
      moveEdge(edge, next, { reason: "keyboard", source: "keyboard" });
      focusHeadEdge();
    }
    return true;
  };

  const press = (event: PointerEvent) => {
    const target = event.target as Element | null;
    if (event.button !== 0 || !target || target.closest(TYPED)) {
      return;
    }
    const edge = target.closest<HTMLElement>("[data-selection-edge]");
    if (edge && root.contains(edge)) {
      event.preventDefault();
      event.stopPropagation();
      pressEdge(edge, event);
      return;
    }
    const lane =
      laneAt(root, target) ?? target.closest<HTMLElement>(AUTOMATION_LANE);
    if (lane && !target.closest(OWN)) {
      event.preventDefault();
      event.stopPropagation();
      pressLane(lane, event);
    }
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
    const ids = rowsLike(track).map(trackOf);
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
    const onEdge = target?.closest<HTMLElement>("[data-selection-edge]");
    let taken =
      (onMarker && markerKey(event)) ||
      (onEdge ? edgeKey(onEdge, event) : false);
    if (!taken && matchesShortcut(event, shortcuts.all)) {
      selection.selectAll(origin);
      taken = true;
    } else if (!taken && matchesShortcut(event, shortcuts.clear)) {
      // With nothing to put down, Escape is whatever is around it.
      taken = selection.clear(origin).ok;
    }
    if (taken) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const unsay = sayKeys(root, shortcuts);
  // A finger held still opens the menu a right-click would.
  const stopHeld = bindHeldPress(root);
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
    watchRows(root, () => {
      show();
      if (awaited) {
        reveal();
      }
    }),
  ];
  show();
  return {
    /** Draws it again, once a view has made its lanes anew. */
    show,
    stop: () => {
      // A drag the view stops in the middle of: what it did is put back.
      dropDrag("cancel");
      stopHeld();
      unsay();
      root.removeEventListener("pointerdown", press, true);
      root.removeEventListener("keydown", key, true);
      for (const stop of stops) {
        stop();
      }
      for (const node of nodes.values()) {
        node.remove();
      }
      for (const pair of edges.values()) {
        pair.start.remove();
        pair.end.remove();
      }
    },
  };
}
