import type { ParameterDescriptor } from "@/lib/engine/device";
import type { Item } from "../sequence";
import { automationLaneId, type Track, type Tracks } from "../tracks";
import type { Automation } from "./index";
import { numberAt } from "./line";

/** A parameter its automation moves: its lane, and the points of its line. */
export interface MovedParameter {
  lane: string;
  parameter: ParameterDescriptor;
  points: readonly Item[];
}

/** The parameters of a track that a line or a hand moves: the others play where they are set. */
export const movedIn = (
  track: Track,
  models: {
    automation: Pick<Automation, "held" | "points">;
    tracks: Pick<Tracks, "parameters">;
  }
): MovedParameter[] =>
  models.tracks.parameters(track).flatMap((parameter) => {
    const lane = automationLaneId(track.id, parameter.id);
    const points = models.automation.points(lane);
    return points.length > 0 || models.automation.held(lane) !== undefined
      ? [{ lane, parameter, points }]
      : [];
  });

/**
 * What the automation plays now, parameter by parameter, as a source: what a
 * mixer's faders and a device's knobs follow while their lines move them.
 */
export interface Played {
  /** What a track's parameter plays now, as a point holds it: a value played by hand, else where its line stands; none for one that nothing moves, which plays where it is set. */
  get: (track: string, parameter: string) => number | undefined;
  /** Hears each change of what plays, a frame at most, while the position moves or the automation changes. */
  subscribe: (listener: () => void) => () => void;
}

/** Whether two sets of values say the same. */
const same = (a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>) =>
  a.size === b.size && [...a].every(([lane, value]) => b.get(lane) === value);

/**
 * Follows what the automation of `tracks` plays at `position`, the
 * transport's (`positionSourceOf(transport)`), while something listens: one
 * reading a frame for every control, and only the lanes a line or a hand
 * moves are read.
 */
export function createPlayed(models: {
  automation: Pick<Automation, "held" | "points" | "subscribe">;
  /** Where the transport is, in beats, told each frame while it plays. */
  position: {
    getSnapshot: () => number;
    subscribe: (listener: () => void) => () => void;
  };
  tracks: Pick<Tracks, "get" | "parameters" | "subscribe">;
}): Played {
  const { automation, position, tracks } = models;
  const listeners = new Set<() => void>();
  let values: ReadonlyMap<string, number> = new Map();
  let stops: (() => void)[] = [];

  // The lanes a line or a hand moves: worked out again once the automation or the tracks change.
  let moved: readonly MovedParameter[] | undefined;
  const playing = ({ lane, parameter, points }: MovedParameter) =>
    automation.held(lane) ??
    numberAt(points, position.getSnapshot(), parameter);

  const read = () => {
    moved ??= tracks.get().flatMap((track) => movedIn(track, models));
    const next = new Map(moved.map((each) => [each.lane, playing(each)]));
    if (same(next, values)) {
      return false;
    }
    values = next;
    return true;
  };
  const look = () => {
    if (read()) {
      for (const listener of listeners) {
        listener();
      }
    }
  };
  const changed = () => {
    moved = undefined;
    look();
  };

  return {
    get: (id, parameter) => {
      const lane = automationLaneId(id, parameter);
      if (stops.length > 0) {
        return values.get(lane);
      }
      // Nothing follows it yet: read as it is asked.
      const track = tracks.get().find((each) => each.id === id);
      const one =
        track && movedIn(track, models).find((each) => each.lane === lane);
      return one && playing(one);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      if (stops.length === 0) {
        moved = undefined;
        read();
        stops = [
          automation.subscribe(changed),
          tracks.subscribe(changed),
          position.subscribe(look),
        ];
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          for (const stop of stops) {
            stop();
          }
          stops = [];
        }
      };
    },
  };
}