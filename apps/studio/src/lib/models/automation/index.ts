import type { ParameterDescriptor } from "@/lib/engine/device";
import { takesOf } from "@/lib/engine/device";
import { type Clipboard, type Copied, tracksFor } from "../clipboard";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import type { Selection } from "../selection";
import type { Edit, Item, Sequence, Wanted } from "../sequence";
import { type Places, POSITION_TAKES } from "../time";
import {
  automationLabel,
  automationLaneId,
  heightOf,
  TRACK_HEIGHT,
  type Track,
  type Tracks,
} from "../tracks";
import type { Transport } from "../transport";

import {
  AUTOMATION_SHAPES,
  type AutomationShape,
  defaultNumber,
  heldBetween,
  heldTolerance,
  lineOf,
  numberAt,
  numberOfAsked,
  shapePoints,
  simplifiedLine,
  textOfNumber,
  thinned,
} from "./line";
import {
  carriedLine,
  copiedLine,
  erasedLine,
  lineEdits,
  pastedOver,
  pointsAs,
  raisedLine,
  roomOf,
  scaledLine,
  shiftEdits,
  tiltedLine,
} from "./shift";

export {
  AUTOMATION_SHAPES,
  type AutomationShape,
  curveThrough,
  numberAtPosition,
  positionAt,
  positionOfNumber,
  stepped,
  textOfNumber,
} from "./line";

/** An automation lane's height in px when none is set by hand. */
export const AUTOMATION_HEIGHT = 64;

/** An automation lane: the lane of the points' sequence, the track it is under and the parameter its points are values of. */
export interface AutomationLane {
  /** Its row's height in px, set by hand: without one, `AUTOMATION_HEIGHT`. */
  height?: number;
  id: string;
  parameter: ParameterDescriptor;
  track: Track;
}

/** A lane named: by its id, by its name in the arrangement (`"Keys, Cutoff"`), or as `{ track, parameter }`. */
type Which = unknown;

/** What is done to a stretch selected on automation lanes. */
export type StretchCommand = "copy" | "cut" | "duplicate" | "erase" | "paste";

/** How a lane plays: its line, a value by hand in place of it until it is re-enabled (`override`), a control held that writes it (`writing`), or one let go latched that writes on (`latched`). */
export type AutomationHand = "line" | "override" | "writing" | "latched";

/** A lane's hand from what holds it: a value played by hand, a control held while it writes, and whether that one was let go latched. Pure. */
export function handOf(lane: {
  held: boolean;
  played: boolean;
  released: boolean;
}): AutomationHand {
  if (lane.held) {
    return lane.released ? "latched" : "writing";
  }
  return lane.played ? "override" : "line";
}

