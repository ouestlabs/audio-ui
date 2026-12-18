import type { Clipboard } from "../clipboard";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import { type Sequence, selectionOf } from "../sequence";
import { type Places, POSITION_TAKES } from "../time";
import type { Transport } from "../transport";

/** A place on a track, in beats. */
export interface Place {
  at: number;
  track: string;
}

/** What is selected on the tracks: the insert marker alone, or a stretch of time through the tracks. */
export interface Selected {
  /** Where the selection began: what Shift extends from. */
  anchor: Place;
  /** Where it goes to: what a drag and Shift move. */
  head: Place;
  /** Where the insert marker is: the stretch's start, when there is one. */
  marker: number;
  /** Other stretches kept selected beside this one, added with Alt and a drag: what a command of the time does to each. */
  others?: readonly Stretch[];
  /** The stretch of time, `[from, to]` in beats, or `null`: the marker alone. */
  range: readonly [number, number] | null;
  /** The tracks it runs through, in their order: or the automation lanes, when it was drawn on one. */
  tracks: readonly string[];
}

/** A stretch of time selected, and the rows it is on. */
export interface Stretch {
  range: readonly [number, number];
  tracks: readonly string[];
}

export interface Selection {
  /** Runs `run` once for each stretch selected, the last first, the selection on that one alone each time, in one step of undo: a command of the time over every stretch. Gives back what each run gave, and puts the stretches back. */
  acrossStretches: <T>(run: () => T) => T[];
  readonly agent: AgentFace;
  /** Opens a gesture, a drag: it commits once, at `end`. Says whether it opened one: `false` when one was open. */
  begin: (origin?: ChangeOrigin) => boolean;
  /** Closes the gesture, what was selected put back: told as a change, never committed. */
  cancel: () => void;
  /** Puts down the time selection or the clips'; the insert marker stays. */
  clear: (origin?: ChangeOrigin) => ModelCallResult;
  /** Closes the gesture and commits it. */
  end: () => void;
  /** Takes the selection from where it began to a place, on a track or on the one it is on. */
  extendTo: (
    at: unknown,
    track?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  get: () => Selected;
  readonly id: string;
  /** Inside a gesture, keeps the stretch selected beside the one it makes: Alt with a drag. Each change of the gesture carries it, until it ends. */
  keep: () => void;
  readonly label: string;
  /** Goes to the next edge of a clip on the tracks selected, or the one before; `extend` takes the selection there. */
  moveToEdge: (
    direction: -1 | 1,
    extend?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Puts the insert marker at a place, on a track or on the one it is on. */
  place: (
    at: unknown,
    track?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Selects `[from, to]` through the tracks named, or the automation lanes, or the ones it is on. */
  select: (
    from: unknown,
    to: unknown,
    tracks?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Selects every clip shown. */
  selectAll: (origin?: ChangeOrigin) => ModelCallResult;
  /** Selects clips by id or name, in place of a time selection. */
  selectClips: (clips: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Selects a track's whole lane; `extend`, every lane from where the selection began. */
  selectTrack: (
    track: unknown,
    extend?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** What is selected, `[from, to]` in beats: the time selection, else from the first clip selected to the last. */
  span: () => readonly [number, number] | null;
  /** Every stretch selected, by where it starts: the one being made and those kept. */
  stretches: () => readonly Stretch[];
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** Adds a track's whole lane to the tracks selected, or takes it out of them; the last one stays. */
  toggleTrack: (track: unknown, origin?: ChangeOrigin) => ModelCallResult;
}

const refuse = (error: string) => ({ error, ok: false as const });

/** Two places closer than this are one, in beats. */
const SAME_PLACE = 1e-6;

/**
 * What is selected in an arrangement, with no framework and no DOM: the
 * insert marker, a stretch of time through the tracks, or clips, which are the
 * sequence's own. One takes the place of the other, whoever selects: a person
 * on the lanes or an agent. The insert marker is the transport's start marker:
 * stopped, the transport waits there.
 * The marker and a stretch of time are on the tracks, or on the automation
 * lanes shown, never on both: what is drawn on a lane is that lane's.
 */
export function createSelection(options: {
  /** Makes the commits of several models one step: a history's `batch`, for a command run over several stretches. */
  batch?: <T>(run: () => T) => T;
  /** Holds what a command over several stretches copies as one copy, each where it was: the clipboard's `gather`. */
  clipboard?: Pick<Clipboard, "gather">;
  id?: string;
  label?: string;
  places: Places;
  /** The automation's points: their lanes shown are rows the selection can be on. */
  points?: Sequence;
  /** The clips, and their tracks. */
  sequence: Sequence;
  transport?: Pick<Transport, "seek" | "state"> &
    Partial<Pick<Transport, "mark">>;
}): Selection {
  const { places, points, sequence, transport } = options;
  const { nameOf, parse } = places;
  const { length } = sequence;
  /** The tracks now: a model of tracks adds, moves and takes them away. */
  const lanes = () => sequence.lanes();
  /** The automation lanes shown now. */
  const automation = () => points?.lanes() ?? [];
  /** The rows a lane is among, in their order: the automation lanes, or the tracks. */
  const rowsWith = (id: string) => {
    const shown = automation().map((lane) => lane.id);
    return shown.includes(id) ? shown : lanes().map((lane) => lane.id);
  };
  const listeners = new Set<(change: ModelChange) => void>();

  const first: Place = { at: 0, track: lanes()[0]?.id ?? "" };
  let value: Selected = {
    anchor: first,
    head: first,
    marker: 0,
    range: null,
    tracks: [first.track],
  };
  let gesture:
    | {
        clips: readonly string[];
        /** The stretches kept beside the one it makes, Alt with a drag: carried into each change. */
        keeping?: readonly Stretch[];
        origin: { reason: string; source: Source };
        start: Selected;
      }
    | undefined;
  /** The clips selected when last heard, to hear them change. */
  let clips = sequence.selection().join("|");

  const labelOf = (track: string) =>
    [...lanes(), ...automation()].find((lane) => lane.id === track)?.label ??
    track;
  const trackOf = (asked: unknown) =>
    [...lanes(), ...automation()].find(
      (lane) =>
        lane.id === asked ||
        lane.label.toLowerCase() === String(asked).trim().toLowerCase()
    )?.id;
  const noTrack = (asked: unknown) =>
    refuse(
      `No track is ${JSON.stringify(asked)}. There are ${lanes()
        .map((lane) => lane.label)
        .join(", ")}.`
    );

  const beatOf = (asked: unknown) => {
    const at = parse(asked);
    return at !== undefined && at >= 0 && at <= length() ? at : undefined;
  };
  const noPlace = (asked: unknown) =>
    refuse(
      `${POSITION_TAKES} ${JSON.stringify(asked)} is not one from ${nameOf(0)} to ${nameOf(length())}.`
    );

  const between = (from: string, to: string) => {
    const ids = rowsWith(from);
    if (!ids.includes(to)) {
      return [from];
    }
    const [a, b] = [ids.indexOf(from), ids.indexOf(to)];
    return ids.slice(Math.min(a, b), Math.max(a, b) + 1);
  };

  const toldAs = (origin: ChangeOrigin, reason: string) => ({
    reason: origin.reason ?? reason,
    source: origin.source ?? ("programmatic" as Source),
  });

  /** The transport's start marker is the insert marker: stopped, it waits there; playing, it plays on, and starts there next. */
  const bringTransport = (origin: ChangeOrigin) => {
    const told = { reason: "marker", source: origin.source };
    if (transport?.mark) {
      transport.mark(value.marker, told);
    } else if (transport && !transport.state().playing) {
      transport.seek(value.marker, told);
    }
  };

  const describe = () => ({
    marker: nameOf(value.marker),
    selection: {
      range: value.range
        ? `${nameOf(value.range[0])} to ${nameOf(value.range[1])}`
        : null,
      tracks: value.tracks.map(labelOf),
      ...(value.others?.length
        ? {
            also: value.others.map(
              (each) =>
                `${nameOf(each.range[0])} to ${nameOf(each.range[1])}, ${each.tracks.map(labelOf).join(", ")}`
            ),
          }
        : {}),
    },
  });

  const stretches = (): readonly Stretch[] =>
    [
      ...(value.others ?? []),
      ...(value.range ? [{ range: value.range, tracks: value.tracks }] : []),
    ].toSorted((a, b) => a.range[0] - b.range[0]);

  /** Holds `next`, told to the listeners: committed, outside a gesture, unless `commit` is false. */
  const put = (
    next: Selected,
    origin: ChangeOrigin,
    reason: string,
    commit = true
  ) => {
    const previous = value;
    value = gesture?.keeping ? { ...next, others: gesture.keeping } : next;
    const commits = commit && !gesture;
    const change = { ...toldAs(origin, reason), previous, value };
    for (const listener of listeners) {
      listener({ ...change, gesture: gesture !== undefined, type: "change" });
      if (commits) {
        listener({ ...change, type: "commit" });
      }
    }
    if (commits) {
      bringTransport(origin);
    }
    return { ok: true as const, ...describe() };
  };

  /** Selects from one place to another, which puts the clips down, and the stretches kept beside it with `others`. */
  const stretch = (
    anchor: Place,
    head: Place,
    origin: ChangeOrigin,
    reason: string,
    tracks: readonly string[] = between(anchor.track, head.track),
    others?: readonly Stretch[]
  ) => {
    if (sequence.selection().length > 0) {
      clips = "";
      sequence.select([], toldAs(origin, reason));
    }
    const from = Math.min(anchor.at, head.at);
    const to = Math.max(anchor.at, head.at);
    return put(
      {
        anchor,
        // On the rows it began on: a track's or an automation lane's.
        head: tracks.includes(head.track)
          ? head
          : { ...head, track: tracks.at(-1) ?? anchor.track },
        marker: from,
        ...(others ? { others } : {}),
        range: to - from > SAME_PLACE ? [from, to] : null,
        tracks,
      },
      origin,
      reason
    );
  };

  const resolve = (
    at: unknown,
    track: unknown
  ): Place | ReturnType<typeof refuse> => {
    const beat = beatOf(at);
    if (beat === undefined) {
      return noPlace(at);
    }
    const on = track === undefined ? value.head.track : trackOf(track);
    return on === undefined ? noTrack(track) : { at: beat, track: on };
  };

  const place: Selection["place"] = (at, track, origin = {}) => {
    const to = resolve(at, track);
    return "error" in to ? to : stretch(to, to, origin, "place");
  };
  const extendTo: Selection["extendTo"] = (at, track, origin = {}) => {
    const to = resolve(at, track);
    return "error" in to ? to : stretch(value.anchor, to, origin, "extendTo");
  };

  /** The tracks asked for, or the automation lanes, in their order, or why not. */
  const tracksOf = (asked: unknown) => {
    const wanted = new Set<string>();
    for (const each of asked === undefined ? value.tracks : [asked].flat()) {
      const track = trackOf(each);
      if (track === undefined) {
        return noTrack(each);
      }
      wanted.add(track);
    }
    const rows = rowsWith([...wanted][0] ?? "");
    return [...wanted].every((track) => rows.includes(track))
      ? rows.filter((track) => wanted.has(track))
      : refuse("A selection is on tracks or on automation lanes, not on both.");
  };

  /** Selects `[from, to]` through the tracks asked, the stretches `others` kept beside it. */
  const selectWith = (
    from: unknown,
    to: unknown,
    asked: unknown,
    origin: ChangeOrigin,
    others?: readonly Stretch[]
  ) => {
    const start = beatOf(from);
    const end = beatOf(to);
    if (start === undefined || end === undefined) {
      return noPlace(start === undefined ? from : to);
    }
    if (end <= start) {
      return refuse(
        `The end, ${nameOf(end)}, must come after the start, ${nameOf(start)}.`
      );
    }
    const tracks = tracksOf(asked);
    if (!Array.isArray(tracks)) {
      return tracks;
    }
    const [top] = tracks;
    const bottom = tracks.at(-1);
    if (top === undefined || bottom === undefined) {
      return refuse("select takes at least one track.");
    }
    return stretch(
      { at: start, track: top },
      { at: end, track: bottom },
      origin,
      "select",
      tracks,
      others
    );
  };
  const select: Selection["select"] = (from, to, asked, origin = {}) =>
    selectWith(from, to, asked, origin);

  const selectTrack: Selection["selectTrack"] = (
    asked,
    extend = false,
    origin = {}
  ) => {
    const track = trackOf(asked);
    return track === undefined
      ? noTrack(asked)
      : stretch(
          { at: 0, track: extend ? value.anchor.track : track },
          { at: length(), track },
          origin,
          "selectTrack"
        );
  };

  const toggleTrack: Selection["toggleTrack"] = (asked, origin = {}) => {
    const track = trackOf(asked);
    if (track === undefined) {
      return noTrack(asked);
    }
    const rows = rowsWith(track);
    const others = value.tracks.filter(
      (each) => each !== track && rows.includes(each)
    );
    const out = others.length > 0 && others.length < value.tracks.length;
    const wanted = out ? others : [...others, track];
    const tracks = rows.filter((each) => wanted.includes(each));
    const on = (out ? tracks.at(-1) : track) as string;
    return stretch(
      { at: 0, track: on },
      { at: length(), track: on },
      origin,
      "toggleTrack",
      tracks
    );
  };

  const selectClips: Selection["selectClips"] = (asked, origin = {}) => {
    const items = sequence.get();
    const ids: string[] = [];
    for (const each of [asked].flat()) {
      const clip =
        items.find((item) => item.id === each) ??
        items.find((item) => item.name === each);
      if (!clip) {
        return refuse(`No clip is ${JSON.stringify(each)}.`);
      }
      ids.push(clip.id);
    }
    return ids.length > 0
      ? sequence.select(ids, toldAs(origin, "selectClips"))
      : refuse("selectClips takes at least one clip.");
  };

  const selectAll: Selection["selectAll"] = (origin = {}) => {
    // The clips shown: a hidden take lane's stay as they are.
    const shown = new Set(lanes().map((lane) => lane.id));
    return selectClips(
      sequence
        .get()
        .filter(
          (item) => sequence.spec.kind !== "clips" || shown.has(item.lane)
        )
        .map((item) => item.id),
      toldAs(origin, "selectAll")
    );
  };

  const clear: Selection["clear"] = (origin = {}) => {
    if (!value.range && sequence.selection().length === 0) {
      return refuse("Nothing is selected.");
    }
    const at = {
      at: value.marker,
      track: value.tracks[0] ?? lanes()[0]?.id ?? first.track,
    };
    return stretch(at, at, origin, "clear");
  };

  const moveToEdge: Selection["moveToEdge"] = (
    direction,
    extend = false,
    origin = {}
  ) => {
    const { at } = value.head;
    // The clips' edges on the tracks, the points on the automation lanes.
    const edges = [...sequence.get(), ...(points?.get() ?? [])]
      .filter((item) => value.tracks.includes(item.lane))
      .flatMap((item) => [item.start, item.start + item.length])
      .filter((edge) => (edge - at) * direction > SAME_PLACE)
      .sort((a, b) => (a - b) * direction);
    const to = edges[0] ?? (direction > 0 ? length() : 0);
    return extend
      ? extendTo(to, undefined, origin)
      : place(to, undefined, origin);
  };

  /** Automation lanes hidden or taken away: the selection keeps the ones still shown, else goes to the track the first was under. */
  const keepLanes = (change: ModelChange, owner: string | undefined) => {
    const ids = automation().map((lane) => lane.id);
    const kept = ids.filter((lane) => value.tracks.includes(lane));
    if (kept.join("|") === value.tracks.join("|")) {
      return;
    }
    const tracks =
      kept.length > 0 ? kept : [owner ?? lanes()[0]?.id ?? first.track];
    const onto = (end: Place, at: string | undefined): Place =>
      tracks.includes(end.track) ? end : { ...end, track: at ?? "" };
    put(
      {
        ...value,
        anchor: onto(value.anchor, tracks[0]),
        head: onto(value.head, tracks.at(-1)),
        tracks,
      },
      change,
      "tracks"
    );
  };

  /** The tracks when last heard, to find where one taken away was. */
  let known = lanes().map((lane) => lane.id);
  /** Tracks taken away or moved: the selection keeps the ones still there, in their new order, else goes to the one in the place of the first. */
  const keepTracks = (change: ModelChange) => {
    const automated = points
      ?.lanes({ hidden: true })
      .find((each) => each.id === value.tracks[0]);
    if (automated) {
      keepLanes(change, automated.of);
      return;
    }
    const ids = lanes().map((lane) => lane.id);
    const before = known;
    known = ids;
    const kept = ids.filter((track) => value.tracks.includes(track));
    if (kept.join("|") === value.tracks.join("|")) {
      return;
    }
    const was = before.indexOf(value.tracks[0] ?? "");
    const near = ids[Math.min(Math.max(was, 0), ids.length - 1)] ?? "";
    const tracks = kept.length > 0 ? kept : [near];
    const onto = (end: Place, at: string | undefined): Place =>
      ids.includes(end.track) ? end : { ...end, track: at ?? "" };
    put(
      {
        ...value,
        anchor: onto(value.anchor, tracks[0]),
        head: onto(value.head, tracks.at(-1)),
        tracks,
      },
      change,
      "tracks"
    );
  };

  // An automation lane shown or hidden.
  points?.subscribe(keepTracks);
  // Clips selected, by whoever: the time selection goes, and the marker to the first of them.
  sequence.subscribe((change) => {
    keepTracks(change);
    const now = sequence.selection();
    if (now.join("|") === clips) {
      return;
    }
    clips = now.join("|");
    const [earliest] = sequence
      .get()
      .filter((item) => now.includes(item.id))
      .sort((a, b) => a.start - b.start);
    if (earliest) {
      const at = { at: earliest.start, track: earliest.lane };
      put(
        {
          anchor: at,
          head: at,
          marker: at.at,
          range: null,
          tracks: [at.track],
        },
        change,
        "selectClips"
      );
    }
  });

  return {
    agent: {
      actions: [
        "place",
        "extendTo",
        "select",
        "selectClips",
        "selectTrack",
        "selectAll",
        "clear",
        "next",
        "previous",
      ],
      call: (action, args, origin) => {
        switch (action) {
          case "place":
            return place(args[0], args[1], origin);
          case "extendTo":
            return extendTo(args[0], args[1], origin);
          case "select":
            // A fourth "add" keeps the stretch selected beside the new one.
            return selectWith(
              args[0],
              args[1],
              args[2],
              origin,
              args[3] === "add" && value.range
                ? [
                    ...(value.others ?? []),
                    { range: value.range, tracks: value.tracks },
                  ]
                : undefined
            );
          case "selectClips":
            return selectClips(args.flat(), origin);
          case "selectTrack":
            return selectTrack(args[0], false, origin);
          case "selectAll":
            return selectAll(origin);
          case "clear":
            return clear(origin);
          default:
            return moveToEdge(action === "next" ? 1 : -1, false, origin);
        }
      },
      component: "selection",
      read: () => ({
        ...describe(),
        clips: sequence
          .get()
          .filter((item) => sequence.selection().includes(item.id))
          .map((item) => item.name ?? item.id),
      }),
    },
    begin: (origin = {}) => {
      if (gesture) {
        return false;
      }
      gesture = {
        clips: sequence.selection(),
        origin: toldAs(origin, "select"),
        start: value,
      };
      return true;
    },
    cancel: () => {
      if (!gesture) {
        return;
      }
      const { clips: held, origin, start } = gesture;
      gesture = undefined;
      const told = { reason: "cancel", source: origin.source };
      // The clips it put down, selected again.
      if (held.length > 0 && held.join("|") !== clips) {
        clips = held.join("|");
        sequence.select(held, told);
      }
      if (value !== start) {
        put(start, told, "cancel", false);
      }
    },
    clear,
    end: () => {
      if (!gesture) {
        return;
      }
      const { origin, start } = gesture;
      gesture = undefined;
      for (const listener of listeners) {
        listener({ ...origin, previous: start, type: "commit", value });
      }
      bringTransport(origin);
    },
    extendTo,
    acrossStretches: (run) => {
      const all = stretches();
      if (all.length < 2) {
        return [run()];
      }
      const kept = value;
      const batch = options.batch ?? (<T>(each: () => T) => each());
      const gather =
        options.clipboard?.gather ??
        (<T>(each: () => T, _startOf: () => number) => each());
      const done = batch(() =>
        gather(
          () =>
            // The last first: what one does to the time leaves those before it where they are.
            all.toReversed().map((each) => {
              value = {
                ...kept,
                marker: each.range[0],
                others: [],
                range: each.range,
                tracks: each.tracks,
              };
              return run();
            }),
          () => value.range?.[0] ?? 0
        )
      );
      value = kept;
      put(kept, { source: "programmatic" }, "stretches");
      return done.toReversed();
    },
    keep: () => {
      if (gesture && value.range) {
        gesture.keeping = [
          ...(value.others ?? []),
          { range: value.range, tracks: value.tracks },
        ];
      }
    },
    stretches,
    get: () => value,
    id: options.id ?? "selection",
    label: options.label ?? "Selection",
    moveToEdge,
    place,
    select,
    selectAll,
    selectClips,
    selectTrack,
    span: () => value.range ?? selectionOf(sequence),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    toggleTrack,
  };
}
