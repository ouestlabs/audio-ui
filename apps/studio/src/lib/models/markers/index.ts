import { DEFAULT_TEMPO, type Tempo } from "@/lib/engine/time";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import { type Places, POSITION_TAKES, placesOf } from "../time";
import type { Transport } from "../transport";

/** A named place in the song: where a section begins, in beats from the start. */
export interface Marker {
  at: number;
  id: string;
  name: string;
}

export interface Markers {
  /** Names a marker at the place given, in bars: `"3.1"`. A name is the marker's own unless it is taken. */
  add: (name: unknown, at: unknown, origin?: ChangeOrigin) => ModelCallResult;
  readonly agent: AgentFace;
  /** Opens a gesture, a drag: it commits once, at `end`. Says whether it opened one: `false` when one was open. */
  begin: (origin?: ChangeOrigin) => boolean;
  /** Closes the gesture, the markers back where it found them: told as a change, never committed. */
  cancel: () => void;
  readonly confirm?: string;
  /** Closes the gesture, and commits it when a marker moved. */
  end: () => void;
  /** The markers in order, a new list after each change. */
  get: () => readonly Marker[];
  /** Puts the transport on the next marker. */
  goNext: (origin?: ChangeOrigin) => ModelCallResult;
  /** Puts the transport on the previous marker: while it plays, one just passed is passed over, so a second call goes further. */
  goPrevious: (origin?: ChangeOrigin) => ModelCallResult;
  /** Puts the transport on a marker, named by its id or its name. */
  goTo: (marker: unknown, origin?: ChangeOrigin) => ModelCallResult;
  readonly id: string;
  readonly label: string;
  /** Moves a marker, named by its id or its name, to a place in bars. */
  move: (
    marker: unknown,
    at: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** The first marker after `from`, in beats, or `undefined`. */
  next: (from: number) => Marker | undefined;
  /** The last marker before `from`, in beats, or `undefined`. */
  previous: (from: number) => Marker | undefined;
  remove: (marker: unknown, origin?: ChangeOrigin) => ModelCallResult;
  rename: (
    marker: unknown,
    name: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Puts a list back, as a history does: each marker with its id, its name and its place. */
  set: (value: unknown, origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/** How far apart two markers must be to tell: a marker on another is a mistake. */
const SAME_PLACE = 1e-6;

/** How long after a marker, in beats, a playing position still counts as on it. */
const JUST_PASSED = 1;

const byPlace = (a: Marker, b: Marker) => a.at - b.at;

/**
 * The markers of a song, with no framework and no DOM: named places a person
 * jumps between and an agent arranges by name, in bars. Each change says who
 * made it, so a view, a key and an agent are told apart.
 */
export function createMarkers(
  options: {
    confirm?: string;
    id?: string;
    initial?: readonly { at: number; name: string }[];
    label?: string;
    /** How long the arrangement is, in beats: a marker stays inside it. Its places' length, when they have one, is read in its place. */
    length: number;
    /** What names a place in bars: a meter's, through its changes and up to its length. */
    places?: Places;
    tempo?: Tempo;
    /** What goes to a marker: without it, the markers only name places. */
    transport?: Pick<Transport, "beat" | "seek" | "state">;
  } = { length: 1 }
): Markers {
  const signature = { ...DEFAULT_TEMPO, ...options.tempo };
  const { transport } = options;
  const listeners = new Set<(change: ModelChange) => void>();
  let count = 0;
  const nextId = () => {
    count += 1;
    return `marker-${count}`;
  };
  let items: readonly Marker[] = (options.initial ?? [])
    .map((each) => ({ ...each, id: nextId() }))
    .toSorted(byPlace);

  const places = options.places ?? placesOf(signature);
  const { nameOf, parse } = places;
  const length = () => places.length?.() ?? options.length;

  /** The gesture open, a drag: where it began, and who began it. */
  let gesture: { origin: ChangeOrigin; start: readonly Marker[] } | undefined;

  const emit = (
    previous: readonly Marker[],
    origin: ChangeOrigin,
    reason: string,
    { change = true, commit = !gesture } = {}
  ) => {
    const told = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      value: items,
    };
    for (const listener of listeners) {
      if (change) {
        listener({ ...told, gesture: gesture !== undefined, type: "change" });
      }
      if (commit) {
        listener({ ...told, type: "commit" });
      }
    }
  };

  const begin: Markers["begin"] = (origin = {}) => {
    if (gesture) {
      return false;
    }
    gesture = { origin, start: items };
    return true;
  };
  const end: Markers["end"] = () => {
    const ended = gesture;
    gesture = undefined;
    if (ended && ended.start !== items) {
      emit(ended.start, ended.origin, "move", { change: false });
    }
  };
  const cancel: Markers["cancel"] = () => {
    const ended = gesture;
    gesture = undefined;
    if (ended && ended.start !== items) {
      const previous = items;
      items = ended.start;
      emit(previous, { ...ended.origin, reason: "cancel" }, "cancel", {
        commit: false,
      });
    }
  };

  const placeOf = (asked: unknown): { at: number } | { error: string } => {
    const at = parse(asked);
    if (at === undefined) {
      return {
        error: `${POSITION_TAKES} ${JSON.stringify(asked)} is not.`,
      };
    }
    if (at < 0 || at > length()) {
      return {
        error: `A marker goes from ${nameOf(0)} to ${nameOf(length())}, not ${nameOf(at)}.`,
      };
    }
    return { at };
  };

  const find = (asked: unknown): { error: string } | { marker: Marker } => {
    const wanted = String(asked).trim().toLowerCase();
    const byId = items.find((each) => each.id === asked);
    if (byId) {
      return { marker: byId };
    }
    const named = items.filter((each) => each.name.toLowerCase() === wanted);
    if (named.length === 1 && named[0]) {
      return { marker: named[0] };
    }
    if (named.length > 1) {
      return {
        error: `${named.length} markers are named ${JSON.stringify(asked)}: ${named.map((each) => each.id).join(", ")}. Say which by its id.`,
      };
    }
    return {
      error: `No marker is ${JSON.stringify(asked)}. There are ${items.map((each) => each.name).join(", ") || "none"}.`,
    };
  };

  const nameError = (name: unknown) =>
    typeof name === "string" && name.trim().length > 0
      ? undefined
      : "A marker needs a name.";

  const replace = (
    next: readonly Marker[],
    origin: ChangeOrigin,
    reason: string
  ) => {
    const previous = items;
    items = next.toSorted(byPlace);
    emit(previous, origin, reason);
  };

  const set: Markers["set"] = (value, origin = {}) => {
    if (!Array.isArray(value)) {
      return { error: "A list of markers is an array.", ok: false };
    }
    const next = value.filter(
      (each): each is Marker =>
        typeof each?.id === "string" &&
        typeof each.name === "string" &&
        Number.isFinite(each.at)
    );
    replace(next, origin, "set");
    return { ok: true };
  };

  const add: Markers["add"] = (name, at, origin = {}) => {
    const problem = nameError(name);
    if (problem) {
      return { error: problem, ok: false };
    }
    const place = placeOf(at);
    if ("error" in place) {
      return { error: place.error, ok: false };
    }
    const id = nextId();
    replace(
      [...items, { at: place.at, id, name: String(name).trim() }],
      origin,
      "add"
    );
    return { id, ok: true, place: nameOf(place.at) };
  };

  const move: Markers["move"] = (asked, at, origin = {}) => {
    const found = find(asked);
    if ("error" in found) {
      return { error: found.error, ok: false };
    }
    const place = placeOf(at);
    if ("error" in place) {
      return { error: place.error, ok: false };
    }
    if (Math.abs(found.marker.at - place.at) < SAME_PLACE) {
      return { ok: true, place: nameOf(place.at) };
    }
    replace(
      items.map((each) =>
        each.id === found.marker.id ? { ...each, at: place.at } : each
      ),
      origin,
      "move"
    );
    return { ok: true, place: nameOf(place.at) };
  };

  const rename: Markers["rename"] = (asked, name, origin = {}) => {
    const found = find(asked);
    if ("error" in found) {
      return { error: found.error, ok: false };
    }
    const problem = nameError(name);
    if (problem) {
      return { error: problem, ok: false };
    }
    replace(
      items.map((each) =>
        each.id === found.marker.id
          ? { ...each, name: String(name).trim() }
          : each
      ),
      origin,
      "rename"
    );
    return { ok: true };
  };

  const remove: Markers["remove"] = (asked, origin = {}) => {
    const found = find(asked);
    if ("error" in found) {
      return { error: found.error, ok: false };
    }
    replace(
      items.filter((each) => each.id !== found.marker.id),
      origin,
      "remove"
    );
    return { ok: true };
  };

  const markerAfter: Markers["next"] = (from) =>
    items.find((each) => each.at > from + SAME_PLACE);
  const markerBefore: Markers["previous"] = (from) =>
    items.findLast((each) => each.at < from - SAME_PLACE);

  const go = (
    marker: Marker | undefined,
    origin: ChangeOrigin,
    none: string
  ): ModelCallResult => {
    if (!transport) {
      return { error: "These markers have no transport to move.", ok: false };
    }
    if (!marker) {
      return { error: none, ok: false };
    }
    const result = transport.seek(marker.at, { reason: "marker", ...origin });
    return result.ok ? { ...result, marker: marker.name } : result;
  };
  const goTo: Markers["goTo"] = (asked, origin = {}) => {
    const found = find(asked);
    return "error" in found
      ? { error: found.error, ok: false }
      : go(found.marker, origin, "");
  };
  const goNext: Markers["goNext"] = (origin = {}) => {
    const from = transport?.beat() ?? 0;
    return go(
      markerAfter(from),
      origin,
      `No marker comes after ${nameOf(from)}.`
    );
  };
  const goPrevious: Markers["goPrevious"] = (origin = {}) => {
    const from = transport?.beat() ?? 0;
    const held = transport?.state().playing ? JUST_PASSED : 0;
    return go(
      markerBefore(from - held),
      origin,
      `No marker comes before ${nameOf(from)}.`
    );
  };

  return {
    add,
    agent: {
      actions: [
        "add",
        "move",
        "rename",
        "remove",
        ...(transport ? ["goTo", "next", "previous"] : []),
      ],
      call: (action, args, origin) => {
        if (action === "add") {
          return add(args[0], args[1], origin);
        }
        if (action === "move") {
          return move(args[0], args[1], origin);
        }
        if (action === "rename") {
          return rename(args[0], args[1], origin);
        }
        if (action === "goTo") {
          return goTo(args[0], origin);
        }
        if (action === "next") {
          return goNext(origin);
        }
        if (action === "previous") {
          return goPrevious(origin);
        }
        return remove(args[0], origin);
      },
      component: "markers",
      read: () => ({
        markers: items.map((each) => ({
          id: each.id,
          name: each.name,
          place: nameOf(each.at),
        })),
      }),
    },
    begin,
    cancel,
    confirm: options.confirm,
    end,
    get: () => items,
    goNext,
    goPrevious,
    goTo,
    id: options.id ?? "markers",
    label: options.label ?? "Markers",
    move,
    next: markerAfter,
    previous: markerBefore,
    remove,
    rename,
    set,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}