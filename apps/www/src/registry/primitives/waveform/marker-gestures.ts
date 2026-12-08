/** What a hand, a key and an agent do with the markers, over what the waveform gives: its state, its gestures, its selection. */

import { createInlineEdit, type Store } from "@ui-sdk/core";
import type { Stretch } from "./cues";
import {
  endOfMarker,
  isOf,
  kinOf,
  markerName,
  markerRefused,
  markersIn,
  nextId,
  placeOf,
  timesWith,
  type WaveformMarker,
  type WaveformMarkerChange,
  withPlace,
} from "./markers";
import type { laneRows } from "./paint";
import { formatTime } from "./ruler";

/** What the markers add to the waveform's state. */
export interface MarkersState {
  /** The one last pressed or gone to: its edges follow the selection's, and the keys are on it. */
  marker: string | null;
  /** One being dragged, where it would go. */
  markerDraft: WaveformMarker | null;
  markers: readonly WaveformMarker[] | null;
  /** The one under the pointer, whose place is shown over the sound. */
  markerUnder: string | null;
  /** The one whose name is being written. */
  naming: string | null;
}

/** Each marker where it is drawn: one being dragged, where it would go. */
export const markersShown = ({ markerDraft, markers }: MarkersState) =>
  markerDraft
    ? (markers ?? []).map((marker) =>
        marker.id === markerDraft.id ? markerDraft : marker
      )
    : (markers ?? []);

interface MarkersKit<State extends MarkersState> {
  announce: (message: string) => void;
  /** Asks for other markers. Returns whether they were taken. */
  change: (
    markers: readonly WaveformMarker[],
    reason: string,
    event?: Event
  ) => boolean;
  /** Selects stretches, the last one active, with the caret at its start. */
  choose: (
    ranges: readonly Stretch[],
    reason: string,
    event?: Event
  ) => unknown;
  clickSlop: number;
  context: Parameters<typeof createInlineEdit<State>>[0] & {
    store: Store<State>;
  };
  cues: () => readonly number[];
  /** Follows a press until it lifts; returns whether it was taken. */
  drag: (
    element: HTMLElement,
    event: PointerEvent,
    on: {
      end: (event: PointerEvent, canceled: boolean) => void;
      move: (event: PointerEvent) => void;
    }
  ) => boolean;
  duration: () => number;
  inert: () => boolean;
  /** Lights the cue or the marker a time went onto. */
  light: (time: number | null) => void;
  modHeld: (event: PointerEvent) => boolean;
  reveal: (time: number, event?: Event) => void;
  scrub: (time: number | null) => void;
  /** What is selected, or the carets; the caret with neither. */
  selections: () => readonly Stretch[];
  setTrack: (name: string, reason: string, event?: Event) => unknown;
  snap: (time: number, times: readonly number[]) => number;
  steps: () => { largeStep: number; step: number };
  timeAt: (element: Element, clientX: number) => number;
  track: () => string | null;
  tracks: () => readonly string[];
}

/** Which end of a marker a press is on: its edges', else all of it. */
type Grip = "end" | "start" | null;

