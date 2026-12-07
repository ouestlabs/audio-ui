import type { ParameterDescriptor } from "@/lib/engine/device";
import {
  closedLine,
  copiedLines,
  lineEdits,
  openedLine,
  pastedLine,
} from "@/models/automation/shift";
import type { Clipboard, Copied } from "@/models/clipboard";
import { tracksFor } from "@/models/clipboard";
import type { Markers } from "@/models/markers";
import type { Meter, MeterValue } from "@/models/meter";
import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";
import type { Selection } from "@/models/selection";
import type { Edit, Item, Sequence, Wanted } from "@/models/sequence";
import { beatsLong, LENGTH_TAKES, POSITION_TAKES } from "@/models/time";
import type { LoopEdges, Transport } from "@/models/transport";

import {
  closedClips,
  closedLoop,
  closedMeter,
  closedPlaces,
  copiedClips,
  copiedMeter,
  copiedPlaces,
  openedClips,
  openedLoop,
  openedMeter,
  openedPlaces,
  pastedClips,
  pastedMeter,
} from "./shift";

/** What a time command is: each acts upon every track. */
export type TimeCommand =
  | "copy"
  | "cut"
  | "duplicate"
  | "insert"
  | "paste"
  | "remove";

export interface TimeCommands {
  readonly agent: AgentFace;
  /** The commands that can run now: most need time or clips selected, paste a copy. */
  available: () => readonly TimeCommand[];
  readonly confirm?: string;
  /** Copies the time selected, or between two places, through every track, with its markers and meter changes. */
  copy: (
    from?: unknown,
    to?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Copies the time selected and takes it out: what follows comes earlier. */
  cut: (from?: unknown, to?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Puts a copy of the time selected right after it: what follows comes later. */
  duplicate: (
    from?: unknown,
    to?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  readonly id: string;
  /** Opens silence: as long as the time selected and before it, else a bar at the insert marker; or as long and where it is told. */
  insert: (
    length?: unknown,
    at?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  readonly label: string;
  /** Opens the copy's time where the selection starts, or at a place, and puts the copy in it. */
  paste: (at?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Takes the time selected out, through every track: what follows comes earlier. */
  remove: (
    from?: unknown,
    to?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/** Two places closer than this are one, in beats. */
const NEAR = 1e-6;
/** Lengths an agent gives are in quarter notes, as every length of the arrangement is. */
const QUARTERS = { beatUnit: 4, beatsPerBar: 4 };

const refuse = (error: string) => ({ error, ok: false as const });

/** What an arrangement becomes once a time command acts. */
interface Reshaped {
  clips: Wanted[];
  loop: LoopEdges;
  markers: ReturnType<Markers["get"]>;
  meter: MeterValue;
  /** The markers a copy brings, at their places. */
  pasted?: readonly { at: number; name: string }[];
  /** Each automation lane's line once the command acts. */
  points?: (
    line: readonly Item[],
    parameter: ParameterDescriptor,
    lane: string
  ) => Wanted[];
}

/** The edits that take `items` to `wanted`, every field compared: what is gone removed, what has no id added. */
function editsTo(items: readonly Item[], wanted: readonly Wanted[]): Edit[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const kept = new Set<string>();
  const edits: Edit[] = [];
  for (const each of wanted) {
    const item = each.id === undefined ? undefined : byId.get(each.id);
    if (!item) {
      edits.push({ item: each, type: "add" });
      continue;
    }
    kept.add(item.id);
    const keys = new Set([...Object.keys(item), ...Object.keys(each)]);
    keys.delete("id");
    const wantedOf = each as Partial<Item>;
    const fields = Object.fromEntries(
      [...(keys as Set<keyof Item>)]
        .filter((key) => item[key] !== wantedOf[key])
        .map((key) => [key, wantedOf[key]])
    ) as Partial<Item>;
    if (Object.keys(fields).length > 0) {
      edits.push({ fields, id: item.id, type: "set" });
    }
  }
  for (const id of byId.keys()) {
    if (!kept.has(id)) {
      edits.push({ id, type: "remove" });
    }
  }
  return edits;
}

/**
 * The time commands of an arrangement, with no framework and no DOM: insert
 * silence, and cut, copy, paste, duplicate and delete time, through every
 * track. What follows moves with the time, the clips cut at its edges, the
 * markers, the signature and tempo changes, the automation's points and the
 * loop with them, and the arrangement grows or shrinks by as much: time
 * opened holds the value each automation line had there, time taken out
 * leaves a point at each of its edges. Each is one step of undo given a
 * history's `batch`; a guard that refuses the clips' change leaves the rest
 * as it was. A person's keys and an agent ask the same.
 */
export function createTimeCommands(options: {
  /** Makes the commits of a command one step of undo: a history's `batch`. */
  batch?: <T>(change: () => T) => T;
  clipboard: Clipboard;
  confirm?: string;
  id?: string;
  label?: string;
  markers: Markers;
  meter: Meter;
  /** The automation's points: a lane per parameter of each track. */
  points?: Sequence;
  selection: Selection;
  sequence: Sequence;
  transport: Pick<Transport, "moveLoop" | "state">;
}): TimeCommands {
  const { clipboard, markers, meter, points, selection, sequence, transport } =
    options;
  const { nameOf } = meter;
  const batch = options.batch ?? (<T>(change: () => T) => change());
  // Every lane, a hidden take lane's too: its clips move with the time, and are copied with it.
  const lanes = () => sequence.lanes({ hidden: true }).map((lane) => lane.id);
  const bpm = () => transport.state().bpm;
  const loopEdges = (): LoopEdges => {
    const { end, start } = transport.state().loop;
    return { end, start };
  };
  /** Each change a command makes says the command, and who asked. */
  const toldAs = (origin: ChangeOrigin, reason: TimeCommand) => ({
    reason,
    source: origin.source ?? ("programmatic" as Source),
  });
  const span = (from: number, to: number) => `${nameOf(from)} to ${nameOf(to)}`;

  /** A place inside the arrangement, its end included: the one asked for, else where the selection starts. */
  const placeOf = (asked: unknown): number | ReturnType<typeof refuse> => {
    const at =
      asked === undefined
        ? (selection.span()?.[0] ?? selection.get().marker)
        : meter.parse(asked);
    return at !== undefined && at <= meter.length() + NEAR
      ? at
      : refuse(
          `${POSITION_TAKES} ${JSON.stringify(asked)} is not one inside the arrangement, which ends at ${nameOf(meter.length())}.`
        );
  };

  /** The stretch asked for: between two places, else what is selected. */
  const stretchOf = (
    from: unknown,
    to: unknown
  ): ReturnType<typeof refuse> | { from: number; to: number } => {
    if (from === undefined && to === undefined) {
      const selected = selection.span();
      return selected
        ? { from: selected[0], to: selected[1] }
        : refuse(
            "Nothing is selected: select time or clips, or give two places."
          );
    }
    const start = meter.parse(from);
    const end = meter.parse(to);
    if (start === undefined || end === undefined) {
      return refuse(
        `${POSITION_TAKES} ${JSON.stringify(start === undefined ? from : to)} is not.`
      );
    }
    if (end > meter.length() + NEAR) {
      return refuse(
        `The arrangement ends at ${nameOf(meter.length())}, before ${nameOf(end)}.`
      );
    }
    return end - start > NEAR
      ? { from: start, to: end }
      : refuse(
          `The end, ${nameOf(end)}, must come after the start, ${nameOf(start)}.`
        );
  };

  /** A copy of the time from `from` to `to`, through every track. */
  const copyOf = (from: number, to: number): Copied => ({
    clips: copiedClips(sequence.get(), from, to, lanes()),
    length: to - from,
    markers: copiedPlaces(markers.get(), from, to).map(({ at, name }) => ({
      at,
      name,
    })),
    ...copiedMeter(meter.get(), from, to, bpm()),
    ...(points
      ? {
          points: copiedLines(
            points.get(),
            points.lanes({ hidden: true }),
            from,
            to
          ),
        }
      : {}),
    time: true,
    tracks: lanes(),
  });

  /** Puts the automation's points where `next` has them, held as a gesture until the clips are: the points to end or cancel, or what refused them. */
  const movePoints = (
    next: Reshaped,
    origin: Required<ChangeOrigin>
  ): { moving?: Sequence; refusal?: ModelCallResult } => {
    const lines =
      points && next.points
        ? lineEdits(points.get(), points.lanes({ hidden: true }), next.points)
        : [];
    if (!points || lines.length === 0) {
      return {};
    }
    points.begin(origin);
    const moved = points.edit(lines, origin);
    if (moved.ok) {
      return { moving: points };
    }
    points.cancel();
    return { refusal: moved };
  };

  /**
   * Makes the arrangement `next` as one step: a longer one first, so its
   * clips fit; then the automation's points, held until the clips are; then
   * the clips, which a guard may refuse, nothing else changed then; then the
   * meter, the markers and the loop.
   */
  const reshape = (
    next: Reshaped,
    origin: Required<ChangeOrigin>
  ): ModelCallResult =>
    batch(() => {
      const was = meter.get();
      if (next.meter.length > was.length) {
        meter.set({ ...was, length: next.meter.length }, origin);
      }
      const { moving, refusal } = movePoints(next, origin);
      const refused = (failed: ModelCallResult) => {
        moving?.cancel();
        if (meter.get() !== was) {
          meter.set(was, { ...origin, reason: "cancel" });
        }
        return failed;
      };
      if (refusal) {
        return refused(refusal);
      }
      const result = sequence.edit(editsTo(sequence.get(), next.clips), origin);
      if (!result.ok) {
        return refused(result);
      }
      moving?.end();
      meter.set(next.meter, origin);
      markers.set(next.markers, origin);
      for (const each of next.pasted ?? []) {
        markers.add(each.name, each.at, origin);
      }
      transport.moveLoop(next.loop.start, next.loop.end, origin);
      return { end: nameOf(meter.length()), ok: true as const };
    });

  /** Opens a copy's time at `at` and puts the copy in it. */
  const open = (copied: Copied, at: number, origin: Required<ChangeOrigin>) => {
    const { length } = copied;
    const result = reshape(
      {
        clips: [
          ...openedClips(sequence.get(), at, length),
          ...pastedClips(
            copied.clips,
            at,
            tracksFor(copied, lanes(), selection.get().tracks[0])
          ),
        ],
        loop: openedLoop(loopEdges(), at, length),
        markers: openedPlaces(markers.get(), at, length),
        meter: pastedMeter(meter.get(), at, copied, bpm()),
        pasted: copied.markers.map((each) => ({
          at: each.at + at,
          name: each.name,
        })),
        points: (line, parameter, lane) =>
          pastedLine(
            line,
            at,
            length,
            copied.points?.filter((point) => point.lane === lane) ?? [],
            parameter,
            lane
          ),
      },
      origin
    );
    if (result.ok) {
      selection.select(at, at + length, undefined, origin);
    }
    return result.ok ? { ...result, pasted: span(at, at + length) } : result;
  };

  /** Takes the time from `from` to `to` out. */
  const take = (
    from: number,
    to: number,
    origin: Required<ChangeOrigin>
  ): ModelCallResult => {
    const length = meter.length() - (to - from);
    if (length < NEAR) {
      return refuse(
        "That is the whole arrangement: take less of it out, or remove its clips."
      );
    }
    const result = reshape(
      {
        clips: closedClips(sequence.get(), from, to),
        loop: closedLoop(loopEdges(), from, to, length),
        markers: closedPlaces(markers.get(), from, to),
        meter: closedMeter(meter.get(), from, to, bpm()),
        points: (line, parameter, lane) =>
          closedLine(line, from, to, parameter, lane),
      },
      origin
    );
    if (result.ok) {
      selection.place(from, undefined, origin);
    }
    return result.ok ? { ...result, removed: span(from, to) } : result;
  };

  /** How long an insert at `at` is: as asked, else the time selected, else the bar it opens in. */
  const insertedLength = (asked: unknown, at: number) => {
    if (asked !== undefined) {
      return beatsLong(asked, QUARTERS);
    }
    const selected = selection.span();
    if (selected) {
      return selected[1] - selected[0];
    }
    // A change at `at` moves on: the bar opened is the one before it.
    const { signatures } = meter.get();
    return meter.barLengthAt(
      signatures.findLast((each) => each.at < at - NEAR)?.at ?? 0
    );
  };

  const insert: TimeCommands["insert"] = (length, at, origin = {}) => {
    const place = placeOf(at);
    if (typeof place !== "number") {
      return place;
    }
    const long = insertedLength(length, place);
    if (long === undefined) {
      return refuse(`${LENGTH_TAKES} ${JSON.stringify(length)} is not.`);
    }
    const told = toldAs(origin, "insert");
    const result = reshape(
      {
        clips: openedClips(sequence.get(), place, long),
        loop: openedLoop(loopEdges(), place, long),
        markers: openedPlaces(markers.get(), place, long),
        meter: openedMeter(meter.get(), place, long),
        points: (line, parameter, lane) =>
          openedLine(line, place, long, parameter, lane),
      },
      told
    );
    if (result.ok) {
      selection.select(place, place + long, undefined, told);
    }
    return result.ok
      ? { ...result, inserted: span(place, place + long) }
      : result;
  };

  const copy: TimeCommands["copy"] = (from, to, origin = {}) => {
    const stretch = stretchOf(from, to);
    if ("error" in stretch) {
      return stretch;
    }
    clipboard.put(copyOf(stretch.from, stretch.to), toldAs(origin, "copy"));
    return { copied: span(stretch.from, stretch.to), ok: true };
  };

  const cut: TimeCommands["cut"] = (from, to, origin = {}) => {
    const stretch = stretchOf(from, to);
    if ("error" in stretch) {
      return stretch;
    }
    const copied = copyOf(stretch.from, stretch.to);
    const told = toldAs(origin, "cut");
    const result = take(stretch.from, stretch.to, told);
    if (result.ok) {
      clipboard.put(copied, told);
    }
    return result;
  };

  const remove: TimeCommands["remove"] = (from, to, origin = {}) => {
    const stretch = stretchOf(from, to);
    return "error" in stretch
      ? stretch
      : take(stretch.from, stretch.to, toldAs(origin, "remove"));
  };

  const paste: TimeCommands["paste"] = (at, origin = {}) => {
    const copied = clipboard.get();
    if (!copied) {
      return refuse("Nothing is copied: copy time or clips first.");
    }
    const place = placeOf(at);
    return typeof place === "number"
      ? open(copied, place, toldAs(origin, "paste"))
      : place;
  };

  const duplicate: TimeCommands["duplicate"] = (from, to, origin = {}) => {
    const stretch = stretchOf(from, to);
    return "error" in stretch
      ? stretch
      : open(
          copyOf(stretch.from, stretch.to),
          stretch.to,
          toldAs(origin, "duplicate")
        );
  };

  const available: TimeCommands["available"] = () => {
    const selected = selection.span();
    const whole =
      selected !== null && meter.length() - (selected[1] - selected[0]) < NEAR;
    return [
      "insert",
      ...(selected ? (["copy", "duplicate"] as const) : []),
      ...(selected && !whole ? (["cut", "remove"] as const) : []),
      ...(clipboard.get() ? (["paste"] as const) : []),
    ];
  };

  return {
    agent: {
      actions: ["insert", "copy", "cut", "paste", "duplicate", "remove"],
      call: (action, args, origin) => {
        switch (action) {
          case "insert":
            return insert(args[0], args[1], origin);
          case "copy":
            return copy(args[0], args[1], origin);
          case "cut":
            return cut(args[0], args[1], origin);
          case "paste":
            return paste(args[0], origin);
          case "duplicate":
            return duplicate(args[0], args[1], origin);
          default:
            return remove(args[0], args[1], origin);
        }
      },
      component: "time",
      read: () => {
        const selected = selection.span();
        return {
          available: available(),
          end: nameOf(meter.length()),
          selected: selected ? span(selected[0], selected[1]) : null,
        };
      },
    },
    available,
    confirm: options.confirm,
    copy,
    cut,
    duplicate,
    id: options.id ?? "time",
    insert,
    label: options.label ?? "Time",
    paste,
    remove,
    // What it reads: the selection, the clips selected, the copy and the arrangement's end.
    subscribe: (listener) => {
      const offs = [selection, sequence, clipboard, meter].map((each) =>
        each.subscribe(listener)
      );
      return () => {
        for (const off of offs) {
          off();
        }
      };
    },
  };
}
