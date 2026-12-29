import { ariaKeyshortcuts, bindDrag } from "@ui-sdk/core";
import {
  LENGTH_PROPERTY,
  OFFSET_PROPERTY,
  UNIT_PROPERTY,
} from "@/registry/primitives/timeline/layout";
import { barNumbers } from "@/registry/primitives/timeline/ruler";
import type { Meter, MeterKind } from "../meter";
import type { Transport } from "../transport";
import { nameField } from "./gestures";

/** A change as the lane shows it: the start's own signature and tempo too, which stay at the start. */
interface Shown {
  at: number;
  /** Its kind and its order among its kind: the same change keeps its element, so the focus stays as it moves. */
  id: string;
  kind: MeterKind;
  /** The start's: named again, never moved nor taken off. */
  own: boolean;
  text: string;
}

/** What is being named: a change, or a new one at a place. */
interface Named {
  at: number;
  /** Put with Alt: a signature there cuts the bar it is inside short. */
  cut: boolean;
  kind: MeterKind | "new";
}

/**
 * Where naming is: none; asked, its field opened where the lane is drawn
 * next; or open, its field in the lane until it hands back what was typed.
 */
type Naming =
  | { phase: "none" }
  | (Named & { phase: "asked" })
  | (Named & { field: HTMLElement; phase: "open" });

/** A place of the changes, as small as the ruler's numbers: after the bar's number on a bar line, else marked by its own line. What does not fit whole before the next place wraps to a line out of sight, the first label too, after an empty one; the place in use shows all it has. */
const PLACE_CLASS =
  "pointer-events-none absolute inset-y-0 flex w-max flex-wrap items-stretch overflow-clip whitespace-nowrap text-[0.625rem] before:h-full focus-within:z-10 focus-within:flex-nowrap focus-within:overflow-visible data-off-bar:border-foreground/40 data-off-bar:border-s";
/** Its end padding takes no room, so a label fits once its text does; one after another keeps its distance at its start. */
const CHANGE_CLASS =
  "pointer-events-auto -me-0.5 flex cursor-ew-resize items-center bg-background px-0.5 not-first:ps-1 tabular-nums outline-none focus-visible:bg-accent data-[kind=signature]:font-medium data-[kind=signature]:text-foreground data-[kind=tempo]:text-muted-foreground data-[own]:cursor-default data-dragging:z-10 data-cut:border-foreground/60 data-cut:border-s data-cut:border-dashed";
/** The start's own signature and tempo, in a corner of the head. */
const OWN_CLASS =
  "flex cursor-default items-center px-1 tabular-nums outline-none hover:bg-muted focus-visible:bg-accent data-[kind=signature]:font-medium data-[kind=signature]:text-foreground data-[kind=tempo]:text-muted-foreground";
const FIELD_CLASS = "pointer-events-auto flex items-center bg-background px-1";

/** A drag goes no further than this before it is one, in px. */
const CLICK_SLOP = 3;
const SAME_PLACE = 1e-6;
/** What follows a tempo change's number while it ramps to the next. */
const RAMP_MARK = " \u2192";
const SIGNATURE_TEXT = /^\s*\d+\s*\/\s*\d+\s*$/;
const ARROWS: Record<string, -1 | 1> = { ArrowLeft: -1, ArrowRight: 1 };

const SHORTCUTS = ariaKeyshortcuts(
  "ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight Delete Enter R"
);

const same = (a: number, b: number) => Math.abs(a - b) < SAME_PLACE;

/**
 * The meter's changes, on the ruler: each signature and tempo change a small
 * label at its place, after the bar's number on a bar line; the start's own,
 * given `start`, in that element (a corner of the head), else first. A press
 * goes there; a drag moves it (a signature from bar line to bar line); the
 * arrows move it a beat or a bar (a signature a bar); Delete takes it off;
 * Enter names it again, "7/8" a signature and 90 a tempo; R makes a tempo
 * change move evenly to the next one's, or hold again, its label followed
 * by an arrow while it ramps; the start's are
 * only named again. A double-click on what holds the lane, the ruler, opens
 * that field at its place, to put one. Drawn straight in `lane` and `start`, which a view
 * renders empty, so React, Vue and the custom elements share them. Returns
 * how to stop.
 */
