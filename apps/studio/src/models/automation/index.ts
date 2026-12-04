import type { ParameterDescriptor } from "@/lib/engine/device";
import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import { type ChangeOrigin, takesOf } from "@/models/parameter";
import type { Edit, Item, Sequence } from "@/models/sequence";
import { type Places, POSITION_TAKES } from "@/models/time";
import {
  automationLabel,
  automationLaneId,
  type Track,
  type Tracks,
} from "@/models/tracks";

import {
  heldBetween,
  lineOf,
  numberAt,
  numberOfAsked,
  textOfNumber,
} from "./line";

export {
  curveThrough,
  numberAtPosition,
  positionAt,
  positionOfNumber,
  stepped,
  textOfNumber,
} from "./line";

/** An automation lane: the lane of the points' sequence, the track it is under and the parameter its points are values of. */
export interface AutomationLane {
  id: string;
  parameter: ParameterDescriptor;
  track: Track;
}

/** A lane named: by its id, by its name in the arrangement (`"Keys, Cutoff"`), or as `{ track, parameter }`. */
type Which = unknown;

export interface Automation {
  /** Puts a lane for a parameter under each track named or selected, after its lanes, and shows them: the first parameter no lane of it shows, the automated ones first, when it names none. */
  add: (
    parameter?: unknown,
    tracks?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  readonly agent: AgentFace;
  /** Starts a gesture, a point dragged: its changes until `end` are one step. */
  begin: (origin?: ChangeOrigin) => void;
  /** How the line leaving a point bends, from -1 to 1: 0 is straight. */
  bend: (
    point: unknown,
    curve: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Drops the gesture: the points as they were at `begin`, and no step. */
  cancel: () => void;
  /** Gives a lane another of its track's parameters: it shows that one's points, the others' staying where they are. */
  choose: (
    lane: Which,
    parameter: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Deletes the points of the lanes named, or of the lanes the tracks selected show, in one step. */
  clear: (lanes?: Which, origin?: ChangeOrigin) => ModelCallResult;
  readonly confirm?: string;
  /** Says the lane the keys are on, and which of its points (by id, or by its place on the lane): what an agent reads as `editing`. No step; nothing named, the keys have left the lanes. */
  edit: (
    lane?: Which,
    point?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** The lane the keys are on and their point, by id, or `undefined`. */
  editing: () => { lane: string; point?: string } | undefined;
  /** Ends the gesture, one step when it changed a point. */
  end: () => void;
  /** Takes lanes out of their track's: their points stay, and play. The last one gone, the track shows none. */
  hideLane: (lanes: Which, origin?: ChangeOrigin) => ModelCallResult;
  readonly id: string;
  readonly label: string;
  /** A lane named, or `undefined`. */
  laneOf: (asked: Which) => AutomationLane | undefined;
  /** The lanes a track shows, in their order, whether its lanes are shown now or not. */
  lanes: (track: string) => readonly AutomationLane[];
  /** Beats the arrangement lasts, now: what a lane's line goes across. */
  length: () => number;
  /** Moves a point in time, no further than the points beside it, and to a value: `{ at, value }`, either. */
  move: (point: unknown, to: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** A lane's points, in order of place. */
  points: (lane: string) => readonly Item[];
  /** Puts a point on a lane at a place, the line's value there when it gives none, so nothing changes. */
  put: (
    lane: Which,
    at: unknown,
    value?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Takes points off, one or a list, by id or `{ lane, at }`. */
  remove: (points: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Shows or hides the lanes of the tracks named or selected; `shown` not said, hides them when every one shows its lanes. A track with none gets one, for its first parameter, and unfolds. */
  show: (
    tracks?: unknown,
    shown?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** What a lane's line holds at a place: its value, a switch's 0 or 1, a choice's index; the parameter's default with no points. */
  valueAt: (lane: string, at: number) => number;
}

const refuse = (error: string) => ({ error, ok: false as const });

/** A curve this close to flat is a straight line. */
const FLAT = 0.005;
/** Two places closer than this are one, in beats. */
const NEAR = 1e-6;

const fold = (text: string) => text.trim().toLowerCase();

/**
 * The automation of an arrangement's tracks, with no framework and no DOM: a
 * lane per parameter under its track, shown and hidden, its parameter chosen,
 * and its points put, moved, bent and taken off. The points are a sequence's
 * of kind `points`, a lane of it per parameter of each track, which the
 * tracks make (`Track.automation` lists the parameters their lanes show), so
 * a track deleted or copied takes its points. Each change is one step of undo
 * through the tracks and the points; a person's gestures and an agent ask the
 * same, in bars and in each parameter's unit.
 */
export function createAutomation(options: {
  confirm?: string;
  id?: string;
  label?: string;
  /** What names a place in bars: a meter's, through its changes. */
  places: Places;
  /** Where the transport is, in beats: the value an agent reads there. */
  position?: () => number;
  /** The points: a lane per parameter of each track. */
  sequence: Sequence;
  tracks: Tracks;
}): Automation {
  const { places, sequence, tracks } = options;
  const { nameOf, parse } = places;

  const toldAs = (origin: ChangeOrigin, reason: string) => ({
    reason: origin.reason ?? reason,
    source: origin.source ?? ("programmatic" as Source),
  });

  /** Every lane there can be, a track's parameters each, in their order. */
  const every = (): AutomationLane[] =>
    tracks.get().flatMap((track) =>
      tracks.parameters(track).map((parameter) => ({
        id: automationLaneId(track.id, parameter.id),
        parameter,
        track,
      }))
    );
  const labelOf = (lane: AutomationLane) =>
    automationLabel(lane.track, lane.parameter);
  const points: Automation["points"] = (lane) => lineOf(sequence.get(), lane);

  const parameterOf = (track: Track, asked: unknown) =>
    tracks
      .parameters(track)
      .find(
        (each) =>
          each.id === asked ||
          (typeof asked === "string" && fold(each.label) === fold(asked))
      );
  const noParameter = (track: Track, asked: unknown) =>
    refuse(
      `${track.name} has no parameter ${JSON.stringify(asked)}. It has ${tracks
        .parameters(track)
        .map((each) => each.label)
        .join(", ")}.`
    );

  const laneOf: Automation["laneOf"] = (asked) => {
    const list = every();
    if (asked && typeof asked === "object") {
      const { parameter, track } = asked as {
        parameter?: unknown;
        track?: unknown;
      };
      const owner = tracks.trackOf(track);
      const found = owner ? parameterOf(owner, parameter) : undefined;
      return list.find(
        (each) => each.track.id === owner?.id && each.parameter === found
      );
    }
    if (typeof asked !== "string") {
      return;
    }
    return (
      list.find((each) => each.id === asked) ??
      list.find((each) => fold(labelOf(each)) === fold(asked))
    );
  };
  const noLane = (asked: unknown) =>
    refuse(
      `No automation lane is ${JSON.stringify(asked)}: name one as "Keys, Cutoff", a track's name and one of its parameters.`
    );

  const lanes: Automation["lanes"] = (id) => {
    const track = tracks.trackOf(id);
    if (!track) {
      return [];
    }
    return (track.automation ?? []).flatMap((parameter) => {
      const found = parameterOf(track, parameter);
      return found
        ? [
            {
              id: automationLaneId(track.id, found.id),
              parameter: found,
              track,
            },
          ]
        : [];
    });
  };

  /** The lanes asked for, one or a list. */
  const lanesAsked = (
    asked: Which
  ): { error: string } | { found: AutomationLane[] } => {
    const found: AutomationLane[] = [];
    for (const each of Array.isArray(asked) ? asked : [asked]) {
      const lane = laneOf(each);
      if (!lane) {
        return noLane(each);
      }
      found.push(lane);
    }
    return { found };
  };

  /** The tracks asked for, or the ones selected when none is. */
  const whichTracks = (
    asked: unknown
  ): { error: string } | { found: Track[] } => {
    if (asked === undefined || asked === null) {
      const ids = tracks.selected();
      const found = tracks.get().filter((track) => ids.includes(track.id));
      return found.length > 0
        ? { found }
        : { error: "No track is selected: name one." };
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

  /** The first parameter of a track no lane of it shows: one with points first. */
  const nextParameter = (track: Track) => {
    const listed = new Set(track.automation ?? []);
    const free = tracks
      .parameters(track)
      .filter((each) => !listed.has(each.id));
    return (
      free.find(
        (each) => points(automationLaneId(track.id, each.id)).length > 0
      ) ?? free[0]
    );
  };

  /** Puts the tracks in place when one of them changed: a change of nothing is no step. */
  const put = (
    next: readonly Track[],
    told: { reason: string; source: Source }
  ) => {
    const now = tracks.get();
    if (next.some((track, index) => track !== now[index])) {
      tracks.set(next, told);
    }
  };
  const replaced = (changed: ReadonlyMap<string, Track>) =>
    tracks.get().map((track) => changed.get(track.id) ?? track);

  const shows = (track: Track) =>
    track.automationShown === true &&
    !track.folded &&
    (track.automation?.length ?? 0) > 0;

  /** A track showing its lanes, unfolded, with one for its first parameter when it has none. */
  const shownTrack = (track: Track): Track => {
    const first = nextParameter(track);
    const listed =
      (track.automation?.length ?? 0) > 0 || !first
        ? track.automation
        : [first.id];
    return shows({ ...track, automation: listed })
      ? track
      : { ...track, automation: listed, automationShown: true, folded: false };
  };
  const hiddenTrack = (track: Track): Track =>
    track.automationShown ? { ...track, automationShown: false } : track;

  const show: Automation["show"] = (asked, shown, origin = {}) => {
    const found = whichTracks(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const now = shown ?? !found.found.every(shows);
    const changed = new Map<string, Track>();
    for (const track of found.found) {
      const next = now ? shownTrack(track) : hiddenTrack(track);
      if (next !== track) {
        changed.set(track.id, next);
      }
    }
    put(
      replaced(changed),
      toldAs(origin, now ? "showAutomation" : "hideAutomation")
    );
    return {
      ok: true,
      shown: now,
      tracks: found.found.map((track) => track.name),
    };
  };

  const add: Automation["add"] = (parameter, asked, origin = {}) => {
    const found = whichTracks(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const changed = new Map<string, Track>();
    const made: string[] = [];
    for (const track of found.found) {
      const wanted =
        parameter === undefined
          ? nextParameter(track)
          : parameterOf(track, parameter);
      if (!wanted) {
        return parameter === undefined
          ? refuse(`Every parameter of ${track.name} has a lane.`)
          : noParameter(track, parameter);
      }
      const listed = track.automation ?? [];
      changed.set(track.id, {
        ...track,
        automation: listed.includes(wanted.id)
          ? listed
          : [...listed, wanted.id],
        automationShown: true,
        folded: false,
      });
      made.push(automationLabel(track, wanted));
    }
    put(replaced(changed), toldAs(origin, "addAutomationLane"));
    return { lanes: made, ok: true };
  };

  const choose: Automation["choose"] = (asked, parameter, origin = {}) => {
    const lane = laneOf(asked);
    if (!lane) {
      return noLane(asked);
    }
    const { track } = lane;
    const listed = track.automation ?? [];
    if (!listed.includes(lane.parameter.id)) {
      return refuse(
        `${labelOf(lane)} is not a lane under ${track.name}: add one for it.`
      );
    }
    const wanted = parameterOf(track, parameter);
    if (!wanted) {
      return noParameter(track, parameter);
    }
    // A parameter another lane shows already: the lane chosen takes it, the other goes.
    const next = listed
      .map((id) => (id === lane.parameter.id ? wanted.id : id))
      .filter((id, index, all) => all.indexOf(id) === index);
    put(
      replaced(new Map([[track.id, { ...track, automation: next }]])),
      toldAs(origin, "chooseParameter")
    );
    return { lane: automationLabel(track, wanted), ok: true };
  };

  const hideLane: Automation["hideLane"] = (asked, origin = {}) => {
    const found = lanesAsked(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const changed = new Map<string, Track>();
    for (const lane of found.found) {
      const track = changed.get(lane.track.id) ?? lane.track;
      const next = (track.automation ?? []).filter(
        (id) => id !== lane.parameter.id
      );
      changed.set(track.id, {
        ...track,
        automation: next,
        ...(next.length === 0 ? { automationShown: false } : {}),
      });
    }
    put(replaced(changed), toldAs(origin, "hideAutomationLane"));
    return { hidden: found.found.map(labelOf), ok: true };
  };

  const clear: Automation["clear"] = (asked, origin = {}) => {
    let found: AutomationLane[];
    if (asked === undefined || asked === null) {
      const picked = whichTracks(undefined);
      if ("error" in picked) {
        return refuse(picked.error);
      }
      found = picked.found.flatMap((track) => lanes(track.id));
    } else {
      const named = lanesAsked(asked);
      if ("error" in named) {
        return refuse(named.error);
      }
      ({ found } = named);
    }
    const ids = new Set(found.map((lane) => lane.id));
    const edits: Edit[] = sequence
      .get()
      .filter((item) => ids.has(item.lane))
      .map((item) => ({ id: item.id, type: "remove" as const }));
    if (edits.length === 0) {
      return refuse(
        `${found.map(labelOf).join(", ") || "No lane"} has no points to clear.`
      );
    }
    const done = sequence.edit(edits, toldAs(origin, "clearAutomation"));
    return done.ok
      ? { cleared: found.map(labelOf), ok: true, points: edits.length }
      : done;
  };

  /** A point named: by its id, or `{ lane, at }`. */
  const pointOf = (asked: unknown): Item | undefined => {
    if (typeof asked === "string") {
      return sequence.get().find((item) => item.id === asked);
    }
    if (asked && typeof asked === "object") {
      const { at, lane } = asked as { at?: unknown; lane?: unknown };
      const owned = laneOf(lane);
      const place = parse(at);
      return owned && place !== undefined
        ? points(owned.id).find((point) => Math.abs(point.start - place) < NEAR)
        : undefined;
    }
  };
  const noPoint = (asked: unknown) =>
    refuse(
      `No point is ${JSON.stringify(asked)}: name one by its id, or as { lane, at }. Read the automation for them.`
    );
  /** The lane a point is on. */
  const laneOfPoint = (item: Item) => laneOf(item.lane) as AutomationLane;

  const putPoint: Automation["put"] = (asked, at, value, origin = {}) => {
    const lane = laneOf(asked);
    if (!lane) {
      return noLane(asked);
    }
    const place = parse(at);
    if (place === undefined || place < 0 || place > sequence.length()) {
      return refuse(
        place === undefined
          ? `${POSITION_TAKES} ${JSON.stringify(at)} is not.`
          : `${nameOf(place)} is past the arrangement's end, ${nameOf(sequence.length())}.`
      );
    }
    const number =
      value === undefined
        ? numberAt(points(lane.id), place, lane.parameter)
        : numberOfAsked(lane.parameter, value);
    if (number === undefined) {
      return refuse(
        `${takesOf(lane.parameter)} ${JSON.stringify(value)} is not.`
      );
    }
    const done = sequence.edit(
      [
        {
          item: { lane: lane.id, length: 0, start: place, value: number },
          type: "add",
        },
      ],
      toldAs(origin, "putPoint")
    );
    return done.ok
      ? {
          at: nameOf(place),
          ok: true,
          point: (done.added as string[] | undefined)?.[0],
          value: textOfNumber(lane.parameter, number),
        }
      : done;
  };

  const move: Automation["move"] = (asked, to, origin = {}) => {
    const item = pointOf(asked);
    if (!item) {
      return noPoint(asked);
    }
    const lane = laneOfPoint(item);
    const { at, value } = (to ?? {}) as { at?: unknown; value?: unknown };
    const fields: Partial<Item> = {};
    if (at !== undefined) {
      const place = parse(at);
      if (place === undefined) {
        return refuse(`${POSITION_TAKES} ${JSON.stringify(at)} is not.`);
      }
      fields.start = heldBetween(
        points(lane.id),
        item.id,
        place,
        sequence.length()
      );
    }
    if (value !== undefined) {
      const number = numberOfAsked(lane.parameter, value);
      if (number === undefined) {
        return refuse(
          `${takesOf(lane.parameter)} ${JSON.stringify(value)} is not.`
        );
      }
      fields.value = number;
    }
    if (Object.keys(fields).length === 0) {
      return refuse("move takes where a point goes: { at, value }, either.");
    }
    const done = sequence.edit(
      [{ fields, id: item.id, type: "set" }],
      toldAs(origin, "movePoint")
    );
    const moved = { ...item, ...fields };
    return done.ok
      ? {
          at: nameOf(moved.start),
          ok: true,
          value: textOfNumber(lane.parameter, moved.value ?? 0),
        }
      : done;
  };

  const remove: Automation["remove"] = (asked, origin = {}) => {
    const ids: string[] = [];
    for (const each of Array.isArray(asked) ? asked : [asked]) {
      const item = pointOf(each);
      if (!item) {
        return noPoint(each);
      }
      ids.push(item.id);
    }
    const done = sequence.edit(
      ids.map((id) => ({ id, type: "remove" as const })),
      toldAs(origin, "removePoint")
    );
    return done.ok ? { ok: true, removed: ids.length } : done;
  };

  const bend: Automation["bend"] = (asked, curve, origin = {}) => {
    const item = pointOf(asked);
    if (!item) {
      return noPoint(asked);
    }
    if (!(typeof curve === "number" && Number.isFinite(curve))) {
      return refuse(
        `A curve goes from -1 to 1, 0 straight. ${JSON.stringify(curve)} is not.`
      );
    }
    const held = Math.min(1, Math.max(-1, curve));
    const done = sequence.edit(
      [
        {
          fields: { curve: Math.abs(held) < FLAT ? undefined : held },
          id: item.id,
          type: "set",
        },
      ],
      toldAs(origin, "bend")
    );
    return done.ok
      ? { curve: Math.abs(held) < FLAT ? 0 : held, ok: true }
      : done;
  };

  /** The lane the keys are on and their point: a view tells it, an agent reads it. */
  let editing: { lane: string; point?: string } | undefined;
  const hearing = new Set<(change: ModelChange) => void>();
  /** What `edit` names: a lane and one of its points, nothing, or why not. */
  const editingOf = (
    asked: unknown,
    point: unknown
  ):
    | { editing: { lane: string; point?: string } | undefined }
    | { refused: ModelCallResult } => {
    if (asked === undefined || asked === null) {
      return { editing: undefined };
    }
    const lane = laneOf(asked);
    if (!lane) {
      return { refused: noLane(asked) };
    }
    const item =
      point === undefined
        ? undefined
        : (pointOf(point) ?? pointOf({ at: point, lane: lane.id }));
    if (point !== undefined && item?.lane !== lane.id) {
      return { refused: noPoint(point) };
    }
    return {
      editing: { lane: lane.id, ...(item ? { point: item.id } : {}) },
    };
  };
  const edit: Automation["edit"] = (asked, point, origin = {}) => {
    const previous = editing;
    const named = editingOf(asked, point);
    if ("refused" in named) {
      return named.refused;
    }
    ({ editing } = named);
    if (
      previous?.lane !== editing?.lane ||
      previous?.point !== editing?.point
    ) {
      const change = {
        ...toldAs(origin, "edit"),
        gesture: false,
        previous,
        type: "change" as const,
        value: editing,
      };
      for (const listener of hearing) {
        listener(change);
      }
    }
    return { ok: true };
  };
  /** What an agent reads of the lane the keys are on: its name, and their point in bars and in its unit. */
  const editingRead = () => {
    const lane = editing && laneOf(editing.lane);
    if (!lane) {
      return;
    }
    const item = sequence.get().find((each) => each.id === editing?.point);
    return {
      lane: labelOf(lane),
      ...(item
        ? {
            point: {
              at: nameOf(item.start),
              id: item.id,
              value: textOfNumber(lane.parameter, item.value ?? 0),
            },
          }
        : {}),
    };
  };

  const valueAt: Automation["valueAt"] = (id, at) => {
    const lane = laneOf(id);
    return lane ? numberAt(points(lane.id), at, lane.parameter) : 0;
  };

  const read = () => {
    const now = options.position?.() ?? 0;
    const edited = editingRead();
    return {
      ...(edited ? { editing: edited } : {}),
      tracks: tracks.get().map((track) => {
        const automated = tracks.parameters(track).flatMap((parameter) => {
          const id = automationLaneId(track.id, parameter.id);
          const line = points(id);
          return line.length > 0
            ? [
                {
                  lane: automationLabel(track, parameter),
                  now: textOfNumber(parameter, numberAt(line, now, parameter)),
                  points: line.map((point) => ({
                    at: nameOf(point.start),
                    ...(point.curve ? { curve: point.curve } : {}),
                    id: point.id,
                    value: textOfNumber(parameter, point.value ?? 0),
                  })),
                },
              ]
            : [];
        });
        return {
          ...(automated.length > 0 ? { automation: automated } : {}),
          lanes: lanes(track.id).map(labelOf),
          parameters: tracks.parameters(track).map((each) => each.label),
          shown: shows(track),
          track: track.name,
        };
      }),
    };
  };

  return {
    add,
    agent: {
      actions: [
        "show",
        "hide",
        "add",
        "choose",
        "hideLane",
        "clear",
        "put",
        "move",
        "remove",
        "bend",
        "edit",
      ],
      call: (action, args, origin) => {
        switch (action) {
          case "show":
          case "hide":
            return show(args[0], action === "show", origin);
          case "add":
            return add(args[0], args[1], origin);
          case "choose":
            return choose(args[0], args[1], origin);
          case "hideLane":
            return hideLane(args[0], origin);
          case "clear":
            return clear(args[0], origin);
          case "put":
            return putPoint(args[0], args[1], args[2], origin);
          case "move":
            return move(args[0], args[1], origin);
          case "remove":
            return remove(args[0], origin);
          case "edit":
            return edit(args[0], args[1], origin);
          default:
            return bend(args[0], args[1], origin);
        }
      },
      component: "automation",
      read,
    },
    begin: (origin = {}) => sequence.begin({ reason: "drag", ...origin }),
    bend,
    cancel: () => sequence.cancel(),
    choose,
    clear,
    confirm: options.confirm,
    edit,
    editing: () => editing,
    end: () => sequence.end(),
    hideLane,
    id: options.id ?? "automation",
    label: options.label ?? "Automation",
    laneOf,
    lanes,
    length: () => sequence.length(),
    move,
    points,
    put: putPoint,
    remove,
    show,
    // What it reads and changes: the tracks and the points.
    subscribe: (listener) => {
      const offs = [tracks, sequence].map((each) => each.subscribe(listener));
      hearing.add(listener);
      offs.push(() => hearing.delete(listener));
      return () => {
        for (const off of offs) {
          off();
        }
      };
    },
    valueAt,
  };
}
