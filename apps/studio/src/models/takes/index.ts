import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";
import type { Selection } from "@/models/selection";
import type { Edit, Sequence } from "@/models/sequence";
import { type Places, POSITION_TAKES } from "@/models/time";
import {
  heightOf,
  laneIdsOf,
  type Take,
  TRACK_HEIGHT,
  type Track,
  type Tracks,
  takeLabel,
} from "@/models/tracks";

import {
  type CompEdge,
  compEdges,
  compEdits,
  edgeEdits,
  playedFrom,
  type Stretch,
  stretchesOn,
} from "./comp";

export type { CompEdge } from "./comp";

/** A take lane, with the track it is of. */
interface Owned {
  take: Take;
  track: Track;
}

/** A take lane named: by its id, by its name in the arrangement (`"Keys, Take 2"`), by its own when no other track has a take of that name, or as `{ track, take }`. */
type Which = unknown;

/** What a swap goes over on a track: a stretch of time, and the take lane the selection is on there, if it is on one. */
interface Over {
  range: readonly [number, number];
  take?: string;
  track: Track;
}

export interface Takes {
  readonly agent: AgentFace;
  /**
   * Plays the take lane named, or the one selected, in place of its track's
   * lane: that take heard alone, one a track, the track's lane silent; `on` not
   * said, stops when each of them is heard so already. A track's lane plays
   * again once its take is not auditioned or is deleted.
   */
  audition: (
    take?: Which,
    on?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /**
   * Copies what is selected on take lanes, clips or a time selection, or the
   * stretch of a take lane named, into its track's lane: clips of their own,
   * over what is there, a lower take lane's over a higher one's.
   */
  comp: (
    take?: Which,
    from?: unknown,
    to?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  readonly confirm?: string;
  /** Puts a copy of each take lane, with copies of its clips, under it, and selects the first copy. */
  duplicate: (which?: Which, origin?: ChangeOrigin) => ModelCallResult;
  /** Where the pieces of a track's comp meet, each played from a clip of another take, and how far each edge goes. */
  edges: (track: string) => readonly CompEdge[];
  readonly id: string;
  /** Puts a new take lane under the take lanes of each track named or selected, shows them, and selects the first one made, unless `select` is false. Says the ids made, in `ids`. */
  insert: (
    tracks?: unknown,
    origin?: ChangeOrigin,
    select?: boolean
  ) => ModelCallResult;
  readonly label: string;
  /** Moves take lanes among their track's: `"up"` and `"down"` by one, or to a place from 1. */
  move: (which: Which, to: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /**
   * Moves the edge between two pieces of a track's comp, the one at `at`, to
   * `to`: the piece before it ends there and the one after starts there, their
   * sound where it was in time, as far as each take holds, one step. Says
   * where it went, in `edge`.
   */
  moveEdge: (
    track: unknown,
    at: unknown,
    to: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** What a track's lane plays from each of its take lanes, by take: stretches in beats. */
  played: (
    track: string
  ) => ReadonlyMap<string, readonly (readonly [number, number])[]>;
  /** Deletes take lanes and their clips, in one step. */
  remove: (which?: Which, origin?: ChangeOrigin) => ModelCallResult;
  /** Deletes every take lane of the tracks named or selected, or with `unused` the ones their track plays nothing from. */
  removeAll: (
    tracks?: unknown,
    unused?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  rename: (
    take: Which,
    name: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Gives the take lanes named or selected a height in px, held to `TRACK_HEIGHT`, or `"auto"`: as tall as the shortest track. */
  resize: (
    which: Which,
    height: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Shows or hides the take lanes of the tracks named or selected; `shown` not said, hides them when every one is shown. A track whose take lanes are shown is unfolded. */
  show: (
    tracks?: unknown,
    shown?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /**
   * Puts the take lane before (`-1`) or after (`1`) into its track's lane over
   * what is selected, one with nothing there passed over: before or after the
   * take lane the selection is on, else the one the track plays most of there.
   * A time selection on a take lane goes to the one put in.
   */
  swap: (direction: -1 | 1, origin?: ChangeOrigin) => ModelCallResult;
}

const refuse = (error: string) => ({ error, ok: false as const });

/** Two places closer than this are one, in beats. */
const NEAR = 1e-6;

/** The list with each of `ids` moved by one, up or down: none goes past another of them. */
function byOne<T extends { id: string }>(
  list: readonly T[],
  ids: ReadonlySet<string>,
  by: -1 | 1
) {
  const next = [...list];
  const places = next.flatMap((each, place) =>
    ids.has(each.id) ? [place] : []
  );
  // The one in front first, so the next takes the place it leaves.
  for (const place of by < 0 ? places : places.reverse()) {
    const beside = next[place + by];
    if (!beside) {
      return list;
    }
    next[place + by] = next[place] as T;
    next[place] = beside;
  }
  return next;
}

/**
 * The take lanes of an arrangement's tracks, with no framework and no DOM:
 * shown and hidden, inserted, duplicated with their clips, renamed, moved and
 * deleted with them, and a comp, what is selected on them copied into their
 * track's lane, or the take before or after put in its place. The take lanes
 * are the tracks' own (`Track.takes`), lanes of the sequence under each
 * track's; every change is one step of undo through the tracks and the
 * clips. A person's keys and an agent ask the same.
 */
export function createTakes(options: {
  confirm?: string;
  id?: string;
  label?: string;
  /** What names a place in bars: a meter's, through its changes. */
  places: Places;
  selection: Selection;
  sequence: Sequence;
  tracks: Tracks;
}): Takes {
  const { places, selection, sequence, tracks } = options;
  const { nameOf, parse } = places;
  let made = 0;

  const toldAs = (origin: ChangeOrigin, reason: string) => ({
    reason: origin.reason ?? reason,
    source: origin.source ?? ("programmatic" as Source),
  });

  /** Every take lane, with its track, in their order. */
  const every = (): Owned[] =>
    tracks
      .get()
      .flatMap((track) => (track.takes ?? []).map((take) => ({ take, track })));
  const labelOf = ({ take, track }: Owned) => takeLabel(track, take);

  const takeOf = (asked: Which): Owned | undefined => {
    const list = every();
    if (asked && typeof asked === "object") {
      const { take, track } = asked as { take?: unknown; track?: unknown };
      const owner = tracks.trackOf(track);
      const wanted = String(take).trim().toLowerCase();
      return list.find(
        (each) =>
          each.track.id === owner?.id &&
          (each.take.id === take || each.take.name.toLowerCase() === wanted)
      );
    }
    if (typeof asked !== "string") {
      return;
    }
    const wanted = asked.trim().toLowerCase();
    const byName = list.filter(
      (each) => each.take.name.toLowerCase() === wanted
    );
    return (
      list.find((each) => each.take.id === asked) ??
      list.find((each) => labelOf(each).toLowerCase() === wanted) ??
      (byName.length === 1 ? byName[0] : undefined)
    );
  };
  const noTake = (asked: Which) => {
    const list = every();
    return refuse(
      list.length > 0
        ? `No take lane is ${JSON.stringify(asked)}. There are ${list.map(labelOf).join("; ")}.`
        : "No track has take lanes: insert one."
    );
  };

  /** The take lanes selected: those of the clips selected, else the ones the time selection runs through. */
  const selectedTakes = (): Owned[] => {
    const chosen = new Set(sequence.selection());
    const lanes = new Set(
      chosen.size > 0
        ? sequence
            .get()
            .filter((item) => chosen.has(item.id))
            .map((item) => item.lane)
        : selection.get().tracks
    );
    return every().filter((each) => lanes.has(each.take.id));
  };

  /** The take lanes asked for, or the ones selected when none is. */
  const whichTakes = (asked: Which): { error: string } | { found: Owned[] } => {
    if (asked === undefined || asked === null) {
      const found = selectedTakes();
      return found.length > 0
        ? { found }
        : { error: 'No take lane is selected: name one, as "Keys, Take 1".' };
    }
    const found: Owned[] = [];
    for (const each of Array.isArray(asked) ? asked : [asked]) {
      const owned = takeOf(each);
      if (!owned) {
        return noTake(each);
      }
      found.push(owned);
    }
    return { found };
  };

  /** The tracks asked for, or the ones selected when none is. */
  const whichTracks = (
    asked: unknown
  ): { error: string } | { found: Track[] } => {
    if (asked === undefined || asked === null) {
      const ids = tracks.selected();
      return { found: tracks.get().filter((track) => ids.includes(track.id)) };
    }
    const found: Track[] = [];
    for (const each of Array.isArray(asked) ? asked : [asked]) {
      const track = tracks.trackOf(each);
      if (!track) {
        return refuse(
          `No track is ${JSON.stringify(each)}. There are ${tracks
            .get()
            .map((one) => one.name)
            .join(", ")}.`
        );
      }
      found.push(track);
    }
    return { found };
  };

  /** A lane id no track and no take lane has. */
  const freeId = () => {
    const used = laneIdsOf(tracks.get());
    let id: string;
    do {
      made += 1;
      id = `take-${made}`;
    } while (used.has(id));
    return id;
  };
  /** The first `Take N`, from as many as there are and one, that no take lane of the track has. */
  const freeName = (takes: readonly Take[]) => {
    let n = takes.length + 1;
    while (takes.some((take) => take.name.toLowerCase() === `take ${n}`)) {
      n += 1;
    }
    return `Take ${n}`;
  };

  /** Puts the tracks in place when one of them changed: a change of nothing is no step. */
  const put = (
    next: readonly Track[],
    told: { reason: string; source: Source }
  ) => {
    const now = tracks.get();
    if (
      next.length !== now.length ||
      next.some((track, index) => track !== now[index])
    ) {
      tracks.set(next, told);
    }
  };
  const withTakes = (
    list: readonly Track[],
    id: string,
    takes: readonly Take[]
  ) => list.map((track) => (track.id === id ? { ...track, takes } : track));

  const playedOf = (track: Track) =>
    playedFrom(
      sequence.get(),
      track.id,
      (track.takes ?? []).map((take) => take.id)
    );

  const show: Takes["show"] = (asked, shown, origin = {}) => {
    const found = whichTracks(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const own = found.found.filter((track) => (track.takes?.length ?? 0) > 0);
    if (own.length === 0) {
      return refuse(
        `${found.found.map((track) => track.name).join(", ") || "No track"} has no take lanes: insert one.`
      );
    }
    const now =
      shown ?? !own.every((track) => track.takesShown && !track.folded);
    const ids = new Set(own.map((track) => track.id));
    put(
      tracks.get().map((track) => {
        const asIs = track.takesShown === now && !(now && track.folded);
        if (!ids.has(track.id) || asIs) {
          return track;
        }
        return { ...track, takesShown: now, ...(now ? { folded: false } : {}) };
      }),
      toldAs(origin, now ? "showTakes" : "hideTakes")
    );
    return { ok: true, shown: now, tracks: own.map((track) => track.name) };
  };

  const audition: Takes["audition"] = (asked, on, origin = {}) => {
    const found = whichTakes(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    // One take a track: the first named of each.
    const chosen = new Map<string, Owned>();
    for (const each of found.found) {
      if (!chosen.has(each.track.id)) {
        chosen.set(each.track.id, each);
      }
    }
    const now =
      on ??
      ![...chosen.values()].every(
        ({ take, track }) => track.audition === take.id
      );
    put(
      tracks.get().map((track) => {
        const take = chosen.get(track.id)?.take.id;
        if (take === undefined || (track.audition === take) === now) {
          return track;
        }
        const { audition: _, ...rest } = track;
        return now ? { ...rest, audition: take } : rest;
      }),
      toldAs(origin, now ? "audition" : "stopAudition")
    );
    return {
      auditioned: now,
      ok: true,
      takes: [...chosen.values()].map(labelOf),
    };
  };

  const insert: Takes["insert"] = (asked, origin = {}, select = true) => {
    const found = whichTracks(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    if (found.found.length === 0) {
      return refuse("No track is selected: name one.");
    }
    const told = toldAs(origin, "insertTake");
    const ids = new Set(found.found.map((track) => track.id));
    const added: Owned[] = [];
    tracks.set(
      tracks.get().map((track) => {
        if (!ids.has(track.id)) {
          return track;
        }
        const takes = track.takes ?? [];
        const take = { id: freeId(), name: freeName(takes) };
        const owner: Track = {
          ...track,
          folded: false,
          takes: [...takes, take],
          takesShown: true,
        };
        added.push({ take, track: owner });
        return owner;
      }),
      told
    );
    const [first] = added;
    if (first && select) {
      selection.place(selection.get().marker, first.take.id, told);
    }
    return {
      ids: added.map(({ take }) => take.id),
      ok: true,
      takes: added.map(labelOf),
    };
  };

  const duplicate: Takes["duplicate"] = (asked, origin = {}) => {
    const found = whichTakes(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const told = toldAs(origin, "duplicateTake");
    const copyOf = new Map<string, Owned>();
    let next = tracks.get();
    for (const { take, track } of found.found) {
      const takes = next.find((each) => each.id === track.id)?.takes ?? [];
      const copy = {
        ...(take.height === undefined ? {} : { height: take.height }),
        id: freeId(),
        name: freeName(takes),
      };
      const place = takes.findIndex((each) => each.id === take.id) + 1;
      next = withTakes(next, track.id, takes.toSpliced(place, 0, copy));
      copyOf.set(take.id, { take: copy, track });
    }
    const edits: Edit[] = sequence.get().flatMap((item) => {
      const copy = copyOf.get(item.lane);
      if (!copy) {
        return [];
      }
      const { id: _, ...rest } = item;
      return [{ item: { ...rest, lane: copy.take.id }, type: "add" as const }];
    });
    // The clips first, on lanes the tracks do not have yet: the clips' guard may refuse them.
    return tracks.batch(() => {
      if (edits.length > 0) {
        const done = sequence.edit(edits, told);
        if (!done.ok) {
          return done;
        }
      }
      tracks.set(next, told);
      // The copy is the take lane selected, as a track's copy is.
      const [first] = copyOf.values();
      if (first) {
        selection.place(selection.get().marker, first.take.id, told);
      }
      return { ok: true, takes: [...copyOf.values()].map(labelOf) };
    });
  };

  /** Deletes take lanes and their clips, in one step: the clips first, which their guard may refuse. */
  const drop = (
    gone: readonly Owned[],
    told: { reason: string; source: Source }
  ): ModelCallResult => {
    const ids = new Set(gone.map((each) => each.take.id));
    const edits: Edit[] = sequence
      .get()
      .filter((item) => ids.has(item.lane))
      .map((item) => ({ id: item.id, type: "remove" as const }));
    return tracks.batch(() => {
      if (edits.length > 0) {
        const done = sequence.edit(edits, told);
        if (!done.ok) {
          return done;
        }
      }
      tracks.set(
        tracks.get().map((track) => {
          if (!track.takes?.some((take) => ids.has(take.id))) {
            return track;
          }
          // A take deleted is heard alone no more.
          const { audition: alone, ...rest } = track;
          return {
            ...(alone === undefined || ids.has(alone) ? rest : track),
            takes: track.takes.filter((take) => !ids.has(take.id)),
          };
        }),
        told
      );
      return { ok: true, removed: gone.map(labelOf) };
    });
  };

  const remove: Takes["remove"] = (asked, origin = {}) => {
    const found = whichTakes(asked);
    return "error" in found
      ? refuse(found.error)
      : drop(found.found, toldAs(origin, "removeTake"));
  };

  const removeAll: Takes["removeAll"] = (
    asked,
    unused = false,
    origin = {}
  ) => {
    const found = whichTracks(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const gone = found.found.flatMap((track) => {
      const played = playedOf(track);
      return (track.takes ?? [])
        .filter((take) => !unused || (played.get(take.id)?.length ?? 0) === 0)
        .map((take) => ({ take, track }));
    });
    if (gone.length === 0) {
      return refuse(
        unused
          ? "The tracks play something from every take lane they have."
          : "No take lane to delete."
      );
    }
    return drop(
      gone,
      toldAs(origin, unused ? "removeUnusedTakes" : "removeTakes")
    );
  };

  const rename: Takes["rename"] = (asked, name, origin = {}) => {
    const owned = takeOf(asked);
    if (!owned) {
      return noTake(asked);
    }
    if (typeof name !== "string" || !name.trim()) {
      return refuse(
        `A take lane's name is text. ${JSON.stringify(name)} is not.`
      );
    }
    const wanted = name.trim();
    const { take, track } = owned;
    const takes = track.takes ?? [];
    if (
      takes.some(
        (each) =>
          each.id !== take.id &&
          each.name.toLowerCase() === wanted.toLowerCase()
      )
    ) {
      return refuse(
        `${track.name} has a take lane named ${wanted}: a name is a take lane's own.`
      );
    }
    put(
      withTakes(
        tracks.get(),
        track.id,
        takes.map((each) =>
          each.id === take.id && each.name !== wanted
            ? { ...each, name: wanted }
            : each
        )
      ),
      toldAs(origin, "renameTake")
    );
    return { ok: true, take: takeLabel(track, { name: wanted }) };
  };

  const resize: Takes["resize"] = (asked, height, origin = {}) => {
    const auto = height === "auto";
    if (!(auto || (typeof height === "number" && Number.isFinite(height)))) {
      return refuse(
        `A height is a number of px from ${TRACK_HEIGHT.min} to ${TRACK_HEIGHT.max}, or "auto", not ${JSON.stringify(height)}.`
      );
    }
    const found = whichTakes(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const wanted = auto ? undefined : heightOf(height as number);
    const ids = new Set(found.found.map((each) => each.take.id));
    put(
      tracks.get().map((track) => {
        const takes = track.takes ?? [];
        if (!takes.some((take) => ids.has(take.id) && take.height !== wanted)) {
          return track;
        }
        return {
          ...track,
          takes: takes.map((take) => {
            if (!ids.has(take.id) || take.height === wanted) {
              return take;
            }
            const { height: _, ...rest } = take;
            return wanted === undefined ? rest : { ...rest, height: wanted };
          }),
        };
      }),
      toldAs(origin, "resize")
    );
    return {
      height: wanted ?? "auto",
      ok: true,
      takes: found.found.map(labelOf),
    };
  };

  /** The take lanes with `ids` together at a place from 1, or none when there is no such place. */
  const movedTo = (
    takes: readonly Take[],
    ids: ReadonlySet<string>,
    to: unknown
  ) => {
    if (!(typeof to === "number" && Number.isInteger(to) && to >= 1)) {
      return;
    }
    const moving = takes.filter((take) => ids.has(take.id));
    const rest = takes.filter((take) => !ids.has(take.id));
    return rest.toSpliced(Math.min(to - 1, rest.length), 0, ...moving);
  };

  const move: Takes["move"] = (asked, to, origin = {}) => {
    const found = whichTakes(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    let next = tracks.get();
    for (const owner of new Set(found.found.map((each) => each.track.id))) {
      const takes = next.find((track) => track.id === owner)?.takes ?? [];
      const ids = new Set(
        found.found
          .filter((each) => each.track.id === owner)
          .map((each) => each.take.id)
      );
      const moved =
        to === "up" || to === "down"
          ? byOne(takes, ids, to === "up" ? -1 : 1)
          : movedTo(takes, ids, to);
      if (!moved) {
        return refuse(
          `A take lane goes to a place from 1 to ${takes.length}, "up" or "down", not ${JSON.stringify(to)}.`
        );
      }
      next = moved === takes ? next : withTakes(next, owner, moved);
    }
    put(next, toldAs(origin, "moveTake"));
    return {
      ok: true,
      order: found.found.map(
        ({ track }) =>
          next
            .find((each) => each.id === track.id)
            ?.takes?.map((take) => take.name) ?? []
      )[0],
    };
  };

  /** The track a take lane is of, by its id: what a comp copies into. */
  const ownerOfTake = (lane: string) => {
    const owned = tracks.laneOf(lane);
    return owned?.take ? owned.track.id : undefined;
  };

  /** Copies stretches of take lanes into their tracks' lanes, one step: a lower take lane's first, which is over a higher one's where they meet. */
  const copyIn = (
    stretches: readonly Stretch[],
    told: { reason: string; source: Source }
  ) => {
    const order = sequence.lanes({ hidden: true }).map((lane) => lane.id);
    const sorted = stretches.toSorted(
      (a, b) =>
        order.indexOf(b.item.lane) - order.indexOf(a.item.lane) ||
        a.from - b.from
    );
    return sequence.edit(compEdits(sorted, ownerOfTake), told);
  };

  /** What is selected on take lanes: the clips selected on them, whole, else what the time selection holds of them. */
  const selectedStretches = (): Stretch[] => {
    const lanes = new Set(every().map((each) => each.take.id));
    const chosen = new Set(sequence.selection());
    if (chosen.size > 0) {
      return sequence
        .get()
        .filter((item) => chosen.has(item.id) && lanes.has(item.lane))
        .map((item) => ({
          from: item.start,
          item,
          to: item.start + item.length,
        }));
    }
    const { range, tracks: through } = selection.get();
    return range
      ? through
          .filter((lane) => lanes.has(lane))
          .flatMap((lane) =>
            stretchesOn(sequence.get(), lane, range[0], range[1])
          )
      : [];
  };

  /** The stretch of a take lane an agent names, from a place to another, its whole by default. */
  const namedStretches = (
    asked: Which,
    from: unknown,
    to: unknown
  ): { error: string } | { found: Stretch[] } => {
    const owned = takeOf(asked);
    if (!owned) {
      return noTake(asked);
    }
    const start = from === undefined ? 0 : parse(from);
    const end = to === undefined ? sequence.length() : parse(to);
    if (start === undefined || end === undefined) {
      return refuse(
        `${POSITION_TAKES} ${JSON.stringify(start === undefined ? from : to)} is not.`
      );
    }
    return end - start > NEAR
      ? { found: stretchesOn(sequence.get(), owned.take.id, start, end) }
      : refuse(
          `The end, ${nameOf(end)}, must come after the start, ${nameOf(start)}.`
        );
  };

  const comp: Takes["comp"] = (asked, from, to, origin = {}) => {
    const found =
      asked === undefined
        ? { found: selectedStretches() }
        : namedStretches(asked, from, to);
    if ("error" in found) {
      return refuse(found.error);
    }
    if (found.found.length === 0) {
      return refuse(
        "Nothing of a take lane is selected: select clips or time on one, or name one."
      );
    }
    const result = copyIn(found.found, toldAs(origin, "comp"));
    return result.ok ? { ...result, copied: found.found.length } : result;
  };

  /** Where a swap goes: each clip selected, or the time selected on each track it runs through, a take lane's before its track's. */
  const overs = (): Over[] => {
    const chosen = new Set(sequence.selection());
    if (chosen.size > 0) {
      return sequence
        .get()
        .filter((item) => chosen.has(item.id))
        .flatMap((item) => {
          const owned = tracks.laneOf(item.lane);
          const range = [item.start, item.start + item.length] as const;
          return owned
            ? [{ range, take: owned.take?.id, track: owned.track }]
            : [];
        });
    }
    const { range, tracks: through } = selection.get();
    const byTrack = new Map<string, Over>();
    for (const lane of range ? through : []) {
      const owned = tracks.laneOf(lane);
      const known = owned && byTrack.get(owned.track.id);
      if (owned && !known?.take) {
        byTrack.set(owned.track.id, {
          range: range as readonly [number, number],
          take: owned.take?.id,
          track: owned.track,
        });
      }
    }
    return [...byTrack.values()];
  };

  /** The take lane a track plays most of between `from` and `to`, if it plays any. */
  const mostPlayed = (track: Track, [from, to]: readonly [number, number]) => {
    let best: string | undefined;
    let most = NEAR;
    for (const [take, stretches] of playedOf(track)) {
      const much = stretches.reduce(
        (sum, [a, b]) => sum + Math.max(0, Math.min(b, to) - Math.max(a, from)),
        0
      );
      if (much > most) {
        most = much;
        best = take;
      }
    }
    return best;
  };

  /** The take lane before or after `current` that has something between `from` and `to`; `current` none, the first or the last. */
  const besideOf = (
    track: Track,
    current: string | undefined,
    direction: -1 | 1,
    [from, to]: readonly [number, number]
  ) => {
    const takes = track.takes ?? [];
    const at = takes.findIndex((take) => take.id === current);
    const after = takes.slice(at + 1);
    const before = (at < 0 ? takes : takes.slice(0, at)).toReversed();
    return (direction > 0 ? after : before).find(
      (take) => stretchesOn(sequence.get(), take.id, from, to).length > 0
    );
  };

  /** What a swap copies over each place it goes to, and where a time selection on a take lane goes. */
  const swapped = (asked: readonly Over[], direction: -1 | 1) => {
    const stretches: Stretch[] = [];
    /** Each take lane the time selection is on, to the one put in. */
    const goes = new Map<string, string>();
    const names: string[] = [];
    for (const { range, take, track } of asked) {
      const current = take ?? mostPlayed(track, range);
      const beside = besideOf(track, current, direction, range);
      if (!beside) {
        continue;
      }
      stretches.push(
        ...stretchesOn(sequence.get(), beside.id, range[0], range[1])
      );
      names.push(takeLabel(track, beside));
      if (take) {
        goes.set(take, beside.id);
      }
    }
    return { goes, names, stretches };
  };

  const swap: Takes["swap"] = (direction, origin = {}) => {
    const asked = overs().filter((each) => (each.track.takes?.length ?? 0) > 0);
    if (asked.length === 0) {
      return refuse("Select time or clips on a track with take lanes.");
    }
    const { goes, names, stretches } = swapped(asked, direction);
    if (stretches.length === 0) {
      return refuse(
        `No take lane ${direction > 0 ? "after" : "before"} it has anything there.`
      );
    }
    const told = toldAs(origin, direction > 0 ? "nextTake" : "previousTake");
    const clips = sequence.selection().length > 0;
    const result = copyIn(stretches, told);
    if (!result.ok) {
      return result;
    }
    // The clips put in are what is selected, or the time selection goes to the take lanes they came from.
    const { range, tracks: through } = selection.get();
    if (clips) {
      selection.selectClips(result.added, told);
    } else if (range && goes.size > 0) {
      selection.select(
        range[0],
        range[1],
        through.map((lane) => goes.get(lane) ?? lane),
        told
      );
    }
    return { ok: true, takes: names };
  };

  const played: Takes["played"] = (id) => {
    const track = tracks.trackOf(id);
    return track ? playedOf(track) : new Map();
  };

  const edgesOf = (track: Track) =>
    compEdges(
      sequence.get(),
      track.id,
      (track.takes ?? []).map((take) => take.id),
      sequence.spec.step
    );
  const edges: Takes["edges"] = (id) => {
    const track = tracks.trackOf(id);
    return track ? edgesOf(track) : [];
  };

  /** The edge of a track's comp at `at`, anywhere two pieces share when they crossfade, or why there is none. */
  const edgeAt = (track: Track, at: number): { error: string } | CompEdge => {
    const list = edgesOf(track);
    const edge = list.find(
      (each) => at > each.at - NEAR && at < each.end + NEAR
    );
    if (edge) {
      return edge;
    }
    return {
      error:
        list.length > 0
          ? `No two pieces of the comp on ${track.name} meet at ${nameOf(at)}. They meet at ${list.map((each) => nameOf(each.at)).join(", ")}.`
          : `No two pieces of the comp on ${track.name}, from two takes, meet.`,
    };
  };

  const moveEdge: Takes["moveEdge"] = (asked, at, to, origin = {}) => {
    const found = whichTracks(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const [track] = found.found;
    if (!track) {
      return refuse("No track is selected: name one.");
    }
    const from = parse(at);
    const wanted = parse(to);
    if (from === undefined || wanted === undefined) {
      return refuse(
        `${POSITION_TAKES} ${JSON.stringify(from === undefined ? at : to)} is not.`
      );
    }
    const edge = edgeAt(track, from);
    if ("error" in edge) {
      return refuse(edge.error);
    }
    const goes = Math.min(edge.latest, Math.max(edge.earliest, wanted));
    if (Math.abs(goes - edge.at) < NEAR) {
      return Math.abs(wanted - edge.at) < NEAR
        ? { edge: nameOf(edge.at), ok: true }
        : refuse(
            `The edge at ${nameOf(edge.at)} goes from ${nameOf(edge.earliest)} to ${nameOf(edge.latest)}: as far as each take holds, each piece a step long at least.`
          );
    }
    const done = sequence.edit(
      edgeEdits(edge, goes),
      toldAs(origin, "moveEdge")
    );
    return done.ok ? { edge: nameOf(goes), ok: true } : done;
  };

  return {
    agent: {
      actions: [
        "show",
        "hide",
        "insert",
        "duplicate",
        "rename",
        "move",
        "remove",
        "removeUnused",
        "removeAll",
        "comp",
        "previous",
        "next",
        "audition",
        "moveEdge",
        "resize",
      ],
      call: (action, args, origin) => {
        switch (action) {
          case "show":
          case "hide":
            return show(args[0], action === "show", origin);
          case "audition":
            return audition(
              args[0],
              typeof args[1] === "boolean" ? args[1] : undefined,
              origin
            );
          case "insert":
            return insert(args[0], origin);
          case "duplicate":
            return duplicate(args[0], origin);
          case "rename":
            return rename(args[0], args[1], origin);
          case "move":
            return move(args[0], args[1], origin);
          case "remove":
            return remove(args[0], origin);
          case "removeUnused":
          case "removeAll":
            return removeAll(args[0], action === "removeUnused", origin);
          case "comp":
            return comp(args[0], args[1], args[2], origin);
          case "moveEdge":
            return moveEdge(args[0], args[1], args[2], origin);
          case "resize":
            return resize(args[0], args[1], origin);
          default:
            return swap(action === "previous" ? -1 : 1, origin);
        }
      },
      component: "takes",
      read: () => ({
        tracks: tracks
          .get()
          .filter((track) => (track.takes?.length ?? 0) > 0)
          .map((track) => {
            const stretches = playedOf(track);
            const alone = track.takes?.find(
              (take) => take.id === track.audition
            );
            const nameOfTake = (id: string) =>
              track.takes?.find((take) => take.id === id)?.name ?? id;
            const met = edgesOf(track).map((edge) => ({
              after: nameOfTake(edge.after),
              at: nameOf(edge.at),
              before: nameOfTake(edge.before),
            }));
            return {
              ...(alone ? { audition: alone.name } : {}),
              ...(met.length > 0 ? { edges: met } : {}),
              shown: track.takesShown === true && !track.folded,
              takes: (track.takes ?? []).map((take) => ({
                ...(take.height === undefined ? {} : { height: take.height }),
                lane: takeLabel(track, take),
                name: take.name,
                played: (stretches.get(take.id) ?? []).map(
                  ([from, to]) => `${nameOf(from)} to ${nameOf(to)}`
                ),
              })),
              track: track.name,
            };
          }),
      }),
    },
    audition,
    comp,
    confirm: options.confirm,
    duplicate,
    edges,
    id: options.id ?? "takes",
    insert,
    label: options.label ?? "Takes",
    move,
    moveEdge,
    played,
    remove,
    removeAll,
    rename,
    resize,
    show,
    // What it reads and changes: the tracks, the clips, the selection.
    subscribe: (listener) => {
      const offs = [tracks, sequence, selection].map((each) =>
        each.subscribe(listener)
      );
      return () => {
        for (const off of offs) {
          off();
        }
      };
    },
    swap,
  };
}
