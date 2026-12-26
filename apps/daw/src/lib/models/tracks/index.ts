import type { ParameterDescriptor } from "@/lib/engine/device";
import {
  defaultNumber,
  numberOfAsked,
  textOfNumber,
  valueOfNumber,
} from "../automation/line";
import {
  type DescribeParameters,
  type DeviceParameterGroup,
  deviceParameters,
  ofDevice,
  parametersIn,
  withValues,
} from "../chain/parameters";
import type { TrackDevice } from "../chain/rack";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import type { Selection } from "../selection";
import {
  CLIP_COLORS,
  type ClipColor,
  type Edit,
  type Item,
  type Lane,
  type OwnColor,
  type Sequence,
  wearable,
} from "../sequence";
import { playsNotes, type TrackKind } from "../sources";
import {
  grouped,
  groupsAround,
  movedByStep,
  movedToPlace,
  nested,
  outermost,
  putIn,
  tracksFoldedIn,
  tracksIn,
  ungrouped,
  withTheirs,
} from "./groups";

export { groupsAround, tracksFoldedIn, tracksIn } from "./groups";

/** A take lane of a track: a lane of its own in the sequence, under the track's, its name the track's own. */
export interface Take {
  /** Its row's height in px, set by hand: without one, as tall as the shortest track. */
  height?: number;
  id: string;
  name: string;
}

/** A track of the arrangement: its lane in the sequence, its name, how it is drawn and whether it is heard. */
export interface Track {
  /** Armed: what is recorded goes into it. */
  armed?: boolean;
  /** The take lane it plays in place of its own lane, by id: that take heard alone. */
  audition?: string;
  /** The parameters its automation lanes show, by id, in their order: each one's points are a lane of the automation's sequence. */
  automation?: readonly string[];
  /** Its automation lanes' heights in px, by parameter, set by hand: without one, a lane is as tall as `AUTOMATION_HEIGHT`. */
  automationHeights?: Readonly<Record<string, number>>;
  /** Its automation lanes shown under it: hidden otherwise, and while it is folded. */
  automationShown?: boolean;
  /** Its colour, one of the clips' hues or the user's own: its clips with none of their own wear it. */
  color?: ClipColor | OwnColor;
  /** The devices its sound goes through, in order, before its fader: a return's reverb. */
  devices?: readonly TrackDevice[];
  /** Folded to a thin row: a group's tracks are hidden then. */
  folded?: boolean;
  /** The group track it plays into, by id: none, and it plays into the main output. */
  group?: string;
  /** Its height in px, set by hand: without one, it shares the room the others leave. */
  height?: number;
  /** Its lane in the sequence: what its clips' `lane` holds. */
  id: string;
  /** What it holds: clips of sound, clips of notes, patterns of steps (clips of notes a sequencer shows), the tracks of a group (those naming it as their `group`), or what the others send it (a return). A clip of another kind is refused on it, and a group or a return takes none. @default "audio" */
  kind?: TrackKind;
  muted?: boolean;
  name: string;
  /** Parameters of its own, beside the ones every track has: what its device gives, which a copy keeps. */
  parameters?: readonly ParameterDescriptor[];
  /** A return's: what the tracks send it is taken before each one's fader, pan and switch, so a track muted still feeds it. After them otherwise. */
  preFader?: boolean;
  /** While one track is soloed, only the soloed ones are heard. */
  soloed?: boolean;
  /** Its take lanes, in their order: what is copied from them into its lane is what it plays. */
  takes?: readonly Take[];
  /** Its take lanes shown under it: hidden lanes of the sequence otherwise, and while it is folded. */
  takesShown?: boolean;
  /** Where its parameters stand where no automation line runs, by parameter id, as a point holds them: a mixer's fader, its pan and its sends. One it names none of is at its default. */
  values?: Readonly<Record<string, number>>;
}

/** The lane a track plays: the take lane it auditions, else its own. */
export const playedLane = (track: Pick<Track, "audition" | "id" | "takes">) =>
  track.audition !== undefined &&
  track.takes?.some((take) => take.id === track.audition)
    ? track.audition
    : track.id;

/** How a take lane is named in the sequence, where every lane's name is its own: `"Keys, Take 2"`. */
export const takeLabel = (
  track: Pick<Track, "name">,
  take: Pick<Take, "name">
) => `${track.name}, ${take.name}`;

/** The id of the main track: what every other plays into, through its devices, on to the output. */
export const MAIN_TRACK = "main";

/** The main track of a list that has none yet: no devices, at unity. */
const NEW_MAIN: Track = { id: MAIN_TRACK, kind: "main", name: "Main" };

/** The tracks of an arrangement's lanes: all but the main track, which has none. */
export const laned = (list: readonly Track[]) =>
  list.filter((track) => track.kind !== "main");

/** The lanes of the sequence the tracks make: each track's, hidden in a folded group, then its take lanes, hidden unless shown. The main track has none. */
export const lanesFor = (list: readonly Track[]): Lane[] => {
  const away = tracksFoldedIn(list);
  return laned(list).flatMap((track) => [
    {
      ...(away.has(track.id) ? { hidden: true } : {}),
      id: track.id,
      label: track.name,
    },
    ...(track.takes ?? []).map((take) => ({
      ...(track.takesShown && !track.folded && !away.has(track.id)
        ? {}
        : { hidden: true }),
      id: take.id,
      label: takeLabel(track, take),
    })),
  ]);
};

/** A new return's name: the first letter no return's name starts with, as "B Return" after "A Reverb". */
const returnName = (tracks: readonly Track[]) => {
  const taken = new Set(
    tracks
      .filter((track) => track.kind === "return")
      .map((track) => track.name.split(" ")[0])
  );
  const letter =
    [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].find((each) => !taken.has(each)) ??
    String(taken.size + 1);
  return `${letter} Return`;
};

/** The tracks with their returns after every other, each in its order: no track goes between the returns and the rest. */
const returnsLast = (tracks: readonly Track[]): readonly Track[] =>
  tracks.some(
    (track, index) =>
      track.kind === "return" &&
      tracks.slice(index + 1).some((after) => after.kind !== "return")
  )
    ? [
        ...tracks.filter((track) => track.kind !== "return"),
        ...tracks.filter((track) => track.kind === "return"),
      ]
    : tracks;

/** The tracks in an order they can have: each group followed by its tracks, the returns after them, the main track last. */
const arranged = (tracks: readonly Track[]) => {
  const ordered = returnsLast(nested(tracks));
  const main = ordered.findIndex((track) => track.kind === "main");
  return main === -1 || main === ordered.length - 1
    ? ordered
    : [...ordered.filter((_, index) => index !== main), ordered[main] as Track];
};

