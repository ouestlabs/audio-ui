import { ariaKeyshortcuts, bindDrag } from "@ui-sdk/core";
import {
  OFFSET_PROPERTY,
  UNIT_PROPERTY,
} from "@/components/audio-ui/timeline/core/layout";
import { nameField } from "@/models/arrangement/gestures";
import type { Meter, MeterKind } from "@/models/meter";
import type { Transport } from "@/models/transport";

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
type Naming = { at: number; kind: MeterKind | "new" } | null;

const PLACE_CLASS =
  "pointer-events-none absolute inset-y-0 flex items-stretch whitespace-nowrap";
const CHANGE_CLASS =
  "pointer-events-auto flex cursor-ew-resize items-center bg-background px-1 tabular-nums outline-none focus-visible:bg-accent data-[kind=signature]:border-foreground data-[kind=signature]:border-s-2 data-[kind=signature]:font-medium data-[kind=tempo]:text-muted-foreground data-[kind=tempo]:first:border-foreground/40 data-[kind=tempo]:first:border-s data-[own]:cursor-default data-dragging:z-10";
const FIELD_CLASS = "pointer-events-auto flex items-center bg-background px-1";

/** A drag goes no further than this before it is one, in px. */
const CLICK_SLOP = 3;
const SAME_PLACE = 1e-6;
const SIGNATURE_TEXT = /^\s*\d+\s*\/\s*\d+\s*$/;
const ARROWS: Record<string, -1 | 1> = { ArrowLeft: -1, ArrowRight: 1 };

const SHORTCUTS = [
  "ArrowLeft",
  "ArrowRight",
  "Shift+ArrowLeft",
  "Shift+ArrowRight",
  "Delete",
  "Enter",
]
  .map((each) => ariaKeyshortcuts(each))
  .join(" ");

const same = (a: number, b: number) => Math.abs(a - b) < SAME_PLACE;

/**
 * The meter's lane, over the ruler: each signature and tempo change a flat
 * label at its place, the start's own first. A press goes there; a drag moves
 * it (a signature from bar line to bar line); the arrows move it a beat or a
 * bar (a signature a bar); Delete takes it off; Enter names it again, "7/8" a
 * signature and 90 a tempo. A double-click on the lane opens that field at
 * its place, to put one. Drawn straight in `lane`, which a view renders
 * empty, so React, Vue and the custom elements share one lane. Returns how to
 * stop.
 */
