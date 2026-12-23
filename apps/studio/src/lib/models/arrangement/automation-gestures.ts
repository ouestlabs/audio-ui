import {
  ariaKeyshortcuts,
  bindDrag,
  isFocusFromKeyboard,
  matchesShortcut,
} from "@ui-sdk/core";
import {
  curveKeyDelta,
  levelAt,
} from "@/components/audio-ui/envelope/geometry";
import {
  bypassesGrid,
  SNAP_RADIUS_PX,
  snapToGrid,
} from "@/components/audio-ui/grid";
import { UNIT_PROPERTY } from "@/components/audio-ui/timeline/layout";
import {
  type Automation,
  type AutomationLane,
  curveThrough,
  numberAtPosition,
  positionAt,
  positionOfNumber,
  type StretchCommand,
  stepped,
  textOfNumber,
} from "../automation";
import type { Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import type { Selection } from "../selection";
import type { Item } from "../sequence";
import type { KeysFor } from "../transport/keys";

/** Where a lane's line is drawn, the lane's id in it: its points, its line's wide stroke, its range input and the value written as a point goes are in it. */
const DRAWN = "[data-automation-lane]";
const POINT = "[data-automation-point]";
const CURVE = "[data-automation-curve]";
const LINE = "[data-automation-line]";
const INPUT = "[data-automation-input]";
const READOUT = "[data-automation-readout]";
/** An automation lane's row's lane: in the draw mode, a press anywhere on it draws. */
const ROW_LANE = "[data-automation-of] [data-timeline-lane]";
/** Steps drawn with Shift are this much of the grid. */
const FINER = 0.25;
/** The selection's band on an automation lane, which takes a stretch's keys. */
const BAND = '[data-automation-of] [data-slot="timeline-time-selection"]';
/** The handles over a stretch selected on a lane: its edges tilt it, its middle stretches it. */
const HANDLES = "[data-automation-handles]";
const HANDLE = "[data-automation-handle]";
/** Where the handles sit: over the stretch, along the lane's top. */
const HANDLES_CLASS =
  "pointer-events-none absolute top-0 z-40 h-2.5 data-[hidden]:hidden";
/** A handle: a small square the pointer drags up and down. */
const HANDLE_CLASS =
  "pointer-events-auto absolute top-0 size-2.5 -translate-x-1/2 cursor-ns-resize touch-none rounded-[2px] border border-primary bg-background hover:bg-primary data-dragging:bg-primary";
/** What each handle does, and what it is called. */
const HANDLE_KINDS = [
  { at: "0%", kind: "start", label: "Tilt from the start" },
  { at: "50%", kind: "scale", label: "Stretch" },
  { at: "100%", kind: "end", label: "Tilt from the end" },
] as const;

/** The keys of a stretch selected on automation lanes, on the selection's band: a clip's, on its points. */
export const stretchShortcuts: Record<StretchCommand, string> = {
  copy: "Mod+C",
  cut: "Mod+X",
  duplicate: "Mod+D",
  erase: "Delete Backspace",
  paste: "Mod+V",
};

/** Does a stretch's command, as its keys and the lane's menu ask. */
export function runStretch(
  automation: Automation,
  command: StretchCommand,
  source: Source,
  /** Over each stretch selected, the last first, one step: the selection's `acrossStretches`. */
  across: Pick<Selection, "acrossStretches"> = {
    acrossStretches: (run) => [run()],
  }
) {
  const origin = { source };
  return across.acrossStretches(() =>
    command === "paste"
      ? automation.paste(undefined, origin)
      : automation[command](origin)
  )[0];
}

/** The keys of a lane's line, on its range input. */
export const lineShortcuts = {
  bend: "Alt+ArrowUp Alt+ArrowDown Alt+Shift+ArrowUp Alt+Shift+ArrowDown",
  clear: "Mod+Delete Mod+Backspace",
  ends: "Home End",
  move: "Shift+ArrowLeft Shift+ArrowRight",
  put: "Enter",
  remove: "Delete Backspace",
  step: "ArrowLeft ArrowRight",
  straighten: "Alt+Delete Alt+Backspace",
  value: "ArrowUp ArrowDown Shift+ArrowUp Shift+ArrowDown PageUp PageDown",
} as const;
const LINE_KEYS = ariaKeyshortcuts(Object.values(lineShortcuts).join(" "));

/** How far the arrows take a value, a share of the travel: Shift a tenth of it, Page Up and Page Down ten times. */
const NUDGE = 0.01;
/** What Alt and an arrow bends a segment by, as the envelope's keys do: five hundredths, ten times that with Shift. */
const BEND_STEP = 0.01;
/** A drag with `mod` held changes the value this much slower. */
const FINE = 0.1;
/** A press goes no further than this before it is a drag, in px. */
const CLICK_SLOP = 3;
/** Higher than this share of the travel, the value is written under its point; further than this share of the lane, before it. */
const HIGH = 0.7;
const LATE = 0.85;

const held = (share: number) => Math.min(1, Math.max(0, share));

/** A value the arrows give: a share of the travel up or down, a switch's or a choice's next, a step of its own at least. */
export function nudgedNumber(
  parameter: AutomationLane["parameter"],
  now: number,
  event: KeyboardEvent
) {
  const by = { ArrowDown: -1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[
    event.key as "ArrowDown"
  ];
  if (stepped(parameter)) {
    return now + Math.sign(by);
  }
  const share = by * NUDGE * (event.shiftKey ? 0.1 : 1);
  const next = numberAtPosition(
    parameter,
    held(positionOfNumber(parameter, now) + share)
  );
  const own =
    parameter.kind === "number" || parameter.kind === undefined
      ? parameter.step
      : undefined;
  return next === now && own ? now + Math.sign(by) * own : next;
}

/** A segment's bend as a signed percentage, as the envelope says it: positive holds its start, negative its end. */
export const curveText = (curve = 0) =>
  `Curve ${curve > 0 ? "+" : ""}${Math.round(curve * 100)}%`;

/**
 * What a drag in the draw mode has drawn, as places and heights: steps
 * `width` beats wide, each at the height the pointer had over it, those it
 * went past between at the heights between; with no width, freehand, the
 * pointer's places, what it went back over drawn anew.
 */
export function strokeOf(width: number | undefined, length: number) {
  const cells = new Map<number, number>();
  let samples: { at: number; height: number }[] = [];
  let was: { at: number; height: number } | undefined;
  const size = Math.max(width ?? 1, 1e-6);
  const last = Math.max(0, Math.ceil(length / size - 1e-9) - 1);
  const cellOf = (at: number) => Math.min(last, Math.floor(at / size));

  const freehand = (at: number, height: number) => {
    const low = Math.min(was?.at ?? at, at);
    const high = Math.max(was?.at ?? at, at);
    samples = [
      ...samples.filter((each) => each.at < low || each.at > high),
      ...(was && Math.abs(was.at - at) > 1e-9 ? [was] : []),
      { at, height },
    ].sort((a, b) => a.at - b.at);
  };
  const steps = (at: number, height: number) => {
    const to = cellOf(at);
    const from = was ? cellOf(was.at) : to;
    const count = Math.abs(to - from);
    for (let step = 0; step <= count; step += 1) {
      const t = count === 0 ? 1 : step / count;
      cells.set(
        from + Math.sign(to - from) * step,
        was ? was.height + (height - was.height) * t : height
      );
    }
  };

  return {
    /** The places and heights the line goes through, in order. */
    path: () =>
      width === undefined
        ? samples
        : [...cells.entries()]
            .sort(([a], [b]) => a - b)
            .flatMap(([cell, height]) => [
              { at: cell * size, height },
              { at: Math.min(length, (cell + 1) * size), height },
            ]),
    /** The pointer gone to a place, at a height. */
    to: (at: number, height: number) => {
      if (width === undefined) {
        freehand(at, height);
      } else {
        steps(at, height);
      }
      was = { at, height };
    },
  };
}

/**
 * The gestures of the automation lanes' lines, the waveform's gain line's: a
 * press on the line puts a point where it is, changing nothing, and a drag
 * goes on with it; a press on a point drags it, no further than the points
 * beside it, pulled to the grid and to their times, finely and off the grid
 * with `mod`, one way alone with Shift; a double-click takes it off. The
 * handle at the middle of a segment that rises or falls bends it, up and
 * down, a double-click straightens it; Alt and a drag on the line bends it
 * there, Alt and a double-click straightens it. What is dragged is written
 * beside it as it goes, a value or a bend; Escape drops the drag. A press off
 * the line is the track's, the selection's.
 *
 * The keys, on a lane's range input: Left and Right go from point to point,
 * Home and End to the first and the last, Up and Down give the value (Shift
 * finer, Page Up and Page Down a tenth of the travel), Shift with Left or
 * Right moves it a step of the grid, Alt with Up or Down bends the segment
 * leaving it (Shift more), Alt with Delete straightens it, Enter puts a point
 * at the insert marker, Delete takes one off, `mod+Delete` clears the lane. The point the keys are
 * on is the model's (`edit`), which an agent reads. `stretch` gives the
 * commands of a stretch other keys. Returns how to stop.
 */
export function bindAutomationGestures(
  root: HTMLElement,
  models: { automation: Automation; selection: Selection },
  place: { nameOf: (beat: number) => string; step: () => number },
  {
    stretch: stretchKeys = stretchShortcuts,
  }: {
    stretch?: KeysFor<typeof stretchShortcuts>;
  } = {}
) {
  const { automation, selection } = models;

  const laneIn = (drawn: Element) =>
    automation.laneOf(drawn.getAttribute("data-automation-lane") ?? "");
  const pointIn = (lane: AutomationLane, id: string | undefined) =>
    automation.points(lane.id).find((point) => point.id === id);
  const heightOf = (lane: AutomationLane, point: Item) =>
    positionOfNumber(lane.parameter, point.value ?? 0);

  /** Where a pointer is on a lane: beats along it, and a share of its travel up it. */
  const measure = (drawn: HTMLElement) => {
    const rect = drawn.getBoundingClientRect();
    const length = Math.max(automation.length(), 1e-9);
    const perBeat = Math.max(rect.width, 1) / length;
    return {
      beatAt: (clientX: number) =>
        Math.min(length, Math.max(0, (clientX - rect.left) / perBeat)),
      height: Math.max(rect.height, 1),
      perBeat,
      shareAt: (clientY: number) =>
        held(1 - (clientY - rect.top) / Math.max(rect.height, 1)),
    };
  };
  /** A place pulled to the grid and to `points`, unless `mod` is held. */
  const onGrid = (
    beat: number,
    perBeat: number,
    event: MouseEvent,
    points: readonly number[] = []
  ) => {
    const step = place.step();
    return step > 0 && !bypassesGrid(event)
      ? snapToGrid(beat, {
          offset: 0,
          points,
          radius: SNAP_RADIUS_PX / perBeat,
          step,
        })
      : beat;
  };

  /** Writes what is dragged beside it as it goes, a point's value or a segment's bend, at its place and its height; or hides it. */
  const readOut = (
    drawn: HTMLElement,
    shown?: { at: number; height: number; text: string }
  ) => {
    const readout = drawn.querySelector<HTMLElement>(READOUT);
    if (!readout) {
      return;
    }
    readout.hidden = !shown;
    if (!shown) {
      return;
    }
    readout.textContent = shown.text;
    readout.style.left = `calc(var(${UNIT_PROPERTY}) * ${shown.at})`;
    readout.style.top = `${(1 - shown.height) * 100}%`;
    readout.toggleAttribute("data-under", shown.height > HIGH);
    readout.toggleAttribute(
      "data-before",
      shown.at > automation.length() * LATE
    );
  };
  const pointShown = (lane: AutomationLane, point: Item | undefined) =>
    point && {
      at: point.start,
      height: heightOf(lane, point),
      text: textOfNumber(lane.parameter, point.value ?? 0),
    };

  /** Gives the keys to a lane's line, on one of its points. */
  const keysTo = (
    drawn: HTMLElement,
    lane: AutomationLane,
    point: string | undefined,
    source: Source
  ) => {
    automation.edit(lane.id, point, { reason: "keys", source });
    drawn.querySelector<HTMLElement>(INPUT)?.focus({ preventScroll: true });
  };

  /** Follows the pointer, then ends the gesture: one step, or none when Escape drops it. */
  const follow = (
    event: PointerEvent,
    move: (event: PointerEvent) => void,
    ended?: (canceled: boolean) => void
  ) =>
    bindDrag(root, event, {
      cancelOnEscape: true,
      onEnd: (_, canceled) => {
        ended?.(canceled);
        if (canceled) {
          automation.cancel();
        } else {
          automation.end();
        }
      },
      onMove: ({ event: moved }) => move(moved),
      threshold: CLICK_SLOP,
    });

  /** A point dragged, in the gesture begun: in time and in value, held between its neighbours. */
  const dragPoint = (
    drawn: HTMLElement,
    lane: AutomationLane,
    id: string,
    event: PointerEvent,
    origin: Required<ChangeOrigin>
  ) => {
    const point = pointIn(lane, id);
    if (!point) {
      automation.cancel();
      return;
    }
    const { height, perBeat } = measure(drawn);
    const start = {
      at: point.start,
      share: heightOf(lane, point),
      x: event.clientX,
      y: event.clientY,
    };
    keysTo(drawn, lane, id, origin.source);
    drawn.setAttribute("data-dragging", "");
    readOut(drawn, pointShown(lane, point));
    follow(
      event,
      (moved) => {
        let across = moved.clientX - start.x;
        let up = moved.clientY - start.y;
        // One way alone: the one it has gone further.
        if (moved.shiftKey) {
          if (Math.abs(across) > Math.abs(up)) {
            up = 0;
          } else {
            across = 0;
          }
        }
        const line = automation.points(lane.id);
        const index = line.findIndex((each) => each.id === id);
        const beside = [line[index - 1], line[index + 1]].flatMap((each) =>
          each ? [each.start] : []
        );
        const at =
          across === 0
            ? start.at
            : onGrid(start.at + across / perBeat, perBeat, moved, beside);
        const fine = bypassesGrid(moved) ? FINE : 1;
        const value =
          up === 0
            ? point.value
            : numberAtPosition(
                lane.parameter,
                held(start.share - (up * fine) / height)
              );
        automation.move(id, { at, value }, origin);
        readOut(drawn, pointShown(lane, pointIn(lane, id)));
      },
      () => {
        drawn.removeAttribute("data-dragging");
        readOut(drawn);
      }
    );
  };

  /** A drag in the draw mode: steps as wide as the grid under the pointer, a quarter as wide with Shift, freehand with `mod` (`strokeOf`). The line is kept on either side; one step, or none when Escape drops it. */
  const drawOn = (
    drawn: HTMLElement,
    lane: AutomationLane,
    event: PointerEvent,
    origin: Required<ChangeOrigin>
  ) => {
    const { beatAt, shareAt } = measure(drawn);
    const stroke = strokeOf(
      bypassesGrid(event)
        ? undefined
        : (place.step() || 1) * (event.shiftKey ? FINER : 1),
      automation.length()
    );
    const valueOf = (height: number) =>
      numberAtPosition(lane.parameter, held(height));
    const add = (moved: PointerEvent) => {
      const at = beatAt(moved.clientX);
      const height = shareAt(moved.clientY);
      stroke.to(at, height);
      automation.drawLine(
        lane.id,
        stroke.path().map((each) => ({
          at: each.at,
          value: valueOf(each.height),
        })),
        origin
      );
      readOut(drawn, {
        at,
        height,
        text: textOfNumber(lane.parameter, valueOf(height)),
      });
    };
    keysTo(drawn, lane, undefined, origin.source);
    automation.begin(origin);
    drawn.setAttribute("data-dragging", "");
    add(event);
    follow(event, add, () => {
      drawn.removeAttribute("data-dragging");
      readOut(drawn);
    });
  };

  /** Whether a place of a lane is in the stretch selected on it. */
  const inStretch = (lane: AutomationLane, at: number) => {
    const { range, tracks } = selection.get();
    return (
      range !== null &&
      tracks.includes(lane.id) &&
      at >= range[0] - 1e-9 &&
      at < range[1] - 1e-9
    );
  };

  /** A drag in the stretch selected: a point taken moves its points together, the stretch with them, pulled to the grid; the line taken goes up and down, a point put at each edge. */
  const dragStretch = (
    drawn: HTMLElement,
    lane: AutomationLane,
    event: PointerEvent,
    origin: Required<ChangeOrigin>,
    pressed?: Item
  ) => {
    const { beatAt, height, perBeat } = measure(drawn);
    const [from] = selection.get().range ?? [0];
    const at = beatAt(event.clientX);
    const start = { x: event.clientX, y: event.clientY };
    const lineShown = () => ({
      at,
      height: positionAt(automation.points(lane.id), at, lane.parameter),
      text: textOfNumber(lane.parameter, automation.valueAt(lane.id, at)),
    });
    automation.begin(origin);
    selection.begin(origin);
    drawn.setAttribute("data-dragging", "");
    readOut(drawn, pressed ? pointShown(lane, pressed) : lineShown());
    follow(
      event,
      (moved) => {
        let across = moved.clientX - start.x;
        let up = moved.clientY - start.y;
        if (moved.shiftKey && pressed) {
          if (Math.abs(across) > Math.abs(up)) {
            up = 0;
          } else {
            across = 0;
          }
        }
        const by = -(up * (bypassesGrid(moved) ? FINE : 1)) / height;
        if (pressed) {
          const to =
            across === 0
              ? from
              : onGrid(from + across / perBeat, perBeat, moved);
          automation.shift(to, by, origin);
          readOut(drawn, pointShown(lane, pointIn(lane, pressed.id)));
        } else {
          automation.raise(by, origin);
          readOut(drawn, lineShown());
        }
      },
      (canceled) => {
        drawn.removeAttribute("data-dragging");
        readOut(drawn);
        if (canceled) {
          selection.cancel();
        } else {
          selection.end();
        }
      }
    );
  };

  /** The segment of a lane's line at a place: the points either side of it, none past the ends. */
  const segmentAt = (lane: AutomationLane, at: number) => {
    const line = automation.points(lane.id);
    const next = line.findIndex((point) => point.start > at);
    const from = next > 0 ? line[next - 1] : undefined;
    const to = next > 0 ? line[next] : undefined;
    return from && to ? { from, to } : undefined;
  };

  /** The segment leaving a point: it and the point after it. */
  const segmentFrom = (lane: AutomationLane, id: string | null) => {
    const line = automation.points(lane.id);
    const index = line.findIndex((point) => point.id === id);
    const from = line[index];
    const to = line[index + 1];
    return from && to ? { from, to } : undefined;
  };

  /** A segment bent through the pointer at a share `t` of it, its bend written there as it goes: by its handle, at its middle, or with Alt on the line. */
  const bend = (
    drawn: HTMLElement,
    lane: AutomationLane,
    segment: { from: Item; to: Item },
    t: number,
    event: PointerEvent,
    origin: Required<ChangeOrigin>,
    handle?: Element
  ) => {
    const { shareAt } = measure(drawn);
    const { from, to } = segment;
    const shown = () => {
      const { curve } = pointIn(lane, from.id) ?? from;
      return {
        at: from.start + (to.start - from.start) * t,
        height: levelAt(
          { curve, x: 0, y: heightOf(lane, from) },
          { x: 1, y: heightOf(lane, to) },
          t
        ),
        text: curveText(curve),
      };
    };
    keysTo(drawn, lane, from.id, origin.source);
    automation.begin(origin);
    handle?.setAttribute("data-dragging", "");
    readOut(drawn, shown());
    follow(
      event,
      (moved) => {
        const curve = curveThrough(
          heightOf(lane, from),
          heightOf(lane, to),
          t,
          shareAt(moved.clientY)
        );
        if (curve !== null) {
          automation.bend(from.id, curve, origin);
        }
        readOut(drawn, shown());
      },
      () => {
        handle?.removeAttribute("data-dragging");
        readOut(drawn);
      }
    );
  };

  /** Alt and a drag on the line: the segment there bent through the pointer, where it was taken. */
  const bendLine = (
    drawn: HTMLElement,
    lane: AutomationLane,
    event: PointerEvent,
    origin: Required<ChangeOrigin>
  ) => {
    const at = measure(drawn).beatAt(event.clientX);
    const segment = stepped(lane.parameter) ? undefined : segmentAt(lane, at);
    if (segment) {
      const { from, to } = segment;
      const t = (at - from.start) / (to.start - from.start || 1);
      bend(drawn, lane, segment, t, event, origin);
    }
  };

  /** A press on the line: a point put where it is, the line unchanged, then dragged; with Alt, the line bent. */
  const pressLine = (
    drawn: HTMLElement,
    lane: AutomationLane,
    event: PointerEvent,
    origin: Required<ChangeOrigin>
  ) => {
    if (event.altKey) {
      bendLine(drawn, lane, event, origin);
      return;
    }
    const { beatAt, perBeat } = measure(drawn);
    automation.begin(origin);
    const put = automation.put(
      lane.id,
      onGrid(beatAt(event.clientX), perBeat, event),
      undefined,
      origin
    );
    if (put.ok) {
      dragPoint(drawn, lane, put.point as string, event, origin);
    } else {
      automation.cancel();
    }
  };

  /** A press in the draw mode, anywhere on a lane: it draws. */
  const pressToDraw = (event: PointerEvent) => {
    const row = (event.target as Element | null)?.closest(ROW_LANE);
    const drawn = row?.querySelector<HTMLElement>(DRAWN);
    const lane = drawn && laneIn(drawn);
    if (!(drawn && lane)) {
      return false;
    }
    event.preventDefault();
    event.stopPropagation();
    drawOn(drawn, lane, event, {
      reason: "draw",
      source: (event.pointerType || "mouse") as Source,
    });
    return true;
  };

  /** A drag on a handle of a stretch selected: up and down it stretches or tilts it, one gesture. */
  const pressHandle = (event: PointerEvent, handle: HTMLElement) => {
    const drawn = handle.closest<HTMLElement>(DRAWN);
    if (!drawn || event.button !== 0) {
      return false;
    }
    event.preventDefault();
    event.stopPropagation();
    const kind = handle.getAttribute("data-automation-handle");
    const { height } = measure(drawn);
    const origin = {
      reason: "drag",
      source: (event.pointerType || "mouse") as Source,
    };
    const startY = event.clientY;
    automation.begin(origin);
    handle.setAttribute("data-dragging", "");
    follow(
      event,
      (moved) => {
        const by =
          -((moved.clientY - startY) * (bypassesGrid(moved) ? FINE : 1)) /
          height;
        if (kind === "scale") {
          automation.scale(by, origin);
        } else {
          automation.tilt(kind, by, origin);
        }
      },
      () => handle.removeAttribute("data-dragging")
    );
    return true;
  };

  const press = (event: PointerEvent) => {
    if (event.button === 0 && automation.drawing() && pressToDraw(event)) {
      return;
    }
    const target = event.target as Element | null;
    const grabbed = target?.closest<HTMLElement>(HANDLE);
    if (grabbed && pressHandle(event, grabbed)) {
      return;
    }
    const drawn = target?.closest<HTMLElement>(DRAWN);
    const lane = drawn && laneIn(drawn);
    const point = target?.closest(POINT);
    const handle = target?.closest(CURVE);
    if (
      event.button !== 0 ||
      !(drawn && lane) ||
      !(point || handle || target?.closest(LINE))
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    drawn.removeAttribute("data-keys");
    const origin = {
      reason: "drag",
      source: (event.pointerType || "mouse") as Source,
    };
    const segment =
      handle && segmentFrom(lane, handle.getAttribute("data-automation-curve"));
    if (segment) {
      bend(drawn, lane, segment, 0.5, event, origin, handle);
    } else {
      pressPoint(
        drawn,
        lane,
        pointIn(
          lane,
          point?.getAttribute("data-automation-point") ?? undefined
        ),
        event,
        origin
      );
    }
  };

  /** A press on a point or on the line: in the stretch selected, the stretch dragged; else the point, or one put there; with Alt, the line bent. */
  const pressPoint = (
    drawn: HTMLElement,
    lane: AutomationLane,
    pressed: Item | undefined,
    event: PointerEvent,
    origin: Required<ChangeOrigin>
  ) => {
    if (event.altKey) {
      pressLine(drawn, lane, event, origin);
    } else if (
      inStretch(lane, pressed?.start ?? measure(drawn).beatAt(event.clientX))
    ) {
      dragStretch(drawn, lane, event, origin, pressed);
    } else if (pressed) {
      automation.begin(origin);
      dragPoint(drawn, lane, pressed.id, event, origin);
    } else {
      pressLine(drawn, lane, event, origin);
    }
  };

  /** A double-click on a point takes it off; with Alt, on the line, straightens the segment there. */
  const doubleClick = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const drawn = target?.closest<HTMLElement>(DRAWN);
    const lane = drawn && laneIn(drawn);
    if (!(drawn && lane)) {
      return;
    }
    const origin = { reason: "doubleClick", source: "mouse" as const };
    const point = target?.closest(POINT)?.getAttribute("data-automation-point");
    const handle = target
      ?.closest(CURVE)
      ?.getAttribute("data-automation-curve");
    if (handle) {
      automation.bend(handle, 0, origin);
    } else if (event.altKey && target?.closest(`${LINE}, ${POINT}`)) {
      const segment = segmentAt(lane, measure(drawn).beatAt(event.clientX));
      if (segment) {
        automation.bend(segment.from.id, 0, origin);
      }
    } else if (point) {
      automation.remove(point, origin);
      keysTo(drawn, lane, undefined, "mouse");
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  // The keys, on a lane's range input
  /** The point the keys are on in a lane: the model's, else the one at the insert marker or the last before it. */
  const currentIn = (lane: AutomationLane) => {
    const told = automation.editing();
    const line = automation.points(lane.id);
    const kept =
      told?.lane === lane.id
        ? line.find((point) => point.id === told.point)
        : undefined;
    const { marker } = selection.get();
    return (
      kept ?? line.findLast((point) => point.start <= marker + 1e-9) ?? line[0]
    );
  };

  const nudged = (lane: AutomationLane, point: Item, event: KeyboardEvent) =>
    nudgedNumber(lane.parameter, point.value ?? 0, event);

  const BY_KEY: Record<string, -1 | 1> = { ArrowLeft: -1, ArrowRight: 1 };

  /** Alt with an arrow on the point the keys are on: the segment leaving it bent, or straightened with Alt and Delete. */
  const bendKey = (
    lane: AutomationLane,
    point: Item,
    next: Item | undefined,
    event: KeyboardEvent
  ) => {
    const origin = { reason: "keyboard", source: "keyboard" as const };
    if (matchesShortcut(event, lineShortcuts.straighten)) {
      automation.bend(point.id, 0, origin);
      return point.id;
    }
    if (!matchesShortcut(event, lineShortcuts.bend)) {
      return;
    }
    const delta =
      next && !stepped(lane.parameter)
        ? curveKeyDelta(
            event,
            { x: 0, y: heightOf(lane, point) },
            { x: 1, y: heightOf(lane, next) },
            BEND_STEP
          )
        : null;
    if (delta !== null) {
      automation.bend(point.id, (point.curve ?? 0) + delta, origin);
    }
    return point.id;
  };

  /** What a key does to the point the keys are on: the point they are on next, `null` for none, `undefined` for a key it leaves. */
  const keyOnPoint = (
    lane: AutomationLane,
    point: Item,
    event: KeyboardEvent
  ) => {
    const origin = { reason: "keyboard", source: "keyboard" as const };
    const line = automation.points(lane.id);
    const index = line.indexOf(point);
    const by = BY_KEY[event.key];
    const bent = bendKey(lane, point, line[index + 1], event);
    if (bent !== undefined) {
      return bent;
    }
    if (matchesShortcut(event, lineShortcuts.remove)) {
      automation.remove(point.id, origin);
      return (line[index - 1] ?? line[index + 1])?.id ?? null;
    }
    if (by && matchesShortcut(event, lineShortcuts.move)) {
      automation.move(
        point.id,
        { at: point.start + by * (place.step() || 1) },
        origin
      );
      return point.id;
    }
    if (by && matchesShortcut(event, lineShortcuts.step)) {
      return (line[index + by] ?? point).id;
    }
    if (matchesShortcut(event, lineShortcuts.value)) {
      automation.move(point.id, { value: nudged(lane, point, event) }, origin);
      return point.id;
    }
  };

  /** What a key does on a lane's line: the lane's own keys, then the point's. */
  const keyOn = (lane: AutomationLane, event: KeyboardEvent) => {
    const origin = { reason: "keyboard", source: "keyboard" as const };
    const point = currentIn(lane);
    const line = automation.points(lane.id);
    if (matchesShortcut(event, lineShortcuts.clear)) {
      automation.clear(lane.id, origin);
      return null;
    }
    if (matchesShortcut(event, lineShortcuts.put)) {
      const put = automation.put(
        lane.id,
        selection.get().marker,
        undefined,
        origin
      );
      return put.ok ? (put.point as string) : (point?.id ?? null);
    }
    if (matchesShortcut(event, lineShortcuts.ends)) {
      return (event.key === "Home" ? line[0] : line.at(-1))?.id ?? null;
    }
    return point ? keyOnPoint(lane, point, event) : undefined;
  };

  /** A stretch's keys, on the selection's band of an automation lane. */
  const stretchKey = (event: KeyboardEvent) => {
    const command = (Object.keys(stretchShortcuts) as StretchCommand[]).find(
      (name) => matchesShortcut(event, stretchKeys[name])
    );
    if (command) {
      event.preventDefault();
      event.stopPropagation();
      runStretch(automation, command, "keyboard", selection);
    }
  };

  const key = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (target?.matches(BAND)) {
      stretchKey(event);
      return;
    }
    const drawn = target?.matches(INPUT) ? target.closest(DRAWN) : null;
    const lane = drawn && laneIn(drawn);
    if (!lane) {
      return;
    }
    drawn.setAttribute("data-keys", "");
    const next = keyOn(lane, event);
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    automation.edit(lane.id, next ?? undefined, {
      reason: "keyboard",
      source: "keyboard",
    });
  };

  /** The keys come to a lane's line on its point, and leave the lines with nothing edited. */
  const focusIn = (event: FocusEvent) => {
    const target = event.target as Element | null;
    const drawn = target?.matches(INPUT) ? target.closest(DRAWN) : null;
    const lane = drawn && laneIn(drawn);
    if (lane) {
      // Ringed when the keys came from the keyboard, not after a press.
      drawn.toggleAttribute("data-keys", isFocusFromKeyboard());
      automation.edit(lane.id, currentIn(lane)?.id, {
        reason: "focus",
        source: "keyboard",
      });
    }
  };
  const focusOut = (event: FocusEvent) => {
    const target = event.target as Element | null;
    const next = event.relatedTarget as Element | null;
    if (!target?.matches(INPUT)) {
      return;
    }
    target.closest(DRAWN)?.removeAttribute("data-keys");
    if (!next?.matches(INPUT)) {
      automation.edit();
    }
  };

  /** A lane's row marked while the draw mode is on, its pointer a crosshair. */
  const markDrawing = (drawn: Element) => {
    const row = drawn.closest<HTMLElement>(ROW_LANE);
    if (row) {
      row.toggleAttribute("data-drawing", automation.drawing());
      row.style.cursor = automation.drawing() ? "crosshair" : "";
    }
  };
  /** The handles over the stretch selected on a lane, shown while it is on it. */
  const showHandles = (drawn: Element) => {
    let handles = drawn.querySelector<HTMLElement>(HANDLES);
    if (!handles) {
      handles = document.createElement("div");
      handles.className = HANDLES_CLASS;
      handles.setAttribute("data-automation-handles", "");
      for (const each of HANDLE_KINDS) {
        const handle = document.createElement("span");
        handle.className = HANDLE_CLASS;
        handle.style.left = each.at;
        handle.setAttribute("data-automation-handle", each.kind);
        handle.setAttribute("aria-hidden", "true");
        handle.title = each.label;
        handles.appendChild(handle);
      }
      drawn.appendChild(handles);
    }
    const lane = laneIn(drawn);
    const { range, tracks } = selection.get();
    const length = Math.max(automation.length(), 1e-9);
    const shown = Boolean(range && lane && tracks.includes(lane.id));
    handles.toggleAttribute("data-hidden", !shown);
    if (range && shown) {
      handles.style.left = `${(range[0] / length) * 100}%`;
      handles.style.width = `${((range[1] - range[0]) / length) * 100}%`;
    }
  };

  /** The range input's name, its value and its keys, as the point the keys are on says them; the row marked while drawing. */
  const say = (drawn: Element) => {
    markDrawing(drawn);
    showHandles(drawn);
    const input = drawn.querySelector<HTMLInputElement>(INPUT);
    const lane = laneIn(drawn);
    if (!(input && lane)) {
      return;
    }
    const line = automation.points(lane.id);
    const told = automation.editing();
    const point =
      told?.lane === lane.id
        ? line.find((each) => each.id === told.point)
        : undefined;
    const now = positionAt(line, selection.get().marker, lane.parameter);
    input.value = String(point ? heightOf(lane, point) : now);
    input.setAttribute(
      "aria-valuetext",
      point
        ? `Point ${line.indexOf(point) + 1} of ${line.length}, ${place.nameOf(point.start)}, ${textOfNumber(lane.parameter, point.value ?? 0)}${point.curve ? `, ${curveText(point.curve)}` : ""}`
        : `${line.length === 0 ? "No" : line.length} points`
    );
    input.setAttribute("aria-keyshortcuts", LINE_KEYS);
    for (const each of drawn.querySelectorAll(POINT)) {
      each.toggleAttribute(
        "data-selected",
        point !== undefined &&
          each.getAttribute("data-automation-point") === point.id
      );
    }
  };

  // The handles follow the selection.
  const stopHandles = selection.subscribe(() => {
    for (const drawn of root.querySelectorAll(DRAWN)) {
      showHandles(drawn);
    }
  });
  root.addEventListener("pointerdown", press, true);
  root.addEventListener("dblclick", doubleClick, true);
  root.addEventListener("keydown", key, true);
  root.addEventListener("focusin", focusIn);
  root.addEventListener("focusout", focusOut);
  return {
    /** Says each lane's range input again, once its points are drawn. */
    say: () => {
      for (const drawn of root.querySelectorAll(DRAWN)) {
        say(drawn);
      }
    },
    stop: () => {
      stopHandles();
      root.removeEventListener("pointerdown", press, true);
      root.removeEventListener("dblclick", doubleClick, true);
      root.removeEventListener("keydown", key, true);
      root.removeEventListener("focusin", focusIn);
      root.removeEventListener("focusout", focusOut);
    },
  };
}