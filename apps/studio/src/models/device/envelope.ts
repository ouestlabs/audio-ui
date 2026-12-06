import { clamp, valueAt } from "@ui-sdk/core/number";
import {
  type Breakpoint,
  curveForMidpoint,
} from "@/components/audio-ui/envelope/core/geometry";
import type { NumberParameter } from "@/lib/engine/device";
import { viewStep } from "@/models/gesture";
import type { ModelHistory } from "@/models/history";
import type { Source } from "@/models/model";
import {
  numberScaleOf,
  type Parameter,
  positionOf,
  valueAtPosition,
} from "@/models/parameter";

/** A stage of an envelope that lasts a time: its parameter, the seconds a value of it lasts, longer as the value grows, and how it heads for its level. */
export interface TimedStage {
  /**
   * Its shape: an exponential heading for its level, as many time constants
   * long as this, 4 for one within 2% of it by its end, as an engine's
   * `setTargetAtTime` plays it. Without it, a straight line.
   */
  constants?: number;
  parameter: Parameter;
  seconds: (value: number) => number;
}

/** An envelope's attack, decay, sustain and release: three times and a level. */
export interface EnvelopeStages {
  attack: TimedStage;
  decay: TimedStage;
  release: TimedStage;
  /** The level held while a key is, from 0 to 1 along its travel. */
  sustain: Parameter;
}

type Stage = keyof EnvelopeStages;
type Values = Record<Stage, number>;

/** What a person changes of an envelope: its points, the one that moved, and who moved it and why. */
export interface EnvelopeChange {
  index?: number;
  reason: string;
  source?: Source;
}

/** An envelope's four parameters drawn as the points of an Envelope, and moved by them. */
export interface DeviceEnvelope {
  /**
   * A step of a person's change to the points, as an Envelope reports it: the
   * parameters of the point that moved set to what the points stand for, as
   * one gesture, or the gesture given up (reason `"cancel"`). A bend is
   * refused, the curves being the engine's. Says whether the view keeps it.
   */
  change: (points: readonly Breakpoint[], details: EnvelopeChange) => boolean;
  /** What the point at `index` reads, its parameters' values: "Decay 173 ms, sustain 70%". */
  describe: (index: number) => string;
  /** Ends a person's change: the parameters it moved commit, one step of `history`. */
  end: (history?: Pick<ModelHistory, "batch">) => void;
  /** The name of the point at `index`, as its handle is read, apart from the knobs of its parameters: "Attack point", "Decay and sustain point", "Release and sustain point". */
  label: (index: number) => string;
  /** For an Envelope's `movePoint`: the points with the one at `index` moved to `to`, its parameters on their steps, the ones after it along. Null for a point with no handle. */
  move: (
    points: Breakpoint[],
    index: number,
    to: { x: number; y: number }
  ) => Breakpoint[] | null;
  /** What the envelope is named, from its parameters: "Attack, decay, sustain and release". */
  readonly name: string;
  /** The four parameters: the attack, the decay, the sustain and the release. */
  readonly parameters: readonly Parameter[];
  /** The points, from the parameters as they stand, the same list while they stay. */
  points: () => Breakpoint[];
  /** Calls `listener` as any of the four changes; returns how to stop. */
  subscribe: (listener: () => void) => () => void;
}

/** What each handle sets, by the index of its point: the attack's peak, the decay's end and the release's start. The first point and the last are fixed. */
const SET_BY: Readonly<Record<number, readonly Stage[]>> = {
  1: ["attack"],
  2: ["decay", "sustain"],
  3: ["release", "sustain"],
};
/** The least share of the width the sustain keeps, with the three times at their longest. */
const LEAST_SUSTAIN = 0.1;
/** The width of a stage at the longest time: the three of them leave the sustain its least. */
const STAGE_WIDTH = (1 - LEAST_SUSTAIN) / 3;
/** How many times the search for a time halves a stage's travel: far finer than a step. */
const HALVINGS = 40;

/** The Envelope's curve that draws an exponential `constants` time constants long: its midpoint where that one stands halfway through its time. A rise of 1 is never flat. */
const curveOf = (constants: number) =>
  curveForMidpoint(
    { x: 0, y: 0 },
    { x: 1, y: 1 },
    1 / (1 + Math.exp(-constants / 2))
  ) ?? 0;

/**
 * An envelope's attack, decay, sustain and release drawn as five points: the
 * start, the attack's peak, the decay's end at the sustain's level, the
 * release's start at that level and the end, the first and the last fixed.
 * Each time is as wide as it lasts on one log scale, from the shortest time a
 * stage takes to the longest, so a 3 ms attack and a 5 s release both show;
 * the attack and the decay run from the left, the release ends at the right,
 * and the sustain holds between them. A point moved sets its parameters: the
 * attack's peak the attack, the decay's end the decay and the sustain, the
 * release's start the release and the sustain, each on its step, the points
 * after the peak moving with it.
 */