export function createMarkers<State extends MarkersState>(
  kit: MarkersKit<State>
) {
  const { store } = kit.context;
  const state = (): MarkersState => store.get();
  const set = (next: Partial<MarkersState>) =>
    store.set(next as Partial<State>);
  const all = () => state().markers ?? [];
  const find = (id: string | null) => all().find((marker) => marker.id === id);
  const words = (marker: WaveformMarker) => {
    const at = formatTime(marker.time, 0.01);
    const to = marker.length
      ? ` to ${formatTime(endOfMarker(marker), 0.01)}`
      : "";
    return `${markerName(marker, all())}, ${at}${to}`;
  };
  const put = (marker: WaveformMarker, reason: string, event?: Event) =>
    kit.change(
      all().map((each) => (each.id === marker.id ? marker : each)),
      reason,
      event
    );
  const remove = (id: string, reason: string, event?: Event) => {
    const marker = find(id);
    const said = marker && words(marker);
    if (
      !(
        said &&
        kit.change(
          all().filter((each) => each.id !== id),
          reason,
          event
        )
      )
    ) {
      return false;
    }
    if (state().marker === id) {
      set({ marker: null });
    }
    kit.announce(`${said} removed`);
    return true;
  };
  const naming = createInlineEdit(kit.context, {
    commit: (id, text, { event }) => {
      const marker = find(id);
      const label = text.trim();
      if (marker && label !== (marker.label ?? "")) {
        const { label: _, ...rest } = marker;
        put(label ? { ...rest, label } : rest, "input-change", event);
      }
      return true;
    },
    disabled: () => kit.inert(),
    key: "naming",
    value: (id) => find(id)?.label ?? "",
  });
  /** Puts a marker at each stretch, and gives them. */
  const add = (
    places: readonly (Pick<WaveformMarker, "label" | "length" | "time"> &
      Partial<WaveformMarker>)[],
    reason: string,
    event?: Event
  ) => {
    const made: WaveformMarker[] = [];
    for (const place of places) {
      const track = kit.track();
      const marker = {
        ...(track === null ? {} : { track }),
        ...place,
        id: place.id ?? nextId([...all(), ...made]),
      };
      const refused = markerRefused(marker, {
        duration: kit.duration(),
        ids: [...all(), ...made].map(({ id }) => id),
        tracks: kit.tracks(),
      });
      if (refused) {
        throw new Error(refused);
      }
      made.push(marker);
    }
    const last = made.at(-1);
    if (!(last && kit.change([...all(), ...made], reason, event))) {
      return null;
    }
    set({ marker: last.id });
    kit.announce(
      made.length > 1 ? `${made.length} markers added` : `${words(last)} added`
    );
    return made;
  };
  /** Selects a marker's place, and that of every other of its name. */
  const choose = (marker: WaveformMarker, reason: string, event?: Event) => {
    const others = kinOf(marker, all()).filter(({ id }) => id !== marker.id);
    if (marker.track !== undefined && marker.track !== kit.track()) {
      kit.setTrack(marker.track, reason, event);
    }
    kit.choose([...others, marker].map(placeOf), reason, event);
    set({ marker: marker.id });
  };
  /** A marker's place, with one end, or all of it, taken to `time`. */
  const taken = (marker: WaveformMarker, grip: Grip, time: number) => {
    const [start, end] = placeOf(marker);
    const duration = kit.duration();
    if (grip === "end") {
      return withPlace(marker, [start, time], duration);
    }
    if (grip === "start") {
      return withPlace(marker, [time, end], duration);
    }
    const at = Math.min(Math.max(time, 0), duration - (end - start));
    return withPlace(marker, [at, at + end - start], duration);
  };
  const order = () => markersIn(all(), kit.track());
  /** The marker the keys are on: the one pressed, else the first. */
  const current = () => find(state().marker) ?? order()[0];
  const go = (event: KeyboardEvent) => {
    const list = order();
    const at = current();
    const index = list.findIndex(({ id }) => id === at?.id);
    const to = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      End: list.length - 1,
      Home: 0,
    }[event.key];
    const next =
      to === undefined
        ? undefined
        : list[Math.min(Math.max(to, 0), list.length - 1)];
    if (!next) {
      return to !== undefined;
    }
    set({ marker: next.id });
    kit.reveal(next.time, event);
    return true;
  };
  const nudge = (marker: WaveformMarker, event: KeyboardEvent) => {
    const { largeStep, step } = kit.steps();
    const fine = event.shiftKey ? step / 10 : step;
    const by = {
      ArrowDown: -fine,
      ArrowUp: fine,
      PageDown: -largeStep,
      PageUp: largeStep,
    }[event.key];
    if (by === undefined) {
      return false;
    }
    // With Alt, its end: a moment becomes a range.
    const next = event.altKey
      ? taken(marker, "end", Math.max(marker.time, endOfMarker(marker) + by))
      : taken(marker, null, marker.time + by);
    put(next, "keyboard", event);
    return true;
  };
  const follow = (
    element: HTMLElement,
    event: PointerEvent,
    marker: WaveformMarker,
    grip: Grip
  ) => {
    // With Alt, a moment is pulled apart into a range.
    const split = event.altKey && !marker.length;
    const held = split ? "end" : grip;
    const from = held === "end" ? endOfMarker(marker) : marker.time;
    const pressed = kit.timeAt(element, event.clientX);
    const times = timesWith(kit.cues(), all(), kit.track(), marker.id);
    let moved = false;
    return kit.drag(element, event, {
      end: (end, canceled) => {
        const { markerDraft } = state();
        kit.light(null);
        kit.scrub(null);
        set({ markerDraft: null });
        if (!canceled && moved && markerDraft) {
          put(markerDraft, "drag", end);
          choose(markerDraft, "drag", end);
          kit.announce(words(markerDraft));
        }
      },
      move: (move) => {
        if (!moved && Math.abs(move.clientX - event.clientX) < kit.clickSlop) {
          return;
        }
        moved = true;
        const raw = from + kit.timeAt(element, move.clientX) - pressed;
        const to = kit.modHeld(move) ? raw : kit.snap(raw, times);
        set({ markerDraft: taken(marker, held, to) });
        kit.light(to);
        kit.scrub(Math.min(Math.max(to, 0), kit.duration()));
      },
    });
  };
  const need = () => {
    if (state().markers === null) {
      throw new Error("There are no markers here: give some, `[]` to begin.");
    }
  };
  const known = (id: string) => {
    need();
    const marker = find(id);
    if (!marker) {
      throw new Error(
        `No marker "${id}". Markers: ${
          all()
            .map((each) => each.id)
            .join(", ") || "none"
        }.`
      );
    }
    return marker;
  };
  return {
    naming,
    /** Marks each range and caret selected, from M; one alone has its name asked for. */
    mark: (event: KeyboardEvent) => {
      if (state().markers === null || kit.inert()) {
        return false;
      }
      const made = add(
        [...kit.selections()]
          .sort(([a], [b]) => a - b)
          .map(([start, end]) => ({
            time: start,
            ...(end > start ? { length: end - start } : {}),
          })),
        "keyboard",
        event
      );
      const [first] = made ?? [];
      if (first && made?.length === 1) {
        naming.start(first.id, { event, reason: "imperative" });
      }
      return true;
    },
    /** A press in the strip: on a marker it takes it, off them it marks nothing. Returns whether it took one. */
    press: (
      event: PointerEvent,
      element: HTMLElement,
      id: string,
      grip: Grip
    ) => {
      const marker = find(id);
      if (!marker || kit.inert() || event.button !== 0) {
        return false;
      }
      if (!follow(element, event, marker, marker.length ? grip : null)) {
        return false;
      }
      choose(marker, "press", event);
      kit.scrub(grip === "end" ? endOfMarker(marker) : marker.time);
      return true;
    },
    point: (id: string | null) => {
      if (id !== state().markerUnder) {
        set({ markerUnder: id });
      }
    },
    /** A double-click in the strip: on a marker its name is written anew, off them one is put there. */
    double: (event: MouseEvent, element: HTMLElement, id: string | null) => {
      if (kit.inert() || state().markers === null) {
        return;
      }
      const named =
        id ??
        add(
          [{ time: kit.timeAt(element, event.clientX) }],
          "double-click",
          event
        )?.[0]?.id;
      if (named) {
        naming.start(named, { event, reason: "double-click" });
      }
    },
    key: (event: KeyboardEvent) => {
      const marker = current();
      if (!marker || kit.inert() || event.metaKey || event.ctrlKey) {
        return false;
      }
      if (event.key === "Enter" || event.key === "F2") {
        set({ marker: marker.id });
        naming.start(marker.id, { event, reason: "enter-key" });
        return true;
      }
      if (event.key === " ") {
        choose(marker, "keyboard", event);
        kit.announce(`Selected ${words(marker)}`);
        return true;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        const list = order();
        const index = list.findIndex(({ id }) => id === marker.id);
        const next = list[index + 1] ?? list[index - 1];
        if (remove(marker.id, "keyboard", event)) {
          set({ marker: next?.id ?? null });
        }
        return true;
      }
      return nudge(marker, event) || go(event);
    },
    current,
    type: (time: number, event: Event) => {
      const marker = current();
      if (marker && !kit.inert()) {
        put(taken(marker, null, time), "input-change", event);
      }
    },
    /** The selection's edges went from `before` to `after`: the marker it was made from goes with them. */
    reshape: (
      before: Stretch | null,
      after: Stretch | null,
      reason: string,
      event?: Event
    ) => {
      const marker = find(state().marker);
      if (
        before &&
        after &&
        marker?.length &&
        Math.abs(marker.time - before[0]) < 1e-6 &&
        Math.abs(endOfMarker(marker) - before[1]) < 1e-6
      ) {
        put(withPlace(marker, after, kit.duration()), reason, event);
      }
    },
    words,
    api: {
      addMarker: (asked: WaveformMarkerChange & { track?: string } = {}) => {
        need();
        const [start, end] = kit.selections().at(-1) ?? [0, 0];
        const place =
          asked.time === undefined
            ? { time: start, ...(end > start ? { length: end - start } : {}) }
            : { time: asked.time };
        return (
          !kit.inert() && add([{ ...place, ...asked }], "imperative") !== null
        );
      },
      removeMarker: (id: string) => {
        known(id);
        return !kit.inert() && remove(id, "imperative");
      },
      selectMarker: (id: string) => {
        const marker = known(id);
        if (kit.inert()) {
          return false;
        }
        choose(marker, "imperative");
        return true;
      },
      setMarkers: (markers: readonly WaveformMarker[]) => {
        need();
        const ids: string[] = [];
        for (const marker of markers) {
          const refused = markerRefused(marker, {
            duration: kit.duration(),
            ids,
            tracks: kit.tracks(),
          });
          if (refused) {
            throw new Error(refused);
          }
          ids.push(marker.id);
        }
        return (
          !kit.inert() &&
          Boolean(markers.length || all().length) &&
          kit.change(markers, "imperative")
        );
      },
      updateMarker: (id: string, change: WaveformMarkerChange) => {
        const before = known(id);
        const next = { ...before, ...change };
        const refused = markerRefused(next, {
          duration: kit.duration(),
          ids: [],
          tracks: kit.tracks(),
        });
        if (refused) {
          throw new Error(refused);
        }
        return !kit.inert() && put(next, "imperative");
      },
    },
    isOfTrack: (marker: WaveformMarker) => isOf(marker, kit.track()),
  };
}