export interface Automation {
  /** Puts a lane for a parameter under each track named or selected, after its lanes, and shows them: the first parameter no lane of it shows, the automated ones first, when it names none. */
  add: (
    parameter?: unknown,
    tracks?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  readonly agent: AgentFace;
  /** What can be done to the stretch selected on automation lanes now: most need one, `erase` and `cut` points in it, `paste` a copy of automation and the selection on a lane. */
  available: () => readonly StretchCommand[];
  /** Starts a gesture, a point dragged: its changes until `end` are one step. Says whether it opened one: `false` when one was open. */
  begin: (origin?: ChangeOrigin) => boolean;
  /** How the line leaving a point bends, from -1 to 1: 0 is straight. */
  bend: (
    point: unknown,
    curve: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Drops the gesture: the points as they were at `begin`, and no step. */
  cancel: () => void;
  /** The lanes of a track a drag going on carries points onto that it does not show: drawn while the drag goes on, added and shown at the drop. */
  carriedOnto: (track: string) => readonly AutomationLane[];
  /** Where the clips a drag is moving would carry a lane's points, until the drop writes them: what a view draws in place of its line, nothing while no drag carries it. */
  carrying: (lane: string) => readonly Item[] | undefined;
  /** Gives a lane another of its track's parameters: it shows that one's points, the others' staying where they are. */
  choose: (
    lane: Which,
    parameter: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Deletes the points of the lanes named, or of the lanes the tracks selected show, in one step. */
  clear: (lanes?: Which, origin?: ChangeOrigin) => ModelCallResult;
  readonly confirm?: string;
  /** Copies the stretch of time selected on automation lanes: the clipboard holds its points from its start, with the line's values at its edges. */
  copy: (origin?: ChangeOrigin) => ModelCallResult;
  /** Copies the stretch selected on automation lanes and erases it, in one step. */
  cut: (origin?: ChangeOrigin) => ModelCallResult;
  /** Turns the draw mode on or off, the other way when it says neither: a drag on a lane draws then, and one on a take lane comps it (the take lanes' binding). */
  draw: (on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Whether a drag on a lane draws, steps as wide as the grid or freehand, in place of what it does else. */
  drawing: () => boolean;
  /** Draws a lane's line through places and values, `{ at, value }` each, over the stretch they span: the line kept on either side, jumping there. What a drag in the draw mode makes; in a gesture, from where it began. */
  drawLine: (
    lane: Which,
    points: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Puts a copy of the stretch selected on automation lanes right after it, over what is there, and selects the copy. */
  duplicate: (origin?: ChangeOrigin) => ModelCallResult;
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
  /** Takes the points out of the stretch selected on automation lanes, a point left at each edge with the line's value there. */
  erase: (origin?: ChangeOrigin) => ModelCallResult;
  /** Starts carrying the points with the clips that move, the `clips` given, and playing a parameter of a track or of its devices by hand once it is set, its line overridden, or written while the automation writes; gives what stops it: a host calls it once mounted, so a model made and dropped follows nothing. */
  follow: () => () => void;
  /** How a lane plays now: its line, overridden, written by a control held, or let go latched (`handOf`). */
  hand: (lane: string) => AutomationHand;
  /** The value a lane plays by hand in place of its line, or `undefined`: its control moved, until `reenable`. */
  held: (lane: string) => number | undefined;
  /** Takes lanes out of their track's: their points stay, and play. The last one gone, the track shows none. */
  hideLane: (lanes: Which, origin?: ChangeOrigin) => ModelCallResult;
  readonly id: string;
  readonly label: string;
  /** A lane named, or `undefined`. */
  laneOf: (asked: Which) => AutomationLane | undefined;
  /** The lanes a track shows, in their order, whether its lanes are shown now or not. */
  lanes: (track: string) => readonly AutomationLane[];
  /** Switches latch, `on` given or the other way round: a control let go while it writes goes on writing its value until the writing stops, in place of its line coming back; switched off, those go back at once. */
  latch: (on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Whether a control let go while it writes goes on writing: see `latch`. */
  latched: () => boolean;
  /** Beats the arrangement lasts, now: what a lane's line goes across. */
  length: () => number;
  /** Locks the points where they are, or lets them follow the clips again: on, off, or the other way with nothing. A setting, not a step of undo. */
  lock: (on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Whether the points stay where they are as clips move: unlocked, a clip moved takes its track's points over its length with it. */
  locked: () => boolean;
  /** Moves a point in time, no further than the points beside it, and to a value: `{ at, value }`, either. */
  move: (point: unknown, to: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Draws each track's first lane over its clips too, where it is edited as in its lane, or stops: `on` given, or the other way round. Off at first: the lanes are under their track. */
  overClips: (on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Whether each track's first lane is drawn over its clips: see `overClips`. */
  overClipsShown: () => boolean;
  /** Whether a lane plays a value by hand in place of its line without writing it: its line not heard, until `reenable`. */
  overridden: (lane: string) => boolean;
  /** Puts the copy's points over the automation lane selected, and the lanes after it, from the selection's start or a place, as long as the copy: the line kept on either side, another parameter's points at the same heights of the travel. Selects what it put. */
  paste: (at?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** A lane's points, in order of place. */
  points: (lane: string) => readonly Item[];
  /** Puts a point on a lane at a place, the line's value there when it gives none, so nothing changes. */
  put: (
    lane: Which,
    at: unknown,
    value?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Moves the line in the stretch selected on automation lanes up or down, by a share of each parameter's travel from -1 to 1, a point put at each edge. In a gesture, from where it began. */
  raise: (by: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Puts the lines back in place of the values played by hand: of the lanes named, or of every lane. */
  reenable: (lanes?: Which, origin?: ChangeOrigin) => ModelCallResult;
  /** Lets a lane's control go, or every one held: while it writes, the line goes back to what it held from there, the points written thinned, one step; latched, it writes on. */
  release: (lane?: Which, origin?: ChangeOrigin) => ModelCallResult;
  /** Takes points off, one or a list, by id or `{ lane, at }`. */
  remove: (points: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Gives the lanes named or selected a height in px, held to `TRACK_HEIGHT`, or `"auto"`: as tall as `AUTOMATION_HEIGHT`. */
  resize: (
    lanes: Which,
    height: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Stretches the line in the stretch selected on automation lanes up from its lowest or down toward it, by a share of each point's height above it from -1 to 1, a point at each edge. In a gesture, from where it began. */
  scale: (by: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Puts a shape in the stretch selected on automation lanes (`AUTOMATION_SHAPES`), from each parameter's lowest value to its highest, `cycles` times (a ramp once), the line kept on either side, one step. */
  shape: (
    kind: unknown,
    cycles?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Moves the points in the stretch selected on automation lanes together, the stretch with them: its start to a place, no further than the points beside, and up or down by a share of the travel. In a gesture, from where it began. */
  shift: (to: unknown, by?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Shows or hides the lanes of the tracks named or selected; `shown` not said, hides them when every one shows its lanes. A track with none gets one, for its first parameter, and unfolds. */
  show: (
    tracks?: unknown,
    shown?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Thins the line in the stretch selected on automation lanes: a point the straight line between those kept around it draws within a sliver of the travel taken out, a bend and a jump kept, the line kept at its edges, one step. */
  simplify: (origin?: ChangeOrigin) => ModelCallResult;
  /** Where the clips a drag carries go before the drop writes it, the track of each by its id, or `null` once it is over: the lines they would leave are worked out there. */
  steer: (lanes: ReadonlyMap<string, string> | null) => void;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** Tilts the line in the stretch selected on automation lanes: raised by a share of the travel from -1 to 1 at `edge` (`"start"` or `"end"`), by nothing at the other, evenly between. In a gesture, from where it began. */
  tilt: (edge: unknown, by: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /**
   * Moves a lane's control to a value, held until `release`: while `writes`
   * says so (a recording with the automation armed), written as the lane's
   * line where the transport goes, over what was there; else played in place
   * of the line until `reenable`. One a hand holds (`source` a pointer or the
   * keyboard) as the writing starts is written from there.
   */
  touch: (
    lane: Which,
    value: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** What a lane's line holds at a place: its value, a switch's 0 or 1, a choice's index; the parameter's default with no points. */
  valueAt: (lane: string, at: number) => number;
}

const refuse = (error: string) => ({ error, ok: false as const });

/** A curve this close to flat is a straight line. */
const FLAT = 0.005;
/** Two places closer than this are one, in beats. */
const NEAR = 1e-6;
/** The points of a lane with none. */
const NO_POINTS: readonly Item[] = [];
/** How often a control held writes where the transport is, in milliseconds, though it does not move. */
const WRITE_EVERY = 20;
/** How long after its last move a control that writes is let go, in milliseconds. */
const TURNED = 300;
/** What a control is held with, which says when it lets go: the value an agent or a host sets stays as set, held by nothing. */
const HANDS = new Set<Source | undefined>([
  "keyboard",
  "mouse",
  "pen",
  "touch",
]);

/** The reasons of a change of the clips that is not a move a person or an agent made: undo and redo put the points back themselves, a time command moves them itself. */
const KEEPS_POINTS = new Set([
  "cancel",
  "copy",
  "cut",
  "duplicate",
  "insert",
  "paste",
  "redo",
  "remove",
  "undo",
]);

/** The clips a change moved: each from where it was to where it is now, as long as it was and from the same place in its source. */
export function movedClips(
  previous: readonly Item[],
  value: readonly Item[]
): { from: Item; to: Item }[] {
  const before = new Map(previous.map((item) => [item.id, item]));
  return value.flatMap((to) => {
    const from = before.get(to.id);
    const moved =
      from &&
      Math.abs(from.length - to.length) < NEAR &&
      Math.abs((from.offset ?? 0) - (to.offset ?? 0)) < NEAR &&
      (Math.abs(from.start - to.start) >= NEAR || from.lane !== to.lane);
    return moved ? [{ from, to }] : [];
  });
}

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
  /** The clips: once `follow` is called, one moved takes its track's points over its length with it, to its parameter's lane on the track it went to, unless the points are locked. */
  clips?: Pick<Sequence, "subscribe">;
  confirm?: string;
  id?: string;
  label?: string;
  /** Folds the points a clip's move takes into the step the move made: the history's `join`. It must hear the clips before this. */
  join?: <T>(change: () => T) => T;
  /** Makes the commits of several models one step: a history's `batch`, which a stretch closed past the arrangement's end makes with its lengthening. */
  batch?: <T>(run: () => T) => T;
  /** Makes the arrangement last until a place, which a control that wrote past its end asks when its stretch closes: `lengthenTo` a meter. */
  lengthen?: (end: number, origin: ChangeOrigin) => void;
  /** What names a place in bars: a meter's, through its changes. */
  places: Places;
  /** What a copy of a stretch of automation goes to, and a paste comes from. */
  clipboard?: Clipboard;
  /** Where the transport is, in beats, when no `transport` is given: the value an agent reads there, and where a control held writes. */
  position?: () => number;
  /** What is selected: a stretch on automation lanes is what copy, cut, erase, duplicate, raise and shift act on. */
  selection?: Selection;
  /** The points: a lane per parameter of each track. */
  sequence: Sequence;
  tracks: Tracks;
  /** The transport that plays it, in place of `position`: a control held writes to its loop's end and on from its start, and no further than where it is moved or stopped. */
  transport?: Pick<
    Transport,
    "beat" | "playedFrom" | "playedTo" | "state" | "subscribe"
  >;
  /** Whether a control held writes its lane's line now: a recording going on with the automation armed. */
  writes?: () => boolean;
}): Automation {
  const { clipboard, places, selection, sequence, tracks } = options;
  const { nameOf, parse } = places;
  const batch = options.batch ?? (<T>(run: () => T) => run());

  const toldAs = (origin: ChangeOrigin, reason: string) => ({
    reason: origin.reason ?? reason,
    source: origin.source ?? ("programmatic" as Source),
  });

  /** A track's lane of a parameter, with the height it is given by hand. */
  const laneFor = (
    track: Track,
    parameter: ParameterDescriptor
  ): AutomationLane => {
    const height = track.automationHeights?.[parameter.id];
    return {
      ...(height === undefined ? {} : { height }),
      id: automationLaneId(track.id, parameter.id),
      parameter,
      track,
    };
  };
  let everyKept: { lanes: readonly AutomationLane[]; of: readonly Track[] } = {
    lanes: [],
    of: [],
  };
  /** Every lane there can be, a track's parameters each, in their order: read often, worked out once a list of tracks. */
  const every = (): readonly AutomationLane[] => {
    const now = tracks.get();
    if (everyKept.of !== now) {
      everyKept = {
        lanes: now.flatMap((track) =>
          tracks.parameters(track).map((parameter) => laneFor(track, parameter))
        ),
        of: now,
      };
    }
    return everyKept.lanes;
  };
  const labelOf = (lane: AutomationLane) =>
    automationLabel(lane.track, lane.parameter);
  let lined: { lanes: Map<string, Item[]>; of: readonly Item[] } = {
    lanes: new Map(),
    of: [],
  };
  // Asked for every lane there can be: the points are sorted by lane once a list of them.
  const points: Automation["points"] = (lane) => {
    const items = sequence.get();
    if (lined.of !== items) {
      lined = { lanes: new Map(), of: items };
      for (const item of items.toSorted((a, b) => a.start - b.start)) {
        const line = lined.lanes.get(item.lane);
        if (line) {
          line.push(item);
        } else {
          lined.lanes.set(item.lane, [item]);
        }
      }
    }
    return lined.lanes.get(lane) ?? NO_POINTS;
  };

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
        (each) => each.track.id === owner?.id && each.parameter.id === found?.id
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
      return found ? [laneFor(track, found)] : [];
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

  /** The lanes asked for, or the ones the selection is on when none is. */
  const lanesMeant = (asked: Which) => {
    if (asked !== undefined && asked !== null) {
      return lanesAsked(asked);
    }
    const found = (options.selection?.get().tracks ?? []).flatMap(
      (id) => laneOf(id) ?? []
    );
    return found.length > 0
      ? { found }
      : { error: "No automation lane is selected: name one." };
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

  const resize: Automation["resize"] = (asked, height, origin = {}) => {
    const auto = height === "auto";
    if (!(auto || (typeof height === "number" && Number.isFinite(height)))) {
      return refuse(
        `A height is a number of px from ${TRACK_HEIGHT.min} to ${TRACK_HEIGHT.max}, or "auto", not ${JSON.stringify(height)}.`
      );
    }
    const found = lanesMeant(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const wanted = auto ? undefined : heightOf(height as number);
    const changed = new Map<string, Track>();
    for (const lane of found.found) {
      const track = changed.get(lane.track.id) ?? lane.track;
      const { [lane.parameter.id]: _, ...others } =
        track.automationHeights ?? {};
      const heights =
        wanted === undefined
          ? others
          : { ...others, [lane.parameter.id]: wanted };
      const { automationHeights: __, ...rest } = track;
      changed.set(
        track.id,
        Object.keys(heights).length > 0
          ? { ...rest, automationHeights: heights }
          : rest
      );
    }
    put(replaced(changed), toldAs(origin, "resizeAutomationLane"));
    return {
      height: wanted ?? "auto",
      lanes: found.found.map(labelOf),
      ok: true,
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

  /** The points and the selection where a gesture began: a drag of a stretch goes from there. */
  let base:
    | { items: readonly Item[]; range: readonly [number, number] | null }
    | undefined;
  const span = (from: number, to: number) => `${nameOf(from)} to ${nameOf(to)}`;

  /** The stretch selected on automation lanes: its edges and lanes, or why there is none. */
  const selectedStretch = ():
    | { error: string }
    | { from: number; lanes: AutomationLane[]; to: number } => {
    const now = selection?.get();
    const range = base?.range ?? now?.range;
    const found = (now?.tracks ?? []).flatMap((id) => {
      const lane = laneOf(id);
      return lane ? [lane] : [];
    });
    return range && found.length > 0
      ? { from: range[0], lanes: found, to: range[1] }
      : refuse(
          "No time is selected on an automation lane: select a stretch of one."
        );
  };
  /** Whether a stretch holds a point on one of its lanes. */
  const holdsPoints = (stretch: {
    from: number;
    lanes: readonly AutomationLane[];
    to: number;
  }) =>
    stretch.lanes.some((lane) =>
      points(lane.id).some(
        (point) =>
          point.start >= stretch.from - NEAR && point.start < stretch.to - NEAR
      )
    );
  const noPoints = (stretch: { from: number; to: number }) =>
    refuse(
      `No point is between ${span(stretch.from, stretch.to)} on the lanes selected.`
    );

  /** Each lane's line made anew from where the gesture began, in one change: points past the arrangement's end are none. */
  const relined = (
    found: readonly AutomationLane[],
    next: (line: readonly Item[], lane: AutomationLane) => Wanted[],
    told: { reason: string; source: Source }
  ): ModelCallResult => {
    const from = base?.items ?? sequence.get();
    const end = sequence.length() + NEAR;
    const edits = lineEdits(
      sequence.get(),
      found.map((lane) => ({ id: lane.id, parameter: lane.parameter })),
      (_, __, id) => {
        const lane = found.find((each) => each.id === id) as AutomationLane;
        return next(lineOf(from, id), lane).filter(
          (point) => point.start <= end
        );
      }
    );
    return edits.length > 0 ? sequence.edit(edits, told) : { ok: true };
  };

  const copyOf = (stretch: {
    from: number;
    lanes: readonly AutomationLane[];
    to: number;
  }): Copied => ({
    clips: [],
    length: stretch.to - stretch.from,
    markers: [],
    points: stretch.lanes.flatMap((lane) =>
      copiedLine(
        points(lane.id),
        stretch.from,
        stretch.to,
        lane.parameter,
        lane.id
      )
    ),
    signatures: [],
    tempi: [],
    time: false,
    tracks: stretch.lanes.map((lane) => lane.id),
  });

  const copy: Automation["copy"] = (origin = {}) => {
    const stretch = selectedStretch();
    if ("error" in stretch) {
      return refuse(stretch.error);
    }
    if (!clipboard) {
      return refuse("There is no clipboard to copy to.");
    }
    const held = copyOf(stretch);
    clipboard.put(held, toldAs(origin, "copy"));
    return {
      copied: span(stretch.from, stretch.to),
      lanes: stretch.lanes.map(labelOf),
      ok: true,
      points: held.points?.length ?? 0,
    };
  };

  const erase: Automation["erase"] = (origin = {}) => {
    const stretch = selectedStretch();
    if ("error" in stretch) {
      return refuse(stretch.error);
    }
    if (!holdsPoints(stretch)) {
      return noPoints(stretch);
    }
    const done = relined(
      stretch.lanes,
      (line, lane) =>
        erasedLine(line, stretch.from, stretch.to, lane.parameter, lane.id),
      toldAs(origin, "erase")
    );
    return done.ok
      ? { erased: span(stretch.from, stretch.to), ok: true }
      : done;
  };

  const simplify: Automation["simplify"] = (origin = {}) => {
    const stretch = selectedStretch();
    if ("error" in stretch) {
      return refuse(stretch.error);
    }
    if (!holdsPoints(stretch)) {
      return noPoints(stretch);
    }
    const done = relined(
      stretch.lanes,
      (line, lane) =>
        simplifiedLine(line, stretch.from, stretch.to, lane.parameter),
      toldAs(origin, "simplify")
    );
    return done.ok
      ? { ok: true, simplified: span(stretch.from, stretch.to) }
      : done;
  };

  const shape: Automation["shape"] = (kind, cycles = 1, origin = {}) => {
    if (!AUTOMATION_SHAPES.includes(kind as AutomationShape)) {
      return refuse(
        `A shape is ${AUTOMATION_SHAPES.join(", ")}: ${JSON.stringify(kind)} is not.`
      );
    }
    const turns = Number(cycles);
    if (!(Number.isFinite(turns) && turns >= 1)) {
      return refuse(
        `A shape goes round once or more: ${JSON.stringify(cycles)} is not.`
      );
    }
    const stretch = selectedStretch();
    if ("error" in stretch) {
      return refuse(stretch.error);
    }
    const length = stretch.to - stretch.from;
    const done = relined(
      stretch.lanes,
      (line, lane) =>
        pastedOver(
          line,
          stretch.from,
          length,
          shapePoints(
            kind as AutomationShape,
            turns,
            length,
            lane.parameter
          ).map((each) => ({
            lane: lane.id,
            length: 0,
            start: each.at,
            value: each.value,
          })),
          lane.parameter,
          lane.id
        ),
      toldAs(origin, "shape")
    );
    return done.ok
      ? { ok: true, shaped: span(stretch.from, stretch.to) }
      : done;
  };

  const cut: Automation["cut"] = (origin = {}) => {
    const stretch = selectedStretch();
    if ("error" in stretch) {
      return refuse(stretch.error);
    }
    if (!holdsPoints(stretch)) {
      return noPoints(stretch);
    }
    const copied = copy(origin);
    return copied.ok ? erase({ reason: "cut", ...origin }) : copied;
  };

  /** The lanes a copy's lanes land on, from the automation lane selected: its own when it holds every lane shown. */
  const landingOf = (held: Copied, first: string) => {
    const from = held.time
      ? [...new Set((held.points ?? []).map((point) => point.lane))]
      : held.tracks;
    const shown = sequence.lanes().map((lane) => lane.id);
    const onto = tracksFor({ tracks: from }, shown, first);
    const landed = new Map<string, { copy: Wanted[]; lane: AutomationLane }>();
    for (const source of from) {
      const target = laneOf(onto(source) ?? "");
      if (!target) {
        continue;
      }
      const moved = pointsAs(
        (held.points ?? []).filter((point) => point.lane === source),
        laneOf(source)?.parameter,
        target.parameter,
        target.id
      );
      const known = landed.get(target.id);
      landed.set(target.id, {
        copy: [...(known?.copy ?? []), ...moved],
        lane: target,
      });
    }
    return [...landed.values()];
  };

  const paste: Automation["paste"] = (at, origin = {}) => {
    const held = clipboard?.get();
    if (!held?.points) {
      return refuse(
        "Nothing of the automation is copied: copy a stretch of a lane, or of time, first."
      );
    }
    const now = selection?.get();
    const first = now?.tracks.find((id) => laneOf(id));
    if (!(now && first)) {
      return refuse(
        "The selection is not on an automation lane: put the insert marker on one."
      );
    }
    const place = at === undefined ? (now.range?.[0] ?? now.marker) : parse(at);
    if (place === undefined || place < 0 || place >= sequence.length()) {
      return refuse(
        `${POSITION_TAKES} ${JSON.stringify(at)} is not one inside the arrangement.`
      );
    }
    const landed = landingOf(held, first);
    if (landed.length === 0) {
      return refuse("No automation lane is there for the copy's lanes.");
    }
    const done = relined(
      landed.map(({ lane }) => lane),
      (line, lane) =>
        pastedOver(
          line,
          place,
          held.length,
          landed.find((each) => each.lane === lane)?.copy ?? [],
          lane.parameter,
          lane.id
        ),
      toldAs(origin, "paste")
    );
    if (!done.ok) {
      return done;
    }
    const end = Math.min(sequence.length(), place + held.length);
    selection?.select(
      place,
      end,
      landed.map(({ lane }) => lane.id),
      origin
    );
    return {
      lanes: landed.map(({ lane }) => labelOf(lane)),
      ok: true,
      pasted: span(place, end),
    };
  };

  const duplicate: Automation["duplicate"] = (origin = {}) => {
    const stretch = selectedStretch();
    if ("error" in stretch) {
      return refuse(stretch.error);
    }
    const { from, to } = stretch;
    const length = to - from;
    const end = Math.min(sequence.length(), to + length);
    if (end - to < NEAR) {
      return refuse(`No room after ${nameOf(to)}: the arrangement ends there.`);
    }
    const done = relined(
      stretch.lanes,
      (line, lane) =>
        pastedOver(
          line,
          to,
          length,
          copiedLine(line, from, to, lane.parameter, lane.id),
          lane.parameter,
          lane.id
        ),
      toldAs(origin, "duplicate")
    );
    if (!done.ok) {
      return done;
    }
    selection?.select(
      to,
      end,
      stretch.lanes.map((lane) => lane.id),
      origin
    );
    return { duplicated: span(to, end), ok: true };
  };

  /** A share of the travel asked for, from -1 to 1. */
  const shareOf = (asked: unknown) =>
    typeof asked === "number" && Number.isFinite(asked)
      ? Math.min(1, Math.max(-1, asked))
      : undefined;

  const raise: Automation["raise"] = (by, origin = {}) => {
    const share = shareOf(by);
    if (share === undefined) {
      return refuse(
        `raise takes a share of the travel, from -1 to 1: ${JSON.stringify(by)} is not.`
      );
    }
    const stretch = selectedStretch();
    if ("error" in stretch) {
      return refuse(stretch.error);
    }
    const done = relined(
      stretch.lanes,
      (line, lane) =>
        raisedLine(
          line,
          stretch.from,
          stretch.to,
          share,
          lane.parameter,
          lane.id
        ),
      toldAs(origin, "raise")
    );
    return done.ok
      ? { ok: true, raised: span(stretch.from, stretch.to) }
      : done;
  };

  const scale: Automation["scale"] = (by, origin = {}) => {
    const share = shareOf(by);
    if (share === undefined) {
      return refuse(
        `scale takes a share of the line's height, from -1 to 1: ${JSON.stringify(by)} is not.`
      );
    }
    const stretch = selectedStretch();
    if ("error" in stretch) {
      return refuse(stretch.error);
    }
    const done = relined(
      stretch.lanes,
      (line, lane) =>
        scaledLine(
          line,
          stretch.from,
          stretch.to,
          share,
          lane.parameter,
          lane.id
        ),
      toldAs(origin, "scale")
    );
    return done.ok
      ? { ok: true, scaled: span(stretch.from, stretch.to) }
      : done;
  };

  const tilt: Automation["tilt"] = (edge, by, origin = {}) => {
    if (edge !== "start" && edge !== "end") {
      return refuse(
        `tilt raises the start or the end: ${JSON.stringify(edge)} is neither.`
      );
    }
    const share = shareOf(by);
    if (share === undefined) {
      return refuse(
        `tilt takes a share of the travel, from -1 to 1: ${JSON.stringify(by)} is not.`
      );
    }
    const stretch = selectedStretch();
    if ("error" in stretch) {
      return refuse(stretch.error);
    }
    const done = relined(
      stretch.lanes,
      (line, lane) =>
        tiltedLine(
          line,
          stretch.from,
          stretch.to,
          edge,
          share,
          lane.parameter,
          lane.id
        ),
      toldAs(origin, "tilt")
    );
    return done.ok
      ? { ok: true, tilted: span(stretch.from, stretch.to) }
      : done;
  };

  const shift: Automation["shift"] = (to, by = 0, origin = {}) => {
    const share = shareOf(by);
    const place = parse(to);
    if (place === undefined || share === undefined) {
      return refuse(
        place === undefined
          ? `${POSITION_TAKES} ${JSON.stringify(to)} is not.`
          : `shift takes a share of the travel, from -1 to 1: ${JSON.stringify(by)} is not.`
      );
    }
    const stretch = selectedStretch();
    if ("error" in stretch) {
      return refuse(stretch.error);
    }
    const { from, to: until } = stretch;
    const items = base?.items ?? sequence.get();
    const length = sequence.length();
    // The points stay between the ones beside them, and the stretch in the arrangement.
    let back = -from;
    let on = length - until;
    for (const lane of stretch.lanes) {
      const [least, most] = roomOf(lineOf(items, lane.id), from, until, length);
      back = Math.max(back, least);
      on = Math.min(on, most);
    }
    const beats = Math.min(on, Math.max(back, place - from));
    const edits = stretch.lanes.flatMap((lane) =>
      shiftEdits(
        lineOf(items, lane.id),
        from,
        until,
        beats,
        share,
        lane.parameter
      )
    );
    if (edits.length === 0) {
      return noPoints(stretch);
    }
    const done = sequence.edit(edits, toldAs(origin, "shift"));
    if (!done.ok) {
      return done;
    }
    selection?.select(
      from + beats,
      until + beats,
      stretch.lanes.map((lane) => lane.id),
      origin
    );
    return { moved: span(from + beats, until + beats), ok: true };
  };

  const available: Automation["available"] = () => {
    const stretch = selectedStretch();
    const some = !("error" in stretch);
    const onLane = selection?.get().tracks.some((id) => laneOf(id)) ?? false;
    return [
      ...(some ? (["copy", "duplicate"] as const) : []),
      ...(some && holdsPoints(stretch) ? (["cut", "erase"] as const) : []),
      ...(onLane && clipboard?.get()?.points ? (["paste"] as const) : []),
    ];
  };

  /** Who hears what is told, not kept: the lane the keys are on, the draw mode. */
  const hearing = new Set<(change: ModelChange) => void>();
  /** Says a change of what is told. */
  const tell = (
    told: { reason: string; source: Source },
    previous: unknown,
    value: unknown
  ) => {
    const change = {
      ...told,
      gesture: false,
      previous,
      type: "change" as const,
      value,
    };
    for (const listener of hearing) {
      listener(change);
    }
  };

  let drawingNow = false;
  let overClipsNow = false;
  const overClips: Automation["overClips"] = (on, origin = {}) => {
    if (on !== undefined && typeof on !== "boolean") {
      return refuse(
        `overClips takes true or false, or nothing to turn it the other way: ${JSON.stringify(on)} is not.`
      );
    }
    const next = on ?? !overClipsNow;
    if (next !== overClipsNow) {
      overClipsNow = next;
      tell(toldAs(origin, "overClips"), !next, next);
    }
    return { ok: true, overClips: overClipsNow };
  };

  const draw: Automation["draw"] = (on, origin = {}) => {
    if (on !== undefined && typeof on !== "boolean") {
      return refuse(
        `draw takes true or false, or nothing to turn it the other way: ${JSON.stringify(on)} is not.`
      );
    }
    const next = on ?? !drawingNow;
    if (next !== drawingNow) {
      drawingNow = next;
      tell(toldAs(origin, "draw"), !next, next);
    }
    return { drawing: drawingNow, ok: true };
  };

  /** Draws a lane's line through places and values, in order, over the stretch they span, the line kept on either side: from where a gesture began. */
  const drawnLine = (
    lane: AutomationLane,
    drawn: readonly { at: number; value: number }[],
    told: { reason: string; source: Source }
  ) => {
    const from = drawn[0]?.at ?? 0;
    const to = drawn.at(-1)?.at ?? from;
    return relined(
      [lane],
      (line) =>
        pastedOver(
          line,
          from,
          to - from,
          drawn.map((each) => ({
            lane: lane.id,
            length: 0,
            start: each.at - from,
            value: each.value,
          })),
          lane.parameter,
          lane.id
        ),
      told
    );
  };

  const drawLine: Automation["drawLine"] = (asked, path, origin = {}) => {
    const lane = laneOf(asked);
    if (!lane) {
      return noLane(asked);
    }
    if (!Array.isArray(path) || path.length === 0) {
      return refuse(
        "drawLine takes a list of { at, value }: the places the line goes through, and its values there."
      );
    }
    const drawn: { at: number; value: number }[] = [];
    for (const each of path) {
      const { at, value } = (each ?? {}) as { at?: unknown; value?: unknown };
      const place = parse(at);
      const number = numberOfAsked(lane.parameter, value);
      if (
        place === undefined ||
        place < 0 ||
        place > sequence.length() + NEAR
      ) {
        return refuse(
          `${POSITION_TAKES} ${JSON.stringify(at)} is not one inside the arrangement.`
        );
      }
      if (number === undefined) {
        return refuse(
          `${takesOf(lane.parameter)} ${JSON.stringify(value)} is not.`
        );
      }
      drawn.push({ at: place, value: number });
    }
    drawn.sort((a, b) => a.at - b.at);
    const done = drawnLine(lane, drawn, toldAs(origin, "draw"));
    return done.ok
      ? {
          drawn: span(drawn[0]?.at ?? 0, drawn.at(-1)?.at ?? 0),
          lane: labelOf(lane),
          ok: true,
        }
      : done;
  };

  /** The values played by hand, by lane, each in place of its line. */
  const handPlayed = new Map<string, number>();
  /** A control held while it writes: its lane, its value now, the line written from where its stretch began, and whether it was let go latched. */
  interface Held {
    lane: AutomationLane;
    origin: ChangeOrigin;
    /** Let go while latched: it writes on until the writing stops. */
    released?: boolean;
    value: number;
    written: { at: number; value: number }[];
  }
  /** The controls held writing their lines, in a step of undo open until none is held or the writing ends. */
  interface Writing {
    /** Where the transport was when they last wrote: it going back is a turn of the loop. */
    at: number;
    /** The controls held, by lane. */
    holds: Map<string, Held>;
  }
  /** The writing going on, none while no control held writes. */
  let writing: Writing | undefined;
  /** The controls in a hand, by lane, each with what moved it last: a writing that starts takes them up. */
  const gripped = new Map<string, ChangeOrigin>();
  /** Follows the transport no more; none while it is not followed. */
  let unfollow: (() => void) | undefined;
  /** The controls moved while they write, each let go once it has not moved for a moment: nothing says when a hand leaves one. */
  const turning = new Map<string, ReturnType<typeof setTimeout>>();
  /** Whether a control let go while it writes goes on writing. */
  let latching = false;
  const writes = () => options.writes?.() ?? false;
  const position = () => options.transport?.beat() ?? options.position?.() ?? 0;
  const holdOf = (lane: string) => writing?.holds.get(lane);
  const hand = (lane: string) => {
    const hold = holdOf(lane);
    return handOf({
      held: hold !== undefined,
      played: handPlayed.has(lane),
      released: hold?.released === true,
    });
  };

  /** Draws the line a control held wrote over what was there, or nothing while it spans no length: a lone point is not a line. Past the arrangement's end, up to there, until its stretch closes and the arrangement lasts as long. */
  const writtenLine = (
    lane: AutomationLane,
    written: readonly { at: number; value: number }[],
    told: { reason: string; source: Source }
  ) => {
    const end = sequence.length();
    const past = written.findIndex((point) => point.at > end + NEAR);
    const shown =
      past < 0
        ? written
        : [
            ...written.slice(0, past),
            { at: end, value: (written[past] as { value: number }).value },
          ];
    return (shown.at(-1)?.at ?? 0) - (shown[0]?.at ?? 0) < NEAR
      ? relined([lane], (line) => [...line], told)
      : drawnLine(lane, shown, told);
  };
  /** Makes the arrangement last until the furthest the controls wrote, when that is past its end: before their stretches are drawn whole. */
  const reach = (held: Iterable<Held>, origin: ChangeOrigin) => {
    let end = 0;
    for (const hold of held) {
      end = Math.max(end, hold.written.at(-1)?.at ?? 0);
    }
    if (end > sequence.length() + NEAR) {
      options.lengthen?.(end, toldAs(origin, "record"));
    }
  };

  /** Draws a control's stretch once it is over, thinned. */
  const settle = (hold: Held, origin: ChangeOrigin) =>
    writtenLine(
      hold.lane,
      thinned(
        hold.written,
        hold.lane.parameter,
        heldTolerance(hold.lane.parameter)
      ),
      toldAs(origin, "record")
    );

  /** Opens the step the stretches are written in. */
  const openStretches = (origin: ChangeOrigin = {}) => {
    base = { items: sequence.get(), range: null };
    sequence.begin({ reason: "record", ...origin });
  };
  /** Ends the stretches written: each thinned, drawn once more, and the step closed, the arrangement lengthened in it when they went past its end. */
  const closeStretches = ({ holds }: Writing) =>
    batch(() => {
      reach(holds.values(), holds.values().next().value?.origin ?? {});
      for (const hold of holds.values()) {
        settle(hold, hold.origin);
      }
      base = undefined;
      sequence.end();
    });

  /** Writes each control held at `now`: its line from where its stretch began, over what was there. */
  const writeAt = (going: Writing, now: number) => {
    going.at = now;
    for (const hold of going.holds.values()) {
      const last = hold.written.at(-1);
      if (last && now - last.at < NEAR) {
        last.value = hold.value;
      } else {
        hold.written.push({ at: now, value: hold.value });
      }
      writtenLine(hold.lane, hold.written, toldAs(hold.origin, "record"));
    }
  };
  /** Ends the stretches where they last wrote, a step, and begins the next at `from`. */
  const splitStretches = (going: Writing, from: number) => {
    closeStretches(going);
    openStretches();
    for (const hold of going.holds.values()) {
      hold.written = [];
    }
    writeAt(going, from);
  };
  /** Follows the transport to `now`: the loop turned on the way, the stretches go to its end, and the next begin at its start. */
  const come = (going: Writing, now: number) => {
    if (now >= going.at - NEAR) {
      return;
    }
    const loop = options.transport?.state().loop;
    if (loop?.on) {
      writeAt(going, loop.end);
    }
    splitStretches(going, loop?.on ? loop.start : now);
  };

  /** Ends the writing: those let go latched go back to their line, those held stay played by hand. */
  const endWriting = (going: Writing) => {
    writing = undefined;
    attend();
    for (const hold of going.holds.values()) {
      if (hold.released) {
        handPlayed.delete(hold.lane.id);
      }
    }
    closeStretches(going);
    tell(toldAs({}, "record"), undefined, undefined);
  };

  /** Begins writing the controls in a hand, from `from`, once `writes` says so: a recording that starts with one held writes it though it does not move. */
  const takeUp = (from: number) => {
    if (writing || !writes()) {
      return;
    }
    for (const [id, origin] of gripped) {
      const lane = laneOf(id);
      const value = handPlayed.get(id);
      if (lane && value !== undefined) {
        const going = writing ?? beginWriting(origin);
        going.holds.set(id, { lane, origin, value, written: [] });
      }
    }
    if (writing) {
      writeAt(writing, from);
      tell(toldAs({}, "record"), undefined, undefined);
    }
  };

  /** Writes where the transport is while `writes` says so, and ends the writing once it does not. */
  const write = () => {
    if (!writing) {
      takeUp(position());
      return;
    }
    if (!writes()) {
      endWriting(writing);
      return;
    }
    const now = position();
    come(writing, now);
    writeAt(writing, now);
  };

  /** Writes up to `left`, where the transport had come as it is moved or stopped. */
  const leave = (going: Writing, left: number) => {
    come(going, left);
    writeAt(going, left);
  };
  /** The transport moved from `left` to `from`: what is held writes on there. */
  const moveOn = (going: Writing, left: number, from: number) => {
    leave(going, left);
    // One moved a moment ago is let go there, unless latched: it writes nothing where the transport goes.
    const turned = latching
      ? []
      : [...going.holds.values()].filter((hold) => turning.has(hold.lane.id));
    if (turned.length > 0) {
      letGoOf(going, turned, {});
      tell(toldAs({}, "record"), undefined, undefined);
    }
    if (writing) {
      splitStretches(writing, from);
    }
  };

  /** Follows the transport as it plays, is moved and stops, while a control is in a hand or writes, and no more once none is. */
  const attend = () => {
    if (!writing && gripped.size === 0) {
      unfollow?.();
      unfollow = undefined;
      return;
    }
    if (unfollow) {
      return;
    }
    const { transport } = options;
    const ticker = setInterval(write, WRITE_EVERY);
    const unsubscribe = transport?.subscribe(({ previous, type, value }) => {
      const { playing } = transport.state();
      // A seek changes nothing in the state.
      const moved = playing && value === previous;
      if (type !== "commit") {
        return;
      }
      if (!writing) {
        const started = playing && !(previous as { playing: boolean }).playing;
        takeUp(started ? transport.playedFrom() : position());
        return;
      }
      if (!playing) {
        leave(writing, transport.playedTo());
        endWriting(writing);
      } else if (moved) {
        moveOn(writing, transport.playedTo(), transport.playedFrom());
      }
    });
    unfollow = () => {
      clearInterval(ticker);
      unsubscribe?.();
    };
  };

  /** Begins a writing. */
  const beginWriting = (origin: ChangeOrigin): Writing => {
    openStretches(origin);
    writing = { at: position(), holds: new Map() };
    attend();
    return writing;
  };

  /** Plays a lane's value by hand, written while the automation writes. */
  const play = (
    asked: Which,
    value: unknown,
    origin: ChangeOrigin
  ): ModelCallResult => {
    const lane = laneOf(asked);
    if (!lane) {
      return noLane(asked);
    }
    const number = numberOfAsked(lane.parameter, value);
    if (number === undefined) {
      return refuse(
        `${takesOf(lane.parameter)} ${JSON.stringify(value)} is not.`
      );
    }
    const previous = handPlayed.get(lane.id);
    handPlayed.set(lane.id, number);
    const going = writes() ? (writing ?? beginWriting(origin)) : undefined;
    if (going) {
      const now = position();
      come(going, now);
      const hold = going.holds.get(lane.id);
      if (hold) {
        hold.value = number;
        hold.released = false;
      } else {
        going.holds.set(lane.id, { lane, origin, value: number, written: [] });
      }
      writeAt(going, now);
    }
    if (previous !== number) {
      tell(toldAs(origin, going ? "record" : "override"), previous, number);
    }
    return {
      lane: labelOf(lane),
      ok: true,
      [going ? "writes" : "held"]: textOfNumber(lane.parameter, number),
    };
  };

  const touch: Automation["touch"] = (asked, value, origin = {}) => {
    const done = play(asked, value, origin);
    const lane = laneOf(asked);
    if (done.ok && lane && HANDS.has(origin.source)) {
      gripped.set(lane.id, origin);
      attend();
    }
    return done;
  };

  /** The controls out of the hand: of a lane, or every one. */
  const letSlip = (lane?: string) => {
    if (lane === undefined) {
      gripped.clear();
    } else {
      gripped.delete(lane);
    }
    attend();
  };

  const release: Automation["release"] = (asked, origin = {}) => {
    const lane = asked === undefined ? undefined : laneOf(asked);
    if (asked !== undefined && !lane) {
      return noLane(asked);
    }
    letSlip(lane?.id);
    const going = writing;
    const letGo = [...(going?.holds.values() ?? [])].filter(
      (hold) => !hold.released && (!lane || hold.lane.id === lane.id)
    );
    if (!going || letGo.length === 0) {
      return { ok: true };
    }
    const on = writes();
    if (on) {
      const now = position();
      come(going, now);
      writeAt(going, now);
    }
    if (latching && on) {
      // Latched, each writes on as it was until the writing stops.
      for (const hold of letGo) {
        hold.released = true;
      }
      tell(toldAs(origin, "latch"), undefined, undefined);
      return { latched: letGo.map((hold) => labelOf(hold.lane)), ok: true };
    }
    letGoOf(going, letGo, origin);
    tell(toldAs(origin, "record"), undefined, undefined);
    return {
      lanes: letGo.map((hold) => labelOf(hold.lane)),
      ok: true,
    };
  };

  /** Lets controls go: each line written so far, thinned, in place of what was there, and each back to its line; the step closed once none is held. */
  const letGoOf = (
    going: Writing,
    letGo: readonly Held[],
    origin: ChangeOrigin
  ) =>
    batch(() => {
      reach(letGo, origin);
      for (const hold of letGo) {
        settle(hold, origin);
        going.holds.delete(hold.lane.id);
        // Its line holds what was played now.
        handPlayed.delete(hold.lane.id);
      }
      if (going.holds.size === 0) {
        writing = undefined;
        attend();
        base = undefined;
        sequence.end();
      }
    });

  const latch: Automation["latch"] = (on, origin = {}) => {
    if (on !== undefined && typeof on !== "boolean") {
      return refuse(
        `latch takes true or false, or nothing to turn it the other way: ${JSON.stringify(on)} is not.`
      );
    }
    const next = on ?? !latching;
    if (next !== latching) {
      latching = next;
      // Off, the controls let go while latched go back to their line at once.
      const released = [...(writing?.holds.values() ?? [])].filter(
        (hold) => hold.released
      );
      if (!next && writing && released.length > 0) {
        letGoOf(writing, released, origin);
      }
      tell(toldAs(origin, "latch"), !next, next);
    }
    return { latch: latching, ok: true };
  };

  const reenable: Automation["reenable"] = (asked, origin = {}) => {
    const found =
      asked === undefined
        ? [...handPlayed.keys()].flatMap((id) => {
            const lane = laneOf(id);
            return lane ? [lane] : [];
          })
        : [laneOf(asked)];
    if (found.some((lane) => lane === undefined)) {
      return noLane(asked);
    }
    const back = (found as AutomationLane[]).filter(
      (lane) => handPlayed.has(lane.id) && !holdOf(lane.id)
    );
    for (const lane of back) {
      handPlayed.delete(lane.id);
      letSlip(lane.id);
    }
    if (back.length > 0) {
      tell(toldAs(origin, "reenable"), undefined, undefined);
    }
    return { lanes: back.map(labelOf), ok: true };
  };

  // The points follow the clips, unless they are locked.
  let locked = false;
  const lock: Automation["lock"] = (on, origin = {}) => {
    const now = on === undefined ? !locked : on === true || on === "on";
    if (
      on !== undefined &&
      typeof on !== "boolean" &&
      on !== "on" &&
      on !== "off"
    ) {
      return refuse(
        'lock takes true or false, "on" or "off", or nothing to switch it.'
      );
    }
    if (now !== locked) {
      locked = now;
      tell(toldAs(origin, "lock"), !now, now);
    }
    return { locked: now, ok: true };
  };
  const trackOfLane = (lane: string) =>
    tracks.get().find((track) => track.id === lane);
  /** What each clip moved takes: the points of each lane of its track over its length, where the clip was, and where they go, its parameter's lane on the clip's track now. */
  const carriedBy = (moves: readonly { from: Item; to: Item }[]) => {
    const items = sequence.get();
    return moves.flatMap(({ from, to }) => {
      const source = trackOfLane(from.lane);
      const target = trackOfLane(to.lane);
      if (!(source && target)) {
        return [];
      }
      const end = from.start + from.length;
      return tracks.parameters(source).flatMap((parameter) => {
        const id = automationLaneId(source.id, parameter.id);
        const line = lineOf(items, id);
        const landing = tracks
          .parameters(target)
          .find((each) => each.id === parameter.id);
        const inside = line.some(
          (point) => point.start > from.start - NEAR && point.start < end + NEAR
        );
        if (!(landing && inside)) {
          return [];
        }
        const onto = automationLaneId(target.id, landing.id);
        return [
          {
            across: source.id !== target.id,
            at: to.start,
            copy: pointsAs(
              copiedLine(line, from.start, end, parameter, id),
              parameter,
              landing,
              onto
            ),
            from: from.start,
            length: from.length,
            onto,
            source: id,
            target,
            to: end,
          },
        ];
      });
    });
  };
  /** The lines the clips a drag is moving would leave, by lane, and the clips as they were when it began. */
  let drafted: ReadonlyMap<string, readonly Item[]> = new Map();
  let dragFrom: readonly Item[] | undefined;
  /** The clips as the drag left them last, and the tracks it steers them to before the drop. */
  let dragNow: readonly Item[] = [];
  let steered: ReadonlyMap<string, string> = new Map();
  /** The lines the drag would leave, its clips on the tracks it steers them to. */
  const redraft = (source: Source) => {
    if (!dragFrom) {
      return;
    }
    const items = dragNow.map((item) => {
      const lane = steered.get(item.id);
      return lane && lane !== item.lane ? { ...item, lane } : item;
    });
    carry(
      locked ? new Map() : carriedLines(movedClips(dragFrom, items)),
      source
    );
  };
  const carry = (
    next: ReadonlyMap<string, readonly Item[]>,
    source: Source
  ) => {
    if (next.size === 0 && drafted.size === 0) {
      return;
    }
    const previous = drafted;
    drafted = next;
    tell({ reason: "carry", source }, previous, next);
  };
  /** Each lane's line as the moves would leave it, written nowhere. */
  const carriedLines = (moves: readonly { from: Item; to: Item }[]) => {
    const carrying = carriedBy(moves);
    const items = sequence.get();
    const end = sequence.length() + NEAR;
    return new Map(
      [
        ...new Set(carrying.flatMap((each) => [each.source, each.onto])),
      ].flatMap((id) => {
        const lane = laneOf(id);
        if (!lane) {
          return [];
        }
        const line = carriedLine(
          lineOf(items, id),
          carrying.filter((each) => each.source === id),
          carrying.filter((each) => each.onto === id),
          lane.parameter,
          id
        )
          .filter((point) => point.start <= end)
          .map((point, index) => ({
            ...point,
            id: point.id ?? `${id}-carried-${index}`,
          }));
        return [[id, line] as const];
      })
    );
  };
  /** Carries the points the clips a change moved hold over their lengths to where they went, in the step of the move: taken away as an erase does, put down as a paste does. While a drag goes on, it only works out where they would go, for the views to draw. */
  const followClips = (change: ModelChange) => {
    if (change.type === "change" && change.gesture) {
      dragFrom ??= change.previous as readonly Item[];
      dragNow = change.value as readonly Item[];
      redraft(change.source);
      return;
    }
    // A selection or the lanes told during a drag leave it going.
    if (change.type === "change" && change.reason !== "cancel") {
      return;
    }
    dragFrom = undefined;
    steered = new Map();
    carry(new Map(), change.source);
    if (locked || change.type !== "commit" || KEEPS_POINTS.has(change.reason)) {
      return;
    }
    const carried = carriedBy(
      movedClips(
        change.previous as readonly Item[],
        change.value as readonly Item[]
      )
    );
    if (carried.length === 0) {
      return;
    }
    const told = { reason: "follow", source: change.source };
    const touched = [
      ...new Set(carried.flatMap((each) => [each.source, each.onto])),
    ].flatMap((id) => laneOf(id) ?? []);
    (options.join ?? ((run) => run()))(() => {
      // On another track, they land on a lane of its, shown.
      for (const each of carried) {
        // The track as it is now: a lane added for another clip is in it.
        const track = trackOfLane(each.target.id);
        const listed = lanes(each.target.id).some(
          (lane) => lane.id === each.onto
        );
        if (each.across && track && !(listed && shows(track))) {
          add(laneOf(each.onto)?.parameter.id, track.id, told);
        }
      }
      return relined(
        touched,
        (line, lane) =>
          carriedLine(
            line,
            carried.filter((each) => each.source === lane.id),
            carried.filter((each) => each.onto === lane.id),
            lane.parameter,
            lane.id
          ),
        told
      );
    });
  };

  const letGoSoon = (lane: string, origin: ChangeOrigin) => {
    clearTimeout(turning.get(lane));
    turning.set(
      lane,
      setTimeout(() => {
        turning.delete(lane);
        release(lane, origin);
      }, TURNED)
    );
  };
  /** The parameters a change of the tracks moved, a track's own or its devices', each lane with where it stands now. */
  const turnedIn = (change: ModelChange) =>
    (change.value as readonly Track[]).flatMap((track) => {
      const before = (change.previous as readonly Track[]).find(
        (each) => each.id === track.id
      );
      if (
        !before ||
        (before.devices === track.devices && before.values === track.values)
      ) {
        return [];
      }
      const stands = (of: Track, parameter: ParameterDescriptor) =>
        of.values?.[parameter.id] ?? defaultNumber(parameter);
      const stood = new Map(
        tracks.parameters(before).map((each) => [each.id, stands(before, each)])
      );
      return tracks.parameters(track).flatMap((parameter) => {
        const now = stands(track, parameter);
        const was = stood.get(parameter.id);
        return was !== undefined && was !== now
          ? [{ lane: automationLaneId(track.id, parameter.id), now }]
          : [];
      });
    });
  /** A parameter set, its knob or its fader moved or by an agent: played by hand in place of its line, and written while the automation writes. */
  const followTracks = (change: ModelChange) => {
    if (change.type !== "change") {
      return;
    }
    const origin = { source: change.source };
    // Undone, what was played by hand goes back with the device; nothing is taken over.
    const back = KEEPS_POINTS.has(change.reason);
    for (const { lane, now } of turnedIn(change)) {
      if (back && handPlayed.has(lane) && !holdOf(lane)) {
        handPlayed.set(lane, now);
        tell(toldAs(origin, "override"), undefined, now);
      } else if (!back && (writes() || points(lane).length > 0)) {
        // Its hand is not known to stay: it is not one a recording takes up.
        play(lane, now, origin);
        letGoSoon(lane, origin);
      }
    }
  };

  /** The lane the keys are on and their point: a view tells it, an agent reads it. */
  let editing: { lane: string; point?: string } | undefined;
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
      tell(toldAs(origin, "edit"), previous, editing);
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
    const now = position();
    const edited = editingRead();
    const can = available();
    const byHand = [...handPlayed].flatMap(([id, value]) => {
      const lane = laneOf(id);
      const playing = hand(id);
      return lane
        ? [
            {
              lane: labelOf(lane),
              value: textOfNumber(lane.parameter, value),
              ...(playing === "writing" || playing === "latched"
                ? { writes: true }
                : {}),
              ...(playing === "latched" ? { latched: true } : {}),
            },
          ]
        : [];
    });
    const carrying = [...drafted].flatMap(([id, line]) => {
      const lane = laneOf(id);
      return lane
        ? [
            {
              lane: labelOf(lane),
              points: line.map((point) => ({
                at: nameOf(point.start),
                value: textOfNumber(lane.parameter, point.value ?? 0),
              })),
            },
          ]
        : [];
    });
    return {
      ...(can.length > 0 ? { available: can } : {}),
      ...(carrying.length > 0 ? { carrying } : {}),
      ...(drawingNow ? { drawing: true } : {}),
      ...(latching ? { latch: true } : {}),
      ...(overClipsNow ? { overClips: true } : {}),
      ...(edited ? { editing: edited } : {}),
      ...(byHand.length > 0 ? { held: byHand } : {}),
      ...(options.clips ? { locked: locked ? "on" : "off" } : {}),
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
        const sized = lanes(track.id).filter(
          (lane) => lane.height !== undefined
        );
        return {
          ...(automated.length > 0 ? { automation: automated } : {}),
          ...(sized.length > 0
            ? {
                heights: Object.fromEntries(
                  sized.map((lane) => [labelOf(lane), lane.height])
                ),
              }
            : {}),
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
    available,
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
        "copy",
        "cut",
        "erase",
        "paste",
        "duplicate",
        "raise",
        "shift",
        "draw",
        "drawLine",
        "touch",
        "release",
        "reenable",
        "latch",
        "simplify",
        "shape",
        "overClips",
        "scale",
        "tilt",
        "resize",
        ...(options.clips ? ["lock"] : []),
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
          case "resize":
            return resize(args[0], args[1], origin);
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
          case "copy":
            return copy(origin);
          case "cut":
            return cut(origin);
          case "erase":
            return erase(origin);
          case "paste":
            return paste(args[0], origin);
          case "duplicate":
            return duplicate(origin);
          case "raise":
            return raise(args[0], origin);
          case "shift":
            return shift(args[0], args[1], origin);
          case "draw":
            return draw(args[0], origin);
          case "drawLine":
            return drawLine(args[0], args[1], origin);
          case "touch":
            return touch(args[0], args[1], origin);
          case "release":
            return release(args[0], origin);
          case "reenable":
            return reenable(args[0], origin);
          case "latch":
            return latch(args[0], origin);
          case "simplify":
            return simplify(origin);
          case "overClips":
            return overClips(args[0], origin);
          case "scale":
            return scale(args[0], origin);
          case "tilt":
            return tilt(args[0], args[1], origin);
          case "shape":
            return shape(args[0], args[1], origin);
          case "lock":
            return lock(args[0], origin);
          default:
            return bend(args[0], args[1], origin);
        }
      },
      component: "automation",
      read,
    },
    begin: (origin = {}) => {
      base ??= {
        items: sequence.get(),
        range: selection?.get().range ?? null,
      };
      return sequence.begin({ reason: "drag", ...origin });
    },
    bend,
    cancel: () => {
      base = undefined;
      sequence.cancel();
    },
    carrying: (lane) => drafted.get(lane),
    steer: (onto) => {
      steered = onto ?? new Map();
      redraft("mouse");
    },
    carriedOnto: (track) => {
      const owner = tracks.trackOf(track);
      const shown = owner?.automationShown
        ? lanes(track).map(({ id }) => id)
        : [];
      return [...drafted].flatMap(([id, line]) => {
        const lane = laneOf(id);
        return lane?.track.id === track &&
          line.length > 0 &&
          !shown.includes(id)
          ? [lane]
          : [];
      });
    },
    choose,
    clear,
    confirm: options.confirm,
    copy,
    cut,
    draw,
    drawing: () => drawingNow,
    drawLine,
    latch,
    latched: () => latching,
    overClips,
    overClipsShown: () => overClipsNow,
    scale,
    shape,
    simplify,
    tilt,
    duplicate,
    edit,
    editing: () => editing,
    end: () => {
      base = undefined;
      sequence.end();
    },
    erase,
    follow: () => {
      const stops = [
        options.clips?.subscribe(followClips),
        tracks.subscribe(followTracks),
      ];
      return () => {
        for (const stop of stops) {
          stop?.();
        }
        for (const [lane, timer] of turning) {
          clearTimeout(timer);
          turning.delete(lane);
          release(lane);
        }
      };
    },
    hideLane,
    id: options.id ?? "automation",
    label: options.label ?? "Automation",
    laneOf,
    lanes,
    resize,
    length: () => sequence.length(),
    lock,
    locked: () => locked,
    move,
    paste,
    hand,
    held: (lane) => handPlayed.get(lane),
    overridden: (lane) => hand(lane) === "override",
    points,
    put: putPoint,
    raise,
    reenable,
    release,
    remove,
    shift,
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
    touch,
    valueAt,
  };
}