export function createDeviceEnvelope(stages: EnvelopeStages): DeviceEnvelope {
  const { attack, decay, release, sustain } = stages;
  const parameters = [
    attack.parameter,
    decay.parameter,
    sustain,
    release.parameter,
  ];
  const parameterOf = (stage: Stage) =>
    stage === "sustain" ? sustain : stages[stage].parameter;

  const ends = [attack, decay, release].flatMap(({ parameter, seconds }) => {
    const { max, min } = parameter.descriptor as NumberParameter;
    return [seconds(min), seconds(max)];
  });
  const shortest = Math.min(...ends);
  const span = Math.log(Math.max(...ends) / shortest);
  /** How wide a time is drawn. */
  const widthOf = (seconds: number) =>
    STAGE_WIDTH * clamp(Math.log(seconds / shortest) / span, 0, 1);
  /** The time a width stands for. */
  const secondsOf = (width: number) =>
    shortest * Math.exp(clamp(width / STAGE_WIDTH, 0, 1) * span);
  /** A stage's value, on its step, that lasts closest to `wanted`. */
  const valueLasting = ({ parameter, seconds }: TimedStage, wanted: number) => {
    const descriptor = parameter.descriptor as NumberParameter;
    const scale = numberScaleOf(descriptor);
    let low = 0;
    let high = 1;
    for (let round = 0; round < HALVINGS; round += 1) {
      const middle = (low + high) / 2;
      if (seconds(valueAt(middle, descriptor, scale)) < wanted) {
        low = middle;
      } else {
        high = middle;
      }
    }
    return Number(valueAtPosition(descriptor, (low + high) / 2));
  };
  const levelOf = (y: number) => Number(valueAtPosition(sustain.descriptor, y));

  const shaped = (point: Breakpoint, { constants }: TimedStage) =>
    constants ? { ...point, curve: curveOf(constants) } : point;
  const pointsFrom = (values: Values): Breakpoint[] => {
    const peak = widthOf(attack.seconds(values.attack));
    const held = peak + widthOf(decay.seconds(values.decay));
    const released = 1 - widthOf(release.seconds(values.release));
    const level = positionOf(sustain.descriptor, values.sustain);
    return [
      shaped({ fixed: true, x: 0, y: 0 }, attack),
      shaped({ x: peak, y: 1 }, decay),
      { x: held, y: level },
      shaped({ x: released, y: level }, release),
      { fixed: true, x: 1, y: 0 },
    ];
  };
  const valuesOf = (points: readonly Breakpoint[]): Values => {
    const x = (index: number) => points[index]?.x ?? 0;
    return {
      attack: valueLasting(attack, secondsOf(x(1))),
      decay: valueLasting(decay, secondsOf(x(2) - x(1))),
      release: valueLasting(release, secondsOf(1 - x(3))),
      sustain: levelOf(points[2]?.y ?? 0),
    };
  };
  const current = (): Values => ({
    attack: Number(attack.parameter.get()),
    decay: Number(decay.parameter.get()),
    release: Number(release.parameter.get()),
    sustain: Number(sustain.get()),
  });

  let shown: { key: string; points: Breakpoint[] } | undefined;
  const lower = (text: string) => text.toLowerCase();
  const reading = (parameter: Parameter, first = true) =>
    `${first ? parameter.label : lower(parameter.label)} ${parameter.display()}`;

  return {
    change: (points, { index, reason, source }) => {
      const set = index === undefined ? Object.keys(stages) : SET_BY[index];
      if (reason === "curve" || !set?.length) {
        return false;
      }
      const origin = { reason, source };
      const values = valuesOf(points);
      const moved = (set as Stage[]).map((stage) => ({
        parameter: parameterOf(stage),
        value: values[stage],
      }));
      return viewStep(
        moved.map(({ parameter }) => parameter),
        origin,
        () => ({
          ok: moved.every(
            ({ parameter, value }) => parameter.set(value, origin).ok
          ),
        })
      );
    },
    describe: (index) =>
      [
        "",
        reading(attack.parameter),
        `${reading(decay.parameter)}, ${reading(sustain, false)}`,
        `${reading(release.parameter)}, ${reading(sustain, false)}`,
      ][index] ?? "",
    end: (history) => {
      const commit = () => {
        for (const parameter of parameters) {
          parameter.end();
        }
      };
      if (history) {
        history.batch(commit);
      } else {
        commit();
      }
    },
    label: (index) =>
      [
        "Start",
        `${attack.parameter.label} point`,
        `${decay.parameter.label} and ${lower(sustain.label)} point`,
        `${release.parameter.label} and ${lower(sustain.label)} point`,
        "End",
      ][index] ?? "",
    move: (points, index, to) => {
      if (!SET_BY[index]) {
        return null;
      }
      const values = valuesOf(points);
      if (index === 1) {
        values.attack = valueLasting(attack, secondsOf(to.x));
      } else if (index === 2) {
        values.decay = valueLasting(
          decay,
          secondsOf(to.x - (points[1]?.x ?? 0))
        );
        values.sustain = levelOf(to.y);
      } else {
        values.release = valueLasting(release, secondsOf(1 - to.x));
        values.sustain = levelOf(to.y);
      }
      return pointsFrom(values);
    },
    name: `${attack.parameter.label}, ${lower(decay.parameter.label)}, ${lower(sustain.label)} and ${lower(release.parameter.label)}`,
    parameters,
    points: () => {
      const values = current();
      const key = `${values.attack} ${values.decay} ${values.sustain} ${values.release}`;
      if (shown?.key !== key) {
        shown = { key, points: pointsFrom(values) };
      }
      return shown.points;
    },
    subscribe: (listener) => {
      const stops = parameters.map((parameter) =>
        parameter.subscribe(listener)
      );
      return () => {
        for (const stop of stops) {
          stop();
        }
      };
    },
  };
}