/** What the strip shows, from the state: where its window is, and the track edited. */
interface StripView extends MarkersState {
  edited: string | null;
  /** How far across the window a time is, from 0 to 1. */
  share: (time: number) => number;
  /** What tells two windows apart. */
  window: string;
}

interface Place {
  from: number;
  marker: WaveformMarker;
  to: number;
}

/** Where a tag is in the strip: over its range, or a moment's from its time, its name giving way to the next one's. */
function roomOf({ from, marker, to }: Place, places: readonly Place[]) {
  const start = Math.max(from, 0);
  const left = `${start * 100}%`;
  if (marker.length) {
    return {
      left,
      maxWidth: "",
      width: `${(Math.min(to, 1) - start) * 100}%`,
    };
  }
  const next = places.find((each) => each.from > from);
  const room = Math.min(next?.from ?? 1, 1) - start;
  return { left, maxWidth: `${room * 100}%`, width: "" };
}

/** The markers of the name of the one pointed at. */
function litOf(markers: readonly WaveformMarker[], id: string | null) {
  const under = markers.find((marker) => marker.id === id);
  return new Set(under ? kinOf(under, markers).map((each) => each.id) : []);
}

/**
 * Fills the strip with each marker's name at its place, over its length for a
 * range, kept in sight while its range runs on: the one whose name is written
 * has a field in its place. Returns what empties it.
 */