/** A new track's kind, as it holds it: none for an audio track, the default. */
const kindPart = (kind: unknown): Pick<Track, "kind"> =>
  kind === undefined || kind === "audio" ? {} : { kind: kind as TrackKind };

/** What a track can hold, as `add` takes it. */
const TRACK_KINDS: readonly TrackKind[] = [
  "audio",
  "midi",
  "sequencer",
  "group",
  "return",
];

/** The parameter of a track's send to the return track `id`. */
export const sendId = (id: string) => `send:${id}`;

/** The return track a send parameter goes to, by its id; none for a parameter that is no send. */
export const returnOfSend = (parameter: string) =>
  parameter.startsWith("send:") ? parameter.slice("send:".length) : undefined;

/** The lowest a send goes, in dB: there, nothing is sent. */
export const SEND_OFF = -70;

/** A send to each return track of `list`, in dB, off until it is raised: what every track but a return can send. */
export const sendsFor = (list: readonly Track[]): ParameterDescriptor[] =>
  list
    .filter((track) => track.kind === "return")
    .map((track) => ({
      default: SEND_OFF,
      id: sendId(track.id),
      label: `Send ${track.name}`,
      max: 6,
      min: SEND_OFF,
      step: 0.1,
      unit: "dB",
    }));

/** Whether two lists of sends are the same: to the same returns, in their order and by their names. */
const sameSends = (
  a: readonly ParameterDescriptor[],
  b: readonly ParameterDescriptor[]
) =>
  a.length === b.length &&
  a.every(({ id, label }, index) => {
    const other = b[index];
    return id === other?.id && label === other.label;
  });

/** Whether a track makes no sound of its own: a track of notes with no instrument among its devices. */
export const noOutput = (track: Pick<Track, "devices" | "kind">) =>
  playsNotes(track.kind) && !track.devices?.some((each) => each.instrument);

/** The parameters every track has and its sends, unless it is a return: what a track with no output has none of. */
const sharedOf = (
  track: Pick<Track, "kind">,
  common: readonly ParameterDescriptor[],
  sends: readonly ParameterDescriptor[]
) => [
  ...common,
  ...(track.kind === "return" || track.kind === "main" ? [] : sends),
];

/** What a track's automation can be of: the parameters every track has, its sends unless it is a return, its own, then its devices', when `describe` says what they are. With `silent`, a track with no output has only its own and its devices'. */
export const parametersOf = (
  track: Pick<Track, "devices" | "kind" | "parameters">,
  common: readonly ParameterDescriptor[],
  sends: readonly ParameterDescriptor[] = [],
  describe?: DescribeParameters,
  silent = false
): readonly ParameterDescriptor[] => {
  const shared = sharedOf(track, common, sends);
  return [
    ...(silent && noOutput(track) ? [] : shared),
    ...(track.parameters ?? []).filter(
      (own) => !shared.some((each) => each.id === own.id)
    ),
    ...parametersIn(groupsOf(track, describe)),
  ];
};

/** The parameters of a track's devices, a group each: none while nothing says what they are. */
const groupsOf = (
  track: Pick<Track, "devices">,
  describe: DescribeParameters | undefined
): DeviceParameterGroup[] =>
  describe ? deviceParameters(track.devices ?? [], describe) : [];

/** The lane of the automation's sequence that holds a track's points for a parameter, shown as a lane or not. */
export const automationLaneId = (track: string, parameter: string) =>
  `${track}/${parameter}`;

/** How an automation lane is named, as every lane's name is its own: `"Keys, Cutoff"`. */
export const automationLabel = (
  track: Pick<Track, "name">,
  parameter: Pick<ParameterDescriptor, "label">
) => `${track.name}, ${parameter.label}`;

/**
 * The lanes of the automation's sequence the tracks make: one per parameter
 * of each track, the ones its lanes show first and in their order, hidden
 * unless shown, so the points of a parameter no lane shows are named still.
 */
export const automationLanesFor = (
  list: readonly Track[],
  common: readonly ParameterDescriptor[],
  describe?: DescribeParameters,
  silent = false
): Lane[] => {
  const away = tracksFoldedIn(list);
  return list.flatMap((track) => {
    const sends = sendsFor(list);
    const own = parametersOf(track, common, sends, describe, silent);
    // A track with no output keeps the points of its volume, pan and sends in hidden lanes, there again once it has an instrument.
    const kept = parametersOf(track, common, sends, describe).filter(
      (each) => !own.includes(each)
    );
    const listed = (track.automation ?? []).flatMap((id) =>
      own.filter((each) => each.id === id)
    );
    const shown =
      track.automationShown === true && !track.folded && !away.has(track.id);
    return [
      ...listed,
      ...own.filter((each) => !listed.includes(each)),
      ...kept,
    ].map((parameter) => ({
      ...(shown && listed.includes(parameter) ? {} : { hidden: true }),
      id: automationLaneId(track.id, parameter.id),
      label: automationLabel(track, parameter),
      of: track.id,
      parameter,
    }));
  });
};

/** Every lane the tracks have: their own and their take lanes'. */
export const laneIdsOf = (list: readonly Track[]) =>
  new Set(
    list.flatMap((track) => [
      track.id,
      ...(track.takes ?? []).map((take) => take.id),
    ])
  );

/** How short and how tall a track goes, in px, and by what it steps. */
export const TRACK_HEIGHT = { max: 240, min: 48, step: 8 } as const;

/** The tracks a call acts on: one named, by its name or its id, several, or the ones selected when it names none. */
type Which = unknown;

