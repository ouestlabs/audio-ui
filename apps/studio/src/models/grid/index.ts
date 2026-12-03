import {
  adjacentDivision,
  divisionAt,
  type FixedGridDivision,
  GRID_DIVISIONS,
  type GridDivision,
} from "@/lib/engine/time";
import type { AxisGrid, TimeAxis } from "@/models/axis";
import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";

/** A division as a person reads it: `"4-bars"` is 4 bars. */
export const divisionName = (division: string) => division.replace("-", " ");

/** What a grid can be, coarsest first once it is fixed. */
export const DIVISIONS: readonly GridDivision[] = [
  "adaptive",
  ...GRID_DIVISIONS.map((entry) => entry.id),
];

export interface GridModel {
  readonly agent: AgentFace;
  get: () => AxisGrid;
  readonly id: string;

  readonly label: string;
  /** Half the step, fixed: one that followed the zoom stays where it was. */
  narrower: (origin?: ChangeOrigin) => ModelCallResult;
  /** Follows the zoom (`"adaptive"`), or divides by a fixed value: `"1/8"`, `"2 bars"`. */
  set: (division: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Holds drags to the grid, or leaves them free; none given, the other one. */
  snap: (on?: boolean, origin?: ChangeOrigin) => ModelCallResult;
  /** The step now, as a person reads it: `"1/8"`, `"1/8 T"` in triplets, `"1 bar"`. */
  stepName: () => string;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** Three in the time of two, or back; none given, the other one. */
  triplets: (on?: boolean, origin?: ChangeOrigin) => ModelCallResult;
  /** Twice the step, fixed. */
  wider: (origin?: ChangeOrigin) => ModelCallResult;
}

/** 60 BPM: the engine's seconds are beats. */
const BEATS = { beatsPerBar: 4, beatUnit: 4, bpm: 60 };

/**
 * The grid of a time axis as a person and an agent set it, with no framework
 * and no DOM: following the zoom or fixed, in triplets, on or off. Every lane
 * drawn over the axis and every drag on it follow.
 */
export function createGrid(
  axis: TimeAxis,
  options: { id?: string; label?: string } = {}
): GridModel {
  const listeners = new Set<(change: ModelChange) => void>();

  const fixedNow = (): FixedGridDivision => {
    const { division, triplet } = axis.grid();
    return division === "adaptive"
      ? divisionAt(axis.state().grid * (triplet ? 1.5 : 1), BEATS)
      : division;
  };
  const stepName = () =>
    `${divisionName(fixedNow())}${axis.grid().triplet ? " T" : ""}`;
  const read = () => {
    const { division, snap, triplet } = axis.grid();
    return {
      division: divisionName(division),
      snap,
      step: stepName(),
      triplets: triplet,
    };
  };

  const put = (
    next: Partial<AxisGrid>,
    origin: ChangeOrigin,
    reason: string
  ): ModelCallResult => {
    const previous = axis.grid();
    axis.gridTo(next);
    const change = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      value: axis.grid(),
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
      listener({ ...change, type: "commit" });
    }
    return { ok: true, ...read() };
  };

  const set: GridModel["set"] = (asked, origin = {}) => {
    const wanted = String(asked).trim().toLowerCase().replace(" ", "-");
    const division = DIVISIONS.find((each) => each === wanted);
    return division
      ? put({ division }, origin, "set")
      : {
          error: `A grid is one of ${DIVISIONS.map(divisionName).join(", ")}. ${JSON.stringify(asked)} is not.`,
          ok: false,
        };
  };
  const beside = (
    direction: -1 | 1,
    origin: ChangeOrigin,
    reason: string
  ): ModelCallResult => {
    const now = fixedNow();
    const next = adjacentDivision(now, direction);
    return next === now
      ? {
          error: `The grid is as ${reason === "narrower" ? "narrow" : "wide"} as it goes: ${divisionName(now)}.`,
          ok: false,
        }
      : put({ division: next }, origin, reason);
  };
  const narrower: GridModel["narrower"] = (origin = {}) =>
    beside(1, origin, "narrower");
  const wider: GridModel["wider"] = (origin = {}) =>
    beside(-1, origin, "wider");
  const triplets: GridModel["triplets"] = (on, origin = {}) =>
    put({ triplet: on ?? !axis.grid().triplet }, origin, "triplets");
  const snap: GridModel["snap"] = (on, origin = {}) =>
    put({ snap: on ?? !axis.grid().snap }, origin, "snap");
  const switchOf = (asked: unknown) =>
    typeof asked === "boolean" ? asked : undefined;

  return {
    agent: {
      actions: ["set", "narrower", "wider", "triplets", "snap"],
      call: (action, args, origin) => {
        switch (action) {
          case "set":
            return set(args[0], origin);
          case "narrower":
            return narrower(origin);
          case "wider":
            return wider(origin);
          case "triplets":
            return triplets(switchOf(args[0]), origin);
          default:
            return snap(switchOf(args[0]), origin);
        }
      },
      component: "grid",
      read,
    },
    get: axis.grid,
    id: options.id ?? "grid",
    label: options.label ?? "Grid",
    narrower,
    set,
    snap,
    stepName,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    triplets,
    wider,
  };
}