export function followMarkers(
  el: HTMLElement,
  store: Store<object>,
  view: () => StripView,
  naming: ReturnType<typeof createInlineEdit>
) {
  const tags = new Map<string, HTMLElement>();
  let field: { element: HTMLInputElement; id: string; off: () => void } | null =
    null;
  const make = (slot: string, style: Record<string, string>) => {
    const element = el.ownerDocument.createElement("span");
    element.dataset.slot = slot;
    Object.assign(element.style, style);
    return element;
  };
  const tagOf = (id: string) => {
    const known = tags.get(id);
    if (known) {
      return known;
    }
    const tag = make("waveform-marker-tag", {
      position: "absolute",
      touchAction: "none",
    });
    tag.dataset.marker = id;
    tag.appendChild(make("waveform-marker-name", {}));
    for (const edge of ["start", "end"]) {
      const grip = make("waveform-marker-edge", { position: "absolute" });
      grip.dataset.edge = edge;
      tag.appendChild(grip);
    }
    tags.set(id, tag);
    el.appendChild(tag);
    return tag;
  };
  const closeField = () => {
    const was = field;
    field = null;
    was?.off();
    was?.element.remove();
  };
  const openField = (id: string, tag: HTMLElement, hint: string) => {
    const element = el.ownerDocument.createElement("input");
    element.dataset.slot = "waveform-marker-field";
    element.setAttribute("aria-label", "Marker name");
    element.autocomplete = "off";
    element.placeholder = hint;
    element.spellcheck = false;
    element.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (naming.inputKeydown(event)) {
        event.preventDefault();
      }
    });
    element.addEventListener("focusout", (event) => {
      if (field?.element === element) {
        naming.end("focus-out", event);
      }
    });
    for (const type of ["pointerdown", "dblclick", "click"]) {
      element.addEventListener(type, (event) => event.stopPropagation());
    }
    tag.appendChild(element);
    field = { element, id, off: noop };
    field.off = naming.bindInput(element);
  };
  /** A marker's tag as it is: pressed, lit, of another track, its name being written. */
  const dress = (
    marker: WaveformMarker,
    { edited, marker: active, naming: named }: StripView,
    { lit, text }: { lit: boolean; text: string }
  ) => {
    const tag = tagOf(marker.id);
    tag.toggleAttribute("data-range", Boolean(marker.length));
    tag.toggleAttribute("data-active", marker.id === active);
    tag.toggleAttribute("data-lit", lit);
    tag.toggleAttribute("data-numbered", !marker.label);
    tag.toggleAttribute("data-naming", marker.id === named);
    tag.toggleAttribute("data-elsewhere", !isOf(marker, edited));
    const name = tag.firstElementChild as HTMLElement;
    if (name.textContent !== text) {
      name.textContent = text;
    }
    if (marker.id === named && field?.id !== named) {
      closeField();
      openField(marker.id, tag, text);
    }
    return tag;
  };
  let drawn = "";
  const paint = () => {
    const now = view();
    const markers = markersShown(now);
    const { edited, marker: active, markerUnder, naming: named } = now;
    const next = JSON.stringify([
      markers,
      now.window,
      edited,
      active,
      markerUnder,
      named,
    ]);
    if (next === drawn) {
      return;
    }
    drawn = next;
    const left = new Set(tags.keys());
    const group = litOf(markers, markerUnder);
    const places = markers
      .map((marker) => ({
        from: now.share(marker.time),
        marker,
        to: now.share(endOfMarker(marker)),
      }))
      .sort((a, b) => a.from - b.from);
    for (const place of places) {
      const { from, marker, to } = place;
      if (to < 0 || from > 1) {
        continue;
      }
      left.delete(marker.id);
      const tag = dress(marker, now, {
        lit: group.has(marker.id),
        text: markerName(marker, markers),
      });
      Object.assign(tag.style, roomOf(place, places));
    }
    if (field && field.id !== named) {
      closeField();
    }
    for (const id of left) {
      tags.get(id)?.remove();
      tags.delete(id);
    }
  };
  paint();
  const off = store.subscribe(paint);
  return () => {
    off();
    closeField();
    for (const tag of tags.values()) {
      tag.remove();
    }
  };
}