export interface Tracks {
  /** Puts a new track after the one named, else after the tracks selected, else at the end, and selects it: an audio track unless `kind` says MIDI. */
  add: (
    name?: unknown,
    after?: Which,
    origin?: ChangeOrigin,
    kind?: unknown
  ) => ModelCallResult;
  readonly agent: AgentFace;
  /** Arms the tracks, or disarms them when every one is armed; alone, unless `add` or not `exclusive`. */
  arm: (
    which?: Which,
    on?: boolean,
    add?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Makes one step of what `change` does to the tracks and to their clips, and none of it when it answers `ok: false`. */
  readonly batch: <T>(change: () => T) => T;
  /** Opens a gesture, a drag of a track's edge: its changes are told as they come, and it commits once, at `end`. Says whether it opened one: `false` when one was open. */
  begin: (origin?: ChangeOrigin) => boolean;
  /** Drops the gesture: the tracks back as they were at `begin`, and no commit. */
  cancel: () => void;
  /** Gives the tracks a colour, one of the clips' hues or a hex of the user's own such as `#3e63dd`, or `"none"`. */
  color: (
    color: unknown,
    which?: Which,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  readonly confirm?: string;
  /** Puts a copy of each track after it, with copies of its clips, a group's with copies of its tracks, in one step. */
  duplicate: (which?: Which, origin?: ChangeOrigin) => ModelCallResult;
  /** Closes the gesture, committing what it changed from where it began. */
  end: () => void;
  /**
   * Fits every track in the height there is: the heights set by hand are given
   * up, and the tracks unfold when they all are folded. Asked again, it gives
   * back what it took; `on` says which.
   */
  fit: (on?: boolean, origin?: ChangeOrigin) => ModelCallResult;
  /** Folds the tracks, or unfolds them when every one is folded; `folded` says which. */
  fold: (
    which?: Which,
    folded?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  get: () => readonly Track[];
  /** Puts the tracks in a new group, where the first of them was and in the group it was in, and selects it: a group among them goes in with its tracks, a return in none. */
  group: (
    which?: Which,
    name?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Whether a track is heard: not muted, nor in a muted group, and soloed while any is, its group's solo or that of a track in it counting as its own, unless it is a return, which plays what the soloed tracks send it. `beforeFader`: whether what it sends before its fader is, which its mute and its groups' let through, a solo elsewhere not. */
  heard: (track: string, beforeFader?: boolean) => boolean;
  readonly id: string;
  /** The track a lane is of, its own, one of its take lanes and that take, or one of its automation lanes and that parameter. */
  /** What a lane takes, its track's kind: none for a lane the tracks do not have. */
  kindOf: (lane: string) => TrackKind | undefined;
  readonly label: string;
  laneOf: (
    lane: string
  ) =>
    | { parameter?: ParameterDescriptor; take?: Take; track: Track }
    | undefined;
  /**
   * Moves the tracks, in their order, to a place from 1, or to the place of a
   * track named. `"up"` and `"down"` move each of them by one, the tracks
   * between them staying between them, into an open group beside and out of
   * their own. A group takes its tracks along, and a track put among a group's
   * joins it.
   */
  move: (which: Which, to: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Mutes the tracks, or unmutes them when every one is muted. */
  mute: (which?: Which, on?: boolean, origin?: ChangeOrigin) => ModelCallResult;
  /** The parameters of a track's devices, a group for each device that has some, as `parameters` lists them after the track's. */
  parameterGroups: (
    track: Pick<Track, "devices">
  ) => readonly DeviceParameterGroup[];
  /** What a track's automation can be of: the parameters every track has, its own, then its devices'. The same list while the track and the returns are the same, so a view can subscribe to it. */
  parameters: (
    track: Pick<Track, "devices" | "kind" | "parameters">
  ) => readonly ParameterDescriptor[];
  /** Takes what the tracks send these returns before each one's fader, pan and switch, or after them again when every one already takes it before: a return's alone. */
  preFader: (
    which?: Which,
    on?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Deletes the tracks and their clips, a group's tracks with it, in one step: one track at least stays. */
  remove: (which?: Which, origin?: ChangeOrigin) => ModelCallResult;
  rename: (
    track: unknown,
    name: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Gives the tracks a height in px, held to `TRACK_HEIGHT`, or `"auto"`: a share of the room. */
  resize: (
    which: Which,
    height: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** The tracks selected: those of the clips selected, else the ones the time selection runs through, a take lane's being its track's. */
  selected: () => readonly string[];
  /** Puts a list in place of the one there is: what a history does, and the takes. */
  set: (value: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Puts `devices` on a track's chain in place of what it had: one step, or a change of the gesture open. */
  setDevices: (
    track: unknown,
    devices: readonly TrackDevice[],
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Sets where a track's parameter stands where no automation line runs (a mixer's fader, its pan, a send), the track and the parameter by id or by name, to a number or text (`"-6 dB"`), held to its range: one step, or a change of the gesture open. */
  setValue: (
    track: unknown,
    parameter: unknown,
    value: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Solos the tracks, or unsolos them when every one is soloed; alone, unless `add` or not `exclusive`. */
  solo: (
    which?: Which,
    on?: boolean,
    add?: boolean,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** A track, by its id or its name. */
  trackOf: (asked: unknown) => Track | undefined;
  /** Takes the groups away, or the groups the tracks are in, their tracks going up where they were: what the group's own chain and fader did goes with it. */
  ungroup: (which?: Which, origin?: ChangeOrigin) => ModelCallResult;
  /** Where a track's parameter stands where no automation line runs: the value it holds, else the parameter's default; none for a track or a parameter it does not have. */
  value: (track: unknown, parameter: string) => number | undefined;
}

const refuse = (error: string) => ({ error, ok: false as const });

/** A number a copy's name ends with: "Drums 2". */
const TRAILING_NUMBER = / \d+$/;

/** The switches, each a flag of a track that a press turns on and off. */
type Flag = "armed" | "folded" | "muted" | "preFader" | "soloed";

/** A height held to `TRACK_HEIGHT`'s limits and step: a track's, a take lane's or an automation lane's. */
export const heightOf = (height: number) => {
  const { max, min, step } = TRACK_HEIGHT;
  return Math.min(
    max,
    Math.max(min, min + Math.round((height - min) / step) * step)
  );
};

/** Whether two values a track holds say the same: its devices and its values by what they hold, so a knob turned and brought back is no change. */
const sameHeld = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

/** Whether two lists say the same of the same tracks. */
const sameTracks = (a: readonly Track[], b: readonly Track[]) =>
  a.length === b.length &&
  a.every((track, index) => {
    const other = b[index] as Track;
    const names = new Set([...Object.keys(track), ...Object.keys(other)]);
    return [...names].every((name) =>
      sameHeld(track[name as keyof Track], other[name as keyof Track])
    );
  });

/**
 * The tracks of an arrangement, with no framework and no DOM: their order,
 * their names, their colours, their heights, and whether each is folded,
 * armed, muted or soloed. The sequence's lanes follow them, so a track renamed,
 * moved, added or deleted keeps its clips, or takes them with it. A person and
 * an agent name tracks the same way; each change is one step of undo.
 */
export function createTracks(options: {
  /** The automation's points: a lane per parameter of each track, which a track deleted or copied takes with it. */
  automation?: Sequence;
  /** Makes the commits of several models one step: a history's `batch`. */
  batch?: <T>(run: () => T) => T;
  confirm?: string;
  /** What each device on a track is, so its automation can be of its parameters: `describeDevice` for the library. With none, a track has only its own. */
  describe?: DescribeParameters;
  /** Whether a press on solo or arm keeps its track alone, `add` keeping the others. @default true */
  exclusive?: boolean;
  id?: string;
  /** What each track starts with beside its lane: its colour, its switches. */
  initial?: readonly (Partial<Track> & { id: string })[];
  /** The devices a track `add` makes starts with, by its id and kind: a MIDI track's instrument. @default none */
  devicesOf?: (track: Pick<Track, "id" | "kind">) => readonly TrackDevice[];
  label?: string;
  /** The parameters every track's automation can be of: a track's own `parameters` come after. */
  parameters?: readonly ParameterDescriptor[];
  /** What a call naming no track acts on, and what a new track is selected by. */
  selection?: Pick<Selection, "get" | "place">;
  /** The clips: its lanes are the tracks. */
  sequence: Sequence;
  /** Whether a MIDI track with no instrument has no output (`noOutput`): none of the parameters every track has nor sends, their values and points kept for when it has one again. @default false */
  silent?: boolean;
}): Tracks {
  const { automation, describe, selection, sequence } = options;
  const silent = options.silent ?? false;
  const common = options.parameters ?? [];
  const exclusive = options.exclusive ?? true;
  const batch = options.batch ?? (<T>(run: () => T) => run());
  const listeners = new Set<(change: ModelChange) => void>();
  const given = new Set(
    options.initial?.flatMap((each) => each.takes?.map((take) => take.id) ?? [])
  );
  let tracks: readonly Track[] = sequence
    .lanes({ hidden: true })
    .filter((lane) => !given.has(lane.id))
    .map((lane) => ({
      ...options.initial?.find((each) => each.id === lane.id),
      id: lane.id,
      name: lane.label,
    }));
  /** The sends to the returns there are now: the same list until a return comes, goes, moves or is renamed. */
  let sends: readonly ParameterDescriptor[] = sendsFor(tracks);
  const described = new WeakMap<
    object,
    {
      parameters: readonly ParameterDescriptor[];
      sends: readonly ParameterDescriptor[];
    }
  >();
  /** A track's parameters: every track's, its sends to the returns there are now unless it is one, its own, then its devices'. */
  const paramsOf = (
    track: Pick<Track, "devices" | "kind" | "parameters">
  ): readonly ParameterDescriptor[] => {
    // Read often, as the automation is drawn and played: worked out once for a track and the returns.
    const kept = described.get(track);
    if (kept?.sends === sends) {
      return kept.parameters;
    }
    const parameters = parametersOf(track, common, sends, describe, silent);
    described.set(track, { parameters, sends });
    return parameters;
  };
  // A return saved among the other tracks goes after them, a group's tracks after it; the sequence's lanes follow.
  const ordered = arranged(tracks);
  // Tracks with take lanes from the start: the sequence has them too.
  if (
    ordered !== tracks ||
    tracks.some((track) => track.takes?.length || track.kind === "group")
  ) {
    tracks = ordered;
    sequence.setLanes(lanesFor(tracks), { reason: "lanes" });
  }
  automation?.setLanes(automationLanesFor(tracks, common, describe, silent), {
    reason: "lanes",
  });
  let made = 0;
  /** What `fit` took from each track: its height, and its fold when they all were folded. */
  let taken: readonly Pick<Track, "folded" | "height" | "id">[] = [];
  let gesture:
    | { from: readonly Track[]; told: { reason: string; source: Source } }
    | undefined;

  const toldAs = (origin: ChangeOrigin, reason: string) => ({
    reason: origin.reason ?? reason,
    source: origin.source ?? ("programmatic" as Source),
  });

  const signatureOf = (lanes: readonly Lane[]) =>
    lanes
      .map(
        (lane) => `${lane.id}\u0000${lane.label}\u0000${lane.hidden === true}`
      )
      .join("\u0001");
  const lanesOf = (list: readonly Track[]) => signatureOf(lanesFor(list));

  /** Puts `next` in, told as a change: committed too unless a gesture holds it or `commit` is false. */
  const replace = (
    asked: readonly Track[],
    told: { reason: string; source: Source },
    commit = true
  ) => {
    const previous = tracks;
    const next = arranged(asked);
    tracks = next;
    const sent = sendsFor(next);
    sends = sameSends(sends, sent) ? sends : sent;
    // The clips' lanes first, so what hears the tracks finds their clips there.
    if (lanesOf(previous) !== lanesOf(next)) {
      sequence.setLanes(lanesFor(next), told);
    }
    if (automation) {
      const lanes = automationLanesFor(next, common, describe, silent);
      if (
        signatureOf(lanes) !== signatureOf(automation.lanes({ hidden: true }))
      ) {
        automation.setLanes(lanes, told);
      }
    }
    const change = { ...told, previous, value: tracks };
    for (const listener of listeners) {
      listener({ ...change, gesture: gesture !== undefined, type: "change" });
      if (!gesture && commit) {
        listener({ ...change, type: "commit" });
      }
    }
  };

  const begin: Tracks["begin"] = (origin = {}) => {
    if (gesture) {
      return false;
    }
    gesture = { from: tracks, told: toldAs(origin, "resize") };
    return true;
  };
  const cancel: Tracks["cancel"] = () => {
    const ended = gesture;
    gesture = undefined;
    if (ended && ended.from !== tracks) {
      // The gesture over, what it changed put back: told as a change, never committed.
      replace(
        ended.from,
        { reason: "cancel", source: ended.told.source },
        false
      );
    }
  };
  const end: Tracks["end"] = () => {
    const ended = gesture;
    gesture = undefined;
    if (ended && !sameTracks(ended.from, tracks)) {
      for (const listener of listeners) {
        listener({
          ...ended.told,
          previous: ended.from,
          type: "commit",
          value: tracks,
        });
      }
    }
  };

  const trackOf: Tracks["trackOf"] = (asked) => {
    const byId = tracks.find((track) => track.id === asked);
    if (byId || typeof asked !== "string") {
      return byId;
    }
    const wanted = asked.trim().toLowerCase();
    // The main track is there before a device is put on it.
    return (
      tracks.find((track) => track.name.toLowerCase() === wanted) ??
      (asked === MAIN_TRACK || wanted === "main" ? NEW_MAIN : undefined)
    );
  };
  const noTrack = (asked: unknown) =>
    refuse(
      `No track is ${JSON.stringify(asked)}. There are ${tracks.map((track) => track.name).join(", ")}.`
    );

  const laneOf: Tracks["laneOf"] = (lane) => {
    for (const track of tracks) {
      if (track.id === lane) {
        return { track };
      }
      const take = track.takes?.find((each) => each.id === lane);
      if (take) {
        return { take, track };
      }
      const parameter = paramsOf(track).find(
        (each) => automationLaneId(track.id, each.id) === lane
      );
      if (parameter) {
        return { parameter, track };
      }
    }
  };

  const selected: Tracks["selected"] = () => {
    const chosen = new Set(sequence.selection());
    const ofClips = new Set(
      sequence
        .get()
        .filter((item) => chosen.has(item.id))
        .map((item) => item.lane)
    );
    const from =
      ofClips.size > 0 ? ofClips : new Set(selection?.get().tracks ?? []);
    const owners = new Set([...from].map((lane) => laneOf(lane)?.track.id));
    return tracks
      .filter((track) => owners.has(track.id))
      .map((track) => track.id);
  };

  /** The ids of the tracks asked for, in their order, or why not. */
  const which = (asked: Which): { error: string } | { ids: string[] } => {
    if (asked === undefined || asked === null) {
      const ids = selected();
      return ids.length > 0
        ? { ids: [...ids] }
        : { error: "No track is selected: name one." };
    }
    const wanted = new Set<string>();
    for (const each of [asked].flat()) {
      const track = trackOf(each);
      if (!track) {
        return noTrack(each);
      }
      wanted.add(track.id);
    }
    return {
      ids: tracks
        .filter((track) => wanted.has(track.id))
        .map((track) => track.id),
    };
  };

  const records = (track: Track | undefined) =>
    track !== undefined &&
    track.kind !== "return" &&
    track.kind !== "group" &&
    track.kind !== "main";
  /** Refuses what the main track cannot have done to it, as one of `ids`. */
  const notMain = (ids: readonly string[], what: string) =>
    ids.some((id) => trackOf(id)?.kind === "main")
      ? refuse(`The main track ${what}: every track plays into it.`)
      : undefined;

  const namesOf = (ids: readonly string[]) =>
    ids.map((id) => trackOf(id)?.name ?? id);

  const nameTaken = (name: string, but?: string, among = tracks) =>
    among.some(
      (track) =>
        track.id !== but && track.name.toLowerCase() === name.toLowerCase()
    );
  /** The first `base N`, from `from`, that no track of `among` has. */
  const freeName = (base: string, from: number, among = tracks) => {
    let n = from;
    while (nameTaken(`${base} ${n}`, undefined, among)) {
      n += 1;
    }
    return `${base} ${n}`;
  };
  /** A lane id no track and no take lane of `among` has. */
  const freeId = (prefix = "track", among = tracks) => {
    const used = laneIdsOf(among);
    let id: string;
    do {
      made += 1;
      id = `${prefix}-${made}`;
    } while (used.has(id));
    return id;
  };

  /** Sets a flag on the tracks: on, or off when every one has it; `alone` turns it off on the others when it goes on. */
  const flag = (
    name: Flag,
    asked: Which,
    on: boolean | undefined,
    alone: boolean,
    origin: ChangeOrigin
  ): ModelCallResult => {
    const found = which(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const ids = new Set(found.ids);
    const now =
      on ?? !tracks.filter((track) => ids.has(track.id)).every((t) => t[name]);
    const next = tracks.map((track) => {
      if (ids.has(track.id)) {
        return { ...track, [name]: now };
      }
      return alone && now && track[name] ? { ...track, [name]: false } : track;
    });
    if (next.some((track, index) => track[name] !== tracks[index]?.[name])) {
      replace(next, toldAs(origin, name));
    }
    return {
      [name]: now,
      ok: true,
      tracks: namesOf(found.ids),
    };
  };

  const rename: Tracks["rename"] = (asked, name, origin = {}) => {
    const track = trackOf(asked);
    if (!track) {
      return noTrack(asked);
    }
    if (typeof name !== "string" || !name.trim()) {
      return refuse(`A track's name is text. ${JSON.stringify(name)} is not.`);
    }
    const wanted = name.trim();
    if (nameTaken(wanted, track.id)) {
      return refuse(
        `Another track is named ${wanted}: a name is a track's own.`
      );
    }
    if (wanted !== track.name) {
      replace(
        tracks.map((each) =>
          each.id === track.id ? { ...each, name: wanted } : each
        ),
        toldAs(origin, "rename")
      );
    }
    return { ok: true, track: wanted };
  };

  const color: Tracks["color"] = (wanted, asked, origin = {}) => {
    if (!(wanted === "none" || wearable(wanted))) {
      return refuse(
        `A track's colour is one of ${CLIP_COLORS.join(", ")}, a hex such as #3e63dd, or none. ${JSON.stringify(wanted)} is not.`
      );
    }
    const found = which(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const next = tracks.map((track) => {
      if (!found.ids.includes(track.id)) {
        return track;
      }
      const { color: _, ...rest } = track;
      return wanted === "none"
        ? rest
        : { ...rest, color: wanted.toLowerCase() as ClipColor | OwnColor };
    });
    replace(next, toldAs(origin, "color"));
    return { color: wanted, ok: true, tracks: namesOf(found.ids) };
  };

  const resize: Tracks["resize"] = (asked, height, origin = {}) => {
    const auto = height === "auto";
    if (!(auto || (typeof height === "number" && Number.isFinite(height)))) {
      return refuse(
        `A height is a number of px from ${TRACK_HEIGHT.min} to ${TRACK_HEIGHT.max}, or "auto", not ${JSON.stringify(height)}.`
      );
    }
    const found = which(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const wanted = auto ? undefined : heightOf(height as number);
    const next = tracks.map((track) => {
      if (!found.ids.includes(track.id) || track.height === wanted) {
        return track;
      }
      const { height: _, ...rest } = track;
      return wanted === undefined ? rest : { ...rest, height: wanted };
    });
    if (next.some((track, index) => track !== tracks[index])) {
      replace(next, toldAs(origin, "resize"));
    }
    return {
      height: wanted ?? "auto",
      ok: true,
      tracks: namesOf(found.ids),
    };
  };

  const fitAll: Tracks["fit"] = (on, origin = {}) => {
    const closed = tracks.every((track) => track.folded);
    const fitted = !(
      closed || tracks.some((track) => track.height !== undefined)
    );
    const now = on ?? !fitted;
    if (now === fitted) {
      return { fitted, ok: true };
    }
    const back = taken;
    taken = now
      ? tracks.map(({ height, id }) => ({
          id,
          ...(closed ? { folded: true } : {}),
          ...(height === undefined ? {} : { height }),
        }))
      : [];
    const next = tracks.map((track): Track => {
      const { height: _, ...rest } = track;
      return now
        ? { ...rest, ...(closed ? { folded: false } : {}) }
        : { ...track, ...back.find((each) => each.id === track.id) };
    });
    if (!sameTracks(next, tracks)) {
      replace(next, toldAs(origin, "fit"));
    }
    return { fitted: now, ok: true };
  };

  /** A new track's name, none given: a return's next letter, else the next free "Track". */
  const newName = (kind: unknown) =>
    kind === "return"
      ? returnName(tracks)
      : freeName("Track", tracks.length + 1);

  /** A track `add` makes: its id, its kind, its name and the devices it starts with. */
  const newTrack = (kind: unknown, name: string): Track => {
    const fresh = { id: freeId(), ...kindPart(kind) };
    const devices = options.devicesOf?.(fresh) ?? [];
    return { ...fresh, ...(devices.length > 0 ? { devices } : {}), name };
  };

  const add: Tracks["add"] = (name, after, from, kind) => {
    const origin = from ?? {};
    if (name !== undefined && (typeof name !== "string" || !name.trim())) {
      return refuse(`A track's name is text. ${JSON.stringify(name)} is not.`);
    }
    if (kind !== undefined && !TRACK_KINDS.includes(kind as TrackKind)) {
      return refuse(
        `A track is ${TRACK_KINDS.map((each) => `"${each}"`).join(", ")}. ${JSON.stringify(kind)} is not.`
      );
    }
    const wanted = typeof name === "string" ? name.trim() : newName(kind);
    if (nameTaken(wanted)) {
      return refuse(
        `Another track is named ${wanted}: a name is a track's own.`
      );
    }
    // After the track named, else after the tracks selected, else at the end.
    const found = after === undefined ? { ids: [...selected()] } : which(after);
    if ("error" in found) {
      return refuse(found.error);
    }
    // After a group's tracks for a group, and in the group the track it follows is in.
    const last = trackOf(found.ids.at(-1));
    const index = last
      ? tracks.findIndex(
          (each) => each.id === withTheirs(tracks, [last.id]).at(-1)
        ) + 1
      : tracks.length;
    const fresh = putIn(
      newTrack(kind, wanted),
      kind === "return" ? undefined : last?.group
    );
    replace(tracks.toSpliced(index, 0, fresh), toldAs(origin, "add"));
    selection?.place(selection.get().marker, fresh.id, toldAs(origin, "add"));
    return {
      ok: true,
      place: tracks.findIndex((each) => each.id === fresh.id) + 1,
      track: wanted,
    };
  };

  /** Edits the clips, then the automation's points, each item asking for its edits: the first refused stops there. */
  const editEach = (
    editsOf: (item: Item) => Edit[],
    told: { reason: string; source: Source }
  ): ModelCallResult => {
    for (const each of automation ? [sequence, automation] : [sequence]) {
      const edits = each.get().flatMap(editsOf);
      if (edits.length > 0) {
        const done = each.edit(edits, told);
        if (!done.ok) {
          return done;
        }
      }
    }
    return { ok: true };
  };

  /**
   * A copy of `track` among `among`, named and with lane ids none of them has,
   * its take lanes' too; `copyOf` hears each lane copied, to its copy's.
   */
  const copyTrack = (
    track: Track,
    among: readonly Track[],
    copyOf: Map<string, string>
  ): Track => {
    const id = freeId("track", among);
    copyOf.set(track.id, id);
    const takes = track.takes?.map((take) => {
      const copy = { ...take, id: freeId("take", among) };
      copyOf.set(take.id, copy.id);
      return copy;
    });
    for (const parameter of paramsOf(track)) {
      copyOf.set(
        automationLaneId(track.id, parameter.id),
        automationLaneId(id, parameter.id)
      );
    }
    return {
      ...track,
      armed: false,
      id,
      // Among the copies made already, so two get two names.
      name: freeName(track.name.replace(TRAILING_NUMBER, ""), 2, among),
      soloed: false,
      ...(takes ? { takes } : {}),
      // The copy auditions its copy of the take.
      ...(track.audition === undefined
        ? {}
        : { audition: copyOf.get(track.audition) }),
    };
  };

  const duplicate: Tracks["duplicate"] = (asked, origin = {}) => {
    const found = which(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const main = notMain(found.ids, "has no copy");
    if (main) {
      return main;
    }
    const told = toldAs(origin, "duplicate");
    return batch(() => {
      const before = tracks;
      /** Each lane copied, the track's and its take lanes', to its copy's. */
      const copyOf = new Map<string, string>();
      const copies: string[] = [];
      let next = tracks;
      for (const id of outermost(tracks, found.ids)) {
        // A group with its tracks, the copies of them in its copy, after them all.
        const theirs = withTheirs(next, [id]);
        const last = next.findIndex((each) => each.id === theirs.at(-1));
        const copied: Track[] = [];
        for (const each of next.filter((track) => theirs.includes(track.id))) {
          const copy = copyTrack(each, [...next, ...copied], copyOf);
          copied.push(
            each.id === id ? copy : putIn(copy, copyOf.get(each.group ?? ""))
          );
        }
        next = next.toSpliced(last + 1, 0, ...copied);
        copies.push(copied[0]?.id as string);
      }
      replace(next, told);
      // The clips and the automation's points of each lane copied, on the copy's.
      const done = editEach((item) => {
        const lane = copyOf.get(item.lane);
        if (lane === undefined) {
          return [];
        }
        const { id: _, ...rest } = item;
        return [{ item: { ...rest, lane }, type: "add" as const }];
      }, told);
      if (!done.ok) {
        replace(before, { reason: "cancel", source: told.source });
        return done;
      }
      // The copy is the track selected, so another duplicate copies it.
      const [first] = copies;
      if (first !== undefined) {
        selection?.place(selection.get().marker, first, told);
      }
      return { ok: true, tracks: namesOf(copies) };
    });
  };

  /** The clips and the automation's points of the tracks `ids`, their take lanes' too, taken away. */
  const emptied = (
    ids: readonly string[],
    told: { reason: string; source: Source }
  ) => {
    const going = tracks.filter((track) => ids.includes(track.id));
    const gone = new Set([
      ...laneIdsOf(going),
      ...going.flatMap((track) =>
        paramsOf(track).map((each) => automationLaneId(track.id, each.id))
      ),
    ]);
    return editEach(
      (item) =>
        gone.has(item.lane) ? [{ id: item.id, type: "remove" as const }] : [],
      told
    );
  };

  const remove: Tracks["remove"] = (asked, origin = {}) => {
    const found = which(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const main = notMain(found.ids, "stays");
    if (main) {
      return main;
    }
    // A group's tracks go with it.
    const ids = withTheirs(tracks, found.ids);
    if (ids.length >= tracks.length) {
      return refuse("An arrangement keeps one track at least.");
    }
    const told = toldAs(origin, "remove");
    const removed = namesOf(ids);
    return batch(() => {
      const done = emptied(ids, told);
      if (!done.ok) {
        return done;
      }
      replace(
        tracks.filter((track) => !ids.includes(track.id)),
        told
      );
      return { ok: true, removed };
    });
  };

  const group: Tracks["group"] = (asked, name, origin = {}) => {
    const found = which(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const main = notMain(found.ids, "goes in no group");
    if (main) {
      return main;
    }
    if (found.ids.some((id) => trackOf(id)?.kind === "return")) {
      return refuse(
        "A return goes in no group: it plays what every track sends it."
      );
    }
    if (name !== undefined && (typeof name !== "string" || !name.trim())) {
      return refuse(`A group's name is text. ${JSON.stringify(name)} is not.`);
    }
    const wanted =
      typeof name === "string" ? name.trim() : freeName("Group", 1);
    if (nameTaken(wanted)) {
      return refuse(
        `Another track is named ${wanted}: a name is a track's own.`
      );
    }
    const told = toldAs(origin, "group");
    const fresh: Track = { id: freeId("group"), kind: "group", name: wanted };
    const put = namesOf(outermost(tracks, found.ids));
    replace(grouped(tracks, found.ids, fresh), told);
    selection?.place(selection.get().marker, fresh.id, told);
    return { group: wanted, ok: true, tracks: put };
  };

  const ungroup: Tracks["ungroup"] = (asked, origin = {}) => {
    const found = which(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    // The groups named, else the group each track is in.
    const ids = [
      ...new Set(
        found.ids.flatMap((id) => {
          const track = trackOf(id);
          return track?.kind === "group" ? [id] : [track?.group ?? []].flat();
        })
      ),
    ];
    if (ids.length === 0) {
      return refuse(`No group: ${namesOf(found.ids).join(", ")} in none.`);
    }
    const told = toldAs(origin, "ungroup");
    const groups = namesOf(ids);
    const freed = tracks.filter((track) => ids.includes(track.group ?? ""));
    return batch(() => {
      const done = emptied(ids, told);
      if (!done.ok) {
        return done;
      }
      replace(ungrouped(tracks, ids), told);
      const [first] = freed;
      if (first) {
        selection?.place(selection.get().marker, first.id, told);
      }
      return { groups, ok: true, tracks: freed.map((track) => track.name) };
    });
  };

  /** The tracks with `ids` put together at a place from 1, or at a track's, or none when there is no such place. */
  const movedTo = (ids: readonly string[], to: unknown) => {
    const target = typeof to === "number" ? undefined : trackOf(to);
    if (
      !(target || (typeof to === "number" && Number.isInteger(to) && to >= 1))
    ) {
      return;
    }
    return movedToPlace(
      tracks,
      ids,
      target ? tracks.indexOf(target) + 1 : (to as number)
    );
  };

  const move: Tracks["move"] = (asked, to, origin = {}) => {
    const found = which(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const main = notMain(found.ids, "stays after every other");
    if (main) {
      return main;
    }
    const next =
      to === "up" || to === "down"
        ? movedByStep(tracks, found.ids, to === "up" ? -1 : 1)
        : movedTo(found.ids, to);
    if (!next) {
      return refuse(
        `A track goes to a place from 1 to ${tracks.length}, to a track's, "up" or "down", not ${JSON.stringify(to)}.`
      );
    }
    if (next.some((track, index) => track !== tracks[index])) {
      replace(next, toldAs(origin, "move"));
    }
    return {
      ok: true,
      order: tracks.map((track) => track.name),
    };
  };

  const set: Tracks["set"] = (asked, origin = {}) => {
    if (!Array.isArray(asked)) {
      return refuse("A list of tracks is an array.");
    }
    const next = asked.filter(
      (each): each is Track =>
        typeof each?.id === "string" && typeof each.name === "string"
    );
    replace(next, toldAs(origin, "set"));
    return { ok: true };
  };

  const heard: Tracks["heard"] = (id, beforeFader = false) => {
    const track = tracks.find((each) => each.id === id);
    const around = groupsAround(tracks, id);
    const is = (flagged: "muted" | "soloed", ids: readonly string[]) =>
      tracks.some((each) => each[flagged] && ids.includes(each.id));
    if (!track || (!beforeFader && is("muted", [id, ...around]))) {
      return false;
    }
    if (track.kind === "main") {
      return true;
    }
    // A return plays what the soloed tracks send it: another's solo leaves it heard. A group soloed lets its tracks be heard, and a track soloed its groups.
    return (
      track.kind === "return" ||
      !tracks.some((each) => each.soloed) ||
      is("soloed", [id, ...around, ...tracksIn(tracks, id)])
    );
  };

  const fold: Tracks["fold"] = (asked, folded, origin = {}) =>
    flag("folded", asked, folded, false, origin);
  /** A track's parameter, by its id or its name. */
  const parameterOf = (track: Track, asked: unknown) => {
    const wanted = String(asked).trim().toLowerCase();
    return paramsOf(track).find(
      (each) => each.id === asked || each.label.toLowerCase() === wanted
    );
  };

  const value: Tracks["value"] = (asked, parameter) => {
    const track = trackOf(asked);
    const descriptor = track ? parameterOf(track, parameter) : undefined;
    if (!(track && descriptor)) {
      return;
    }
    return track.values?.[descriptor.id] ?? defaultNumber(descriptor);
  };

  /** A track whose automation lanes are all of parameters it has: a device gone, its lanes are too. */
  const withoutGone = (track: Track): Track => {
    const has = new Set(paramsOf(track).map((each) => each.id));
    const listed = track.automation?.filter((id) => has.has(id));
    return listed === undefined || listed.length === track.automation?.length
      ? track
      : {
          ...track,
          automation: listed,
          ...(listed.length === 0 ? { automationShown: false } : {}),
        };
  };

  const setDevices: Tracks["setDevices"] = (asked, devices, origin = {}) => {
    const track = trackOf(asked);
    if (!track) {
      return noTrack(asked);
    }
    // The main track is made with its first device.
    if (track === NEW_MAIN) {
      replace([...tracks, { ...NEW_MAIN, devices }], toldAs(origin, "devices"));
      return { ok: true, track: track.name };
    }
    if (track.devices === devices) {
      return { ok: true, track: track.name };
    }
    const told = toldAs(origin, "devices");
    const next = withoutGone({ ...track, devices });
    // The lines of a device taken off go with it, in the same step.
    const left = new Set(paramsOf(next).map((each) => each.id));
    const gone = new Set(
      paramsOf(track)
        .filter((each) => !left.has(each.id))
        .map((each) => automationLaneId(track.id, each.id))
    );
    const put = () =>
      replace(
        tracks.map((each) => (each.id === track.id ? next : each)),
        told
      );
    if (!automation?.get().some((point) => gone.has(point.lane))) {
      put();
      return { ok: true, track: track.name };
    }
    return batch(() => {
      const done = automation.edit(
        automation
          .get()
          .filter((point) => gone.has(point.lane))
          .map((point) => ({ id: point.id, type: "remove" as const })),
        told
      );
      if (!done.ok) {
        return done;
      }
      put();
      return { ok: true, track: track.name };
    });
  };

  const setValue: Tracks["setValue"] = (
    asked,
    parameter,
    wanted,
    origin = {}
  ) => {
    const track = trackOf(asked);
    if (!track) {
      return noTrack(asked);
    }
    const descriptor = parameterOf(track, parameter);
    if (!descriptor) {
      return refuse(
        `${track.name} has no parameter ${JSON.stringify(parameter)}: it has ${paramsOf(
          track
        )
          .map((each) => each.label)
          .join(", ")}.`
      );
    }
    const number = numberOfAsked(descriptor, wanted);
    if (number === undefined) {
      return refuse(
        `${descriptor.label} takes a value of its range. ${JSON.stringify(wanted)} is not one.`
      );
    }
    if (ofDevice(descriptor.id)) {
      // A device's parameter stands where its device has it.
      const values = new Map([
        [descriptor.id, valueOfNumber(descriptor, number)],
      ]);
      const devices = (track.devices ?? []).map((each) =>
        withValues(each, values)
      );
      if (devices.some((each, index) => each !== track.devices?.[index])) {
        setDevices(track.id, devices, toldAs(origin, "value"));
      }
    } else if (track.values?.[descriptor.id] !== number) {
      replace(
        tracks.map((each) =>
          each.id === track.id
            ? { ...each, values: { ...each.values, [descriptor.id]: number } }
            : each
        ),
        toldAs(origin, "value")
      );
    }
    return {
      ok: true,
      track: track.name,
      [descriptor.id]: textOfNumber(descriptor, number),
    };
  };

  /** Where a track's parameters stand, as an agent reads them (`"-6.0 dB"`), for a track that has any. */
  const valuesRead = (track: Track) => {
    // Its devices' are read with their chain.
    const parameters = paramsOf(track).filter((each) => !ofDevice(each.id));
    return parameters.length === 0
      ? {}
      : {
          values: Object.fromEntries(
            parameters.map((each) => [
              each.label,
              textOfNumber(
                each,
                track.values?.[each.id] ?? defaultNumber(each)
              ),
            ])
          ),
        };
  };

  const mute: Tracks["mute"] = (asked, on, origin = {}) =>
    flag("muted", asked, on, false, origin);
  const solo: Tracks["solo"] = (asked, on, also = false, origin = {}) =>
    flag("soloed", asked, on, exclusive && !also, origin);
  /** Arms the tracks that record, an audio or a MIDI one: a return or a group takes no clip. */
  const arm: Tracks["arm"] = (asked, on, also = false, origin = {}) => {
    const found = which(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const ids = found.ids.filter((id) => records(trackOf(id)));
    return ids.length > 0
      ? flag("armed", ids, on, exclusive && !also, origin)
      : refuse(
          "A return or a group records nothing: arm an audio or a MIDI track."
        );
  };

  const preFader: Tracks["preFader"] = (asked, on, origin = {}) => {
    const found = which(asked);
    if ("error" in found) {
      return refuse(found.error);
    }
    const ids = found.ids.filter((id) => trackOf(id)?.kind === "return");
    return ids.length > 0
      ? flag("preFader", ids, on, false, origin)
      : refuse(
          "Only a return takes what it is sent before the fader: name a return track."
        );
  };

  const all = () => tracks.map((track) => track.id);

  return {
    add,
    agent: {
      actions: [
        "add",
        "duplicate",
        "group",
        "ungroup",
        "remove",
        "rename",
        "move",
        "color",
        "resize",
        "fit",
        "fold",
        "unfold",
        "mute",
        "solo",
        "arm",
        "preFader",
        "setValue",
      ],
      call: (action, args, origin) => {
        switch (action) {
          case "add":
            return add(args[0], args[1], origin, args[2]);
          case "duplicate":
            return duplicate(args[0], origin);
          case "group":
            return group(args[0], args[1], origin);
          case "ungroup":
            return ungroup(args[0], origin);
          case "remove":
            return remove(args[0], origin);
          case "rename":
            return rename(args[0], args[1], origin);
          case "move":
            return move(args[0], args[1], origin);
          case "color":
            return color(args[0], args[1], origin);
          case "resize":
            return resize(args[0], args[1], origin);
          case "fit":
            return fitAll(args[0] as boolean | undefined, origin);
          case "fold":
            return fold(args[0] ?? all(), true, origin);
          case "unfold":
            return fold(args[0] ?? all(), false, origin);
          case "mute":
            return mute(args[0], args[1] as boolean | undefined, origin);
          case "preFader":
            return preFader(args[0], args[1] as boolean | undefined, origin);
          case "setValue":
            return setValue(args[0], args[1], args[2], origin);
          case "solo":
            return solo(
              args[0],
              args[1] as boolean | undefined,
              args[2] === true,
              origin
            );
          default:
            return arm(
              args[0],
              args[1] as boolean | undefined,
              args[2] === true,
              origin
            );
        }
      },
      component: "tracks",
      read: () => ({
        colors: [...CLIP_COLORS, "none", "a hex such as #3e63dd"],
        heights: `${TRACK_HEIGHT.min} to ${TRACK_HEIGHT.max} px, by ${TRACK_HEIGHT.step}, or "auto", a share of the room`,
        tracks: tracks.map((track) => ({
          armed: track.armed === true,
          color: track.color ?? "none",
          folded: track.folded === true,
          ...(track.group === undefined
            ? {}
            : { group: trackOf(track.group)?.name }),
          heard: heard(track.id),
          height: track.height ?? "auto",
          kind: track.kind ?? "audio",
          muted: track.muted === true,
          name: track.name,
          ...(track.kind === "return"
            ? { preFader: track.preFader === true }
            : {}),
          soloed: track.soloed === true,
          ...valuesRead(track),
        })),
      }),
    },
    arm,
    batch,
    begin,
    cancel,
    color,
    confirm: options.confirm,
    duplicate,
    end,
    fit: fitAll,
    fold,
    get: () => tracks,
    group,
    heard,
    id: options.id ?? "tracks",
    kindOf: (lane) => {
      const owned = laneOf(lane);
      return owned ? (owned.track.kind ?? "audio") : undefined;
    },
    label: options.label ?? "Tracks",
    laneOf,
    move,
    mute,
    parameterGroups: (track) => groupsOf(track, describe),
    parameters: (track) => paramsOf(track),
    preFader,
    remove,
    rename,
    resize,
    selected,
    set,
    setDevices,
    setValue,
    solo,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    trackOf,
    ungroup,
    value,
  };
}