export function bindMeterLane(
  lane: HTMLElement,
  models: { meter: Meter; transport: Transport },
  place: { step: () => number },
  start?: HTMLElement
) {
  const { meter, transport } = models;
  const nodes = new Map<string, HTMLElement>();
  const shownBy = new WeakMap<HTMLElement, Shown>();
  let naming: Naming = { phase: "none" };
  /** The field open, if one is. */
  const openField = () => (naming.phase === "open" ? naming.field : null);
  /** Whether a change of `kind` at `at`, or a new one there, is being named. */
  const isNamed = (kind: MeterKind | "new", at: number) =>
    naming.phase !== "none" && naming.kind === kind && same(naming.at, at);

  const startTempo = () => transport.tempo.get() as number;

  const shownList = (): Shown[] => {
    const { signatures, tempi } = meter.get();
    return [
      ...signatures.map((each, index) => ({
        at: each.at,
        id: `signature:${index}`,
        kind: "signature" as const,
        own: index === 0,
        text: `${each.beatsPerBar}/${each.beatUnit}`,
      })),
      {
        at: 0,
        id: "tempo:own",
        kind: "tempo" as const,
        own: true,
        text: String(startTempo()),
      },
      ...tempi.map((each, index) => ({
        at: each.at,
        id: `tempo:${index}`,
        kind: "tempo" as const,
        own: false,
        text: each.ramp ? `${each.bpm}${RAMP_MARK}` : String(each.bpm),
      })),
    ];
  };

  const beatOf = (clientX: number) => {
    const rect = lane.getBoundingClientRect();
    const beat =
      ((clientX - rect.left) / Math.max(rect.width, 1)) * meter.length();
    return Math.min(meter.length(), Math.max(0, beat));
  };
  const barOf = (beat: number) => Number(meter.nameOf(beat).split(".")[0]);
  /** Where a change lands: a signature on the bar line nearest, among the bars without it when it is the one moved. */
  const snapped = (kind: MeterKind, beat: number, moving?: number) => {
    if (kind === "signature") {
      return meter.barLineNear(beat, moving);
    }
    const step = place.step();
    return step > 0 ? Math.round(beat / step) * step : beat;
  };

  /** Sets what was typed at a place: a signature, at the bar line there, or a tempo; the start's tempo is the transport's. */
  const typed = (at: number, text: string, cut = false) => {
    const origin = { reason: "rename", source: "keyboard" as const };
    if (SIGNATURE_TEXT.test(text)) {
      meter.signature(cut ? at : meter.barLineNear(at), text, origin, cut);
    } else if (at < SAME_PLACE) {
      transport.tempo.set(text, origin);
    } else {
      meter.tempo(at, text, origin);
    }
  };

  /** Whether a signature cuts the bar it came inside short: off the bar lines of the song without it. */
  const cuts = (shown: Shown) =>
    shown.kind === "signature" &&
    !shown.own &&
    !same(meter.barLineNear(shown.at, shown.at), shown.at);
  const describe = (shown: Shown) =>
    shown.kind === "signature"
      ? `Signature ${shown.text}, ${meter.nameOf(shown.at)}${cuts(shown) ? ", the bar before cut short" : ""}`
      : `Tempo ${shown.text.replace(RAMP_MARK, "")} BPM${shown.text.endsWith(RAMP_MARK) ? ", ramping to the next" : ""}, ${meter.nameOf(shown.at)}`;

  const focusOn = (kind: MeterKind | "new" | undefined, at: number) => {
    for (const node of nodes.values()) {
      const shown = shownBy.get(node);
      if (shown && shown.kind === kind && same(shown.at, at)) {
        node.focus({ preventScroll: true });
      }
    }
  };

  const nameHere = (host: HTMLElement, at: number, text: string) => {
    if (naming.phase === "none") {
      return;
    }
    const { cut, kind } = naming;
    const field = nameField(
      host,
      text,
      (kept) => {
        // A field the lane let go of for another hands back nothing.
        if (openField() !== field) {
          return;
        }
        naming = { phase: "none" };
        if (kept !== undefined && kept.trim() !== text) {
          typed(at, kept.trim(), cut);
        }
        show();
        focusOn(kind, at);
      },
      "Signature or tempo"
    );
    naming = { at, cut, field, kind, phase: "open" };
  };

  const startNaming = (at: number, kind: MeterKind | "new", cut = false) => {
    naming = { at, cut, kind, phase: "asked" };
    show();
  };

  const press = (node: HTMLElement, event: PointerEvent) => {
    const shown = shownBy.get(node);
    if (
      !shown ||
      event.button !== 0 ||
      openField()?.contains(event.target as Node)
    ) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    node.focus({ preventScroll: true });
    const startX = event.clientX;
    const wrapper = node.parentElement as HTMLElement;
    let travelled = false;
    let to = shown.at;
    bindDrag(node, event, {
      onEnd: (_, canceled) => {
        node.removeAttribute("data-dragging");
        if (!travelled) {
          transport.seek(shown.at, { reason: "meter", source: "mouse" });
        } else if (
          canceled ||
          same(to, shown.at) ||
          !meter.move(shown.kind, shown.at, to, {
            reason: "drag",
            source: "mouse",
          }).ok
        ) {
          show();
        }
      },
      onMove: ({ event: move }) => {
        travelled ||= Math.abs(move.clientX - startX) > CLICK_SLOP;
        if (travelled && !shown.own) {
          node.setAttribute("data-dragging", "");
          to = snapped(shown.kind, beatOf(move.clientX), shown.at);
          placeAt(wrapper, to);
        }
      },
    });
  };

  /** Where an arrow takes a change: a signature to the bar line before or after, a tempo a beat, or a bar with Shift. */
  const arrowed = (shown: Shown, direction: -1 | 1, bar: boolean) => {
    if (shown.kind === "signature") {
      return meter.barLineFrom(shown.at, direction, shown.at);
    }
    return bar
      ? meter.parse(String(barOf(shown.at) + direction))
      : shown.at + direction;
  };

  /** R on a tempo change of the song's: it ramps to the next one's, or holds again. Says whether it took the key. */
  const rampKey = (shown: Shown, event: KeyboardEvent) => {
    const taken =
      (event.key === "r" || event.key === "R") &&
      !(event.altKey || event.ctrlKey || event.metaKey) &&
      shown.kind === "tempo" &&
      !shown.own;
    if (taken) {
      meter.ramp(shown.at, undefined, {
        reason: "keyboard",
        source: "keyboard",
      });
    }
    return taken;
  };

  const key = (node: HTMLElement, event: KeyboardEvent) => {
    const shown = shownBy.get(node);
    if (!shown || event.target !== node) {
      return;
    }
    const origin = { reason: "keyboard", source: "keyboard" as const };
    const direction = ARROWS[event.key];
    const plain = !(event.altKey || event.ctrlKey || event.metaKey);
    if (direction && plain && !shown.own) {
      const to = arrowed(shown, direction, event.shiftKey);
      if (to !== undefined && to > 0) {
        // A beat or a bar exactly, whatever the grid: a signature's is a bar line already.
        meter.move(shown.kind, shown.at, to, origin);
      }
    } else if (
      (event.key === "Delete" || event.key === "Backspace") &&
      !shown.own
    ) {
      meter.remove(shown.kind, shown.at, origin);
    } else if (event.key === "Enter" || event.key === "F2") {
      startNaming(shown.at, shown.kind);
    } else if (!rampKey(shown, event)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const makeNode = (own: boolean) => {
    const node = document.createElement("span");
    node.setAttribute("aria-keyshortcuts", SHORTCUTS);
    node.setAttribute("data-slot", "timeline-meter-change");
    node.setAttribute("role", "button");
    node.setAttribute("tabindex", "0");
    node.className = own && start ? OWN_CLASS : CHANGE_CLASS;
    node.addEventListener("pointerdown", (event) => press(node, event));
    node.addEventListener("keydown", (event) => key(node, event));
    node.addEventListener("dblclick", (event) => {
      event.stopPropagation();
      const shown = shownBy.get(node);
      if (shown) {
        startNaming(shown.at, shown.kind);
      }
    });
    return node;
  };

  /** The element of a change, made once and written again. */
  const nodeFor = (shown: Shown) => {
    let node = nodes.get(shown.id);
    if (!node) {
      node = makeNode(shown.own);
      nodes.set(shown.id, node);
    }
    shownBy.set(node, shown);
    node.setAttribute("data-kind", shown.kind);
    node.toggleAttribute("data-own", shown.own);
    node.setAttribute("aria-label", describe(shown));
    // A signature inside a bar: the bar before it is cut short, its line dashed.
    node.toggleAttribute("data-cut", cuts(shown));
    const named = isNamed(shown.kind, shown.at);
    const open = openField();
    if (named && open?.parentElement !== node) {
      nameHere(node, shown.at, shown.text);
    } else if (
      !named &&
      (node.textContent !== shown.text || open?.parentElement === node)
    ) {
      node.textContent = shown.text;
    }
    return node;
  };

  /** The field of a new change, at its place: what it holds at first is the tempo there. */
  const newField = (at: number) => {
    const open = openField()?.parentElement;
    if (open) {
      return open as HTMLElement;
    }
    const host = document.createElement("span");
    host.className = FIELD_CLASS;
    // Once in the lane, where a field can take the focus; a place drawn again since is let go of.
    queueMicrotask(() => {
      if (host.isConnected && naming.phase === "asked") {
        nameHere(host, at, String(meter.tempoAt(at, startTempo())));
      }
    });
    return host;
  };

  let { width } = lane.getBoundingClientRect();
  /** Whether the ruler writes a bar's number at a place, at the zoom shown. */
  let numbered: (at: number) => boolean = () => true;
  const countNumbers = () => {
    const [first, ...changes] = meter.get().signatures;
    if (first && width > 0) {
      numbered = barNumbers(first, changes, width / meter.length());
    }
  };

  /** Leaves room for the number the ruler writes at `at`, where it writes one. */
  const clearNumber = (wrapper: HTMLElement, at: number) => {
    const room =
      same(meter.barLineNear(at), at) && numbered(at)
        ? `calc(0.5rem + ${String(barOf(at)).length}ch)`
        : "";
    if (wrapper.style.paddingInlineStart !== room) {
      wrapper.style.paddingInlineStart = room;
    }
  };

  /** Puts a place at `at`: after the number the ruler writes on a bar line, else marked by its own line. */
  function placeAt(wrapper: HTMLElement, at: number) {
    wrapper.style.setProperty(OFFSET_PROPERTY, String(at));
    wrapper.toggleAttribute("data-off-bar", !same(meter.barLineNear(at), at));
    clearNumber(wrapper, at);
  }

  const wrapperAt = (at: number, index: number) => {
    let wrapper = lane.children[index] as HTMLElement | undefined;
    if (!wrapper?.hasAttribute("data-meter-place")) {
      wrapper = document.createElement("span");
      wrapper.setAttribute("data-meter-place", "");
      wrapper.className = PLACE_CLASS;
      wrapper.style.left = `calc(var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`;
      lane.insertBefore(wrapper, lane.children[index] ?? null);
    }
    placeAt(wrapper, at);
    return wrapper;
  };

  const placesOf = (all: readonly Shown[]) => {
    const places = all.map((each) => each.at);
    if (naming.phase !== "none" && naming.kind === "new") {
      places.push(naming.at);
    }
    return [...new Set(places)].sort((a, b) => a - b);
  };

  function show() {
    countNumbers();
    const all = shownList();
    // The start's own in their corner, given one: the ruler has the changes.
    const placed = start ? all.filter((each) => !each.own) : all;
    if (start) {
      const own = all.filter((each) => each.own).map((each) => nodeFor(each));
      if (
        own.length !== start.children.length ||
        own.some((each, order) => start.children[order] !== each)
      ) {
        start.replaceChildren(...own);
      }
    }
    const places = placesOf(placed);
    places.forEach((at, index) => {
      const wrapper = wrapperAt(at, index);
      const next = places[index + 1];
      wrapper.style.setProperty(LENGTH_PROPERTY, String((next ?? at) - at));
      wrapper.style.maxWidth =
        next === undefined
          ? `calc(100% - var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`
          : `calc(var(${UNIT_PROPERTY}) * var(${LENGTH_PROPERTY}))`;
      const wanted = placed
        .filter((each) => same(each.at, at))
        .map((each) => nodeFor(each));
      if (isNamed("new", at)) {
        wanted.push(newField(at));
      }
      if (
        wanted.length !== wrapper.children.length ||
        wanted.some((each, order) => wrapper.children[order] !== each)
      ) {
        wrapper.replaceChildren(...wanted);
      }
    });
    const ids = new Set(all.map((each) => each.id));
    for (const [id, node] of nodes) {
      if (!ids.has(id)) {
        node.remove();
        nodes.delete(id);
      }
    }
    while (lane.children.length > places.length) {
      lane.lastElementChild?.remove();
    }
  }

  // On what holds the lane, the ruler: it takes the pointer at a press, so a double-click lands on it.
  const ruler = lane.parentElement ?? lane;
  const onDoubleClick = (event: MouseEvent) => {
    const target = event.target as Element;
    if (
      !(
        target.closest?.('[data-slot="timeline-meter-change"]') ||
        openField()?.contains(target)
      )
    ) {
      // With Alt, at the grid's line there: a signature cuts the bar short.
      startNaming(snapped("tempo", beatOf(event.clientX)), "new", event.altKey);
    }
  };

  // A zoom changes the lane's width, and with it which bars have their number.
  const observer =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(([entry]) => {
          width = entry?.contentRect.width ?? width;
          countNumbers();
          for (const wrapper of lane.children as HTMLCollectionOf<HTMLElement>) {
            const at = wrapper.style.getPropertyValue(OFFSET_PROPERTY);
            clearNumber(wrapper, Number(at));
          }
        });
  observer?.observe(lane);
  ruler.addEventListener("dblclick", onDoubleClick);
  const stops = [
    meter.subscribe(() => show()),
    transport.tempo.subscribe(() => show()),
  ];
  show();
  return () => {
    observer?.disconnect();
    ruler.removeEventListener("dblclick", onDoubleClick);
    for (const stop of stops) {
      stop();
    }
    lane.replaceChildren();
    start?.replaceChildren();
  };
}