/** Draws the markers' lines over the sound in `el`, each in its track's row, and the place of those lit. Returns what empties it. */
export function followMarkerLines(
  el: HTMLElement,
  store: Store<object>,
  view: () => StripView,
  rowsAt: (height: number) => {
    rows: ReturnType<typeof laneRows>;
    tracks: readonly string[];
  }
) {
  let drawn = "";
  const paint = () => {
    const now = view();
    const markers = markersShown(now);
    const { edited, marker: active, markerUnder } = now;
    const { rows, tracks } = rowsAt(el.clientHeight);
    const lit = litOf(markers, markerUnder);
    const next = JSON.stringify([
      markers,
      now.window,
      edited,
      active,
      markerUnder,
      rows,
    ]);
    if (next === drawn) {
      return;
    }
    drawn = next;
    const marks: HTMLElement[] = [];
    const put = (
      slot: string,
      marker: WaveformMarker,
      style: Record<string, string>
    ) => {
      const mark = el.ownerDocument.createElement("span");
      const row =
        marker.track === undefined
          ? undefined
          : rows[tracks.indexOf(marker.track)];
      mark.dataset.slot = slot;
      mark.toggleAttribute("data-active", marker.id === active);
      mark.toggleAttribute("data-elsewhere", !isOf(marker, edited));
      Object.assign(mark.style, {
        height: row ? `${row[1]}px` : "100%",
        position: "absolute",
        top: row ? `${row[0]}px` : "0",
        ...style,
      });
      marks.push(mark);
    };
    for (const marker of markers) {
      const [from, to] = placeOf(marker).map(now.share);
      if (from === undefined || to === undefined || to < 0 || from > 1) {
        continue;
      }
      if (marker.length && lit.has(marker.id)) {
        put("waveform-marker-place", marker, {
          left: `${from * 100}%`,
          width: `${(to - from) * 100}%`,
        });
      }
      for (const at of marker.length ? [from, to] : [from]) {
        put("waveform-marker-line", marker, { left: `${at * 100}%` });
      }
    }
    el.replaceChildren(...marks);
  };
  paint();
  const off = store.subscribe(paint);
  const observer =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(paint);
  observer?.observe(el);
  return () => {
    off();
    observer?.disconnect();
    el.replaceChildren();
  };
}

const noop = () => undefined;