export function bindMeterLane(
  lane: HTMLElement,
  models: { meter: Meter; transport: Transport },
  place: { length: number; step: () => number }
) {
  const { meter, transport } = models;
  const nodes = new Map<string, HTMLElement>();
  const shownBy = new WeakMap<HTMLElement, Shown>();
  let naming: Naming = null;
  let field: HTMLElement | null = null;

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
        text: String(each.bpm),
      })),
    ];
  };

  const beatOf = (clientX: number) => {
    const rect = lane.getBoundingClientRect();
    const beat =
      ((clientX - rect.left) / Math.max(rect.width, 1)) * place.length;
    return Math.min(place.length, Math.max(0, beat));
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
  const typed = (at: number, text: string) => {
    const origin = { reason: "rename", source: "keyboard" as const };
    if (SIGNATURE_TEXT.test(text)) {
      meter.signature(meter.barLineNear(at), text, origin);
    } else if (at < SAME_PLACE) {
      transport.tempo.set(text, origin);
    } else {
      meter.tempo(at, text, origin);
    }
  };

  const describe = (shown: Shown) =>
    shown.kind === "signature"
      ? `Signature ${shown.text}, ${meter.nameOf(shown.at)}`
      : `Tempo ${shown.text} BPM, ${meter.nameOf(shown.at)}`;

  const focusOn = (kind: MeterKind | "new" | undefined, at: number) => {
    for (const node of nodes.values()) {
      const shown = shownBy.get(node);
      if (shown && shown.kind === kind && same(shown.at, at)) {
        node.focus({ preventScroll: true });
      }
    }
  };

  const nameHere = (host: HTMLElement, at: number, text: string) => {
    const was = naming;
    field = nameField(
      host,
      text,
      (kept) => {
        field = null;
        naming = null;
        if (kept !== undefined && kept.trim() !== text) {
          typed(at, kept.trim());
        }
        show();
        focusOn(was?.kind, at);
      },
      "Signature or tempo"
    );
  };

  const startNaming = (at: number, kind: MeterKind | "new") => {
    naming = { at, kind };
    show();
  };

  const press = (node: HTMLElement, event: PointerEvent) => {
    const shown = shownBy.get(node);
    if (!shown || event.button !== 0 || field?.contains(event.target as Node)) {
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
          wrapper.style.setProperty(OFFSET_PROPERTY, String(to));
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
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const makeNode = () => {
    const node = document.createElement("span");
    node.setAttribute("aria-keyshortcuts", SHORTCUTS);
    node.setAttribute("data-slot", "timeline-meter-change");
    node.setAttribute("role", "button");
    node.setAttribute("tabindex", "0");
    node.className = CHANGE_CLASS;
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
      node = makeNode();
      nodes.set(shown.id, node);
    }
    shownBy.set(node, shown);
    node.setAttribute("data-kind", shown.kind);
    node.toggleAttribute("data-own", shown.own);
    node.setAttribute("aria-label", describe(shown));
    const named = naming?.kind === shown.kind && same(naming.at, shown.at);
    if (named && field?.parentElement !== node) {
      nameHere(node, shown.at, shown.text);
    } else if (
      !named &&
      (node.textContent !== shown.text || field?.parentElement === node)
    ) {
      node.textContent = shown.text;
    }
    return node;
  };

  /** The field of a new change, at its place: what it holds at first is the tempo there. */
  const newField = (at: number) => {
    if (field?.parentElement) {
      return field.parentElement as HTMLElement;
    }
    const host = document.createElement("span");
    host.className = FIELD_CLASS;
    queueMicrotask(() =>
      nameHere(host, at, String(meter.tempoAt(at, startTempo())))
    );
    return host;
  };

  const wrapperAt = (at: number, index: number) => {
    let wrapper = lane.children[index] as HTMLElement | undefined;
    if (!wrapper?.hasAttribute("data-meter-place")) {
      wrapper = document.createElement("span");
      wrapper.setAttribute("data-meter-place", "");
      wrapper.className = PLACE_CLASS;
      wrapper.style.left = `calc(var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`;
      lane.insertBefore(wrapper, lane.children[index] ?? null);
    }
    wrapper.style.setProperty(OFFSET_PROPERTY, String(at));
    return wrapper;
  };

  const placesOf = (all: readonly Shown[]) => {
    const places = all.map((each) => each.at);
    if (naming?.kind === "new") {
      places.push(naming.at);
    }
    return [...new Set(places)].sort((a, b) => a - b);
  };

  function show() {
    const all = shownList();
    const places = placesOf(all);
    places.forEach((at, index) => {
      const wrapper = wrapperAt(at, index);
      const wanted = all
        .filter((each) => same(each.at, at))
        .map((each) => nodeFor(each));
      if (naming?.kind === "new" && same(naming.at, at)) {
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

  const onDoubleClick = (event: MouseEvent) => {
    if (event.target === lane) {
      startNaming(snapped("tempo", beatOf(event.clientX)), "new");
    }
  };

  lane.addEventListener("dblclick", onDoubleClick);
  const stops = [
    meter.subscribe(() => show()),
    transport.tempo.subscribe(() => show()),
  ];
  show();
  return () => {
    lane.removeEventListener("dblclick", onDoubleClick);
    for (const stop of stops) {
      stop();
    }
    lane.replaceChildren();
  };
}
