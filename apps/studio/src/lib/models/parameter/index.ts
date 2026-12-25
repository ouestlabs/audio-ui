import { clamp } from "@ui-sdk/core/number";
import {
  type ChoiceParameter,
  clampOf,
  formatOf,
  type NumberParameter,
  type ParameterDescriptor,
  type ParameterValue,
  parseOf,
  positionOf,
  refusalOf,
  takesOf,
  valueAtPosition,
} from "@/lib/engine/device";
import type { AgentFace, ModelChange, Source } from "../model";

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/**
 * What a person typed into a control's readout, read as the parameter reads
 * text, in its unit and its language (`2 kHz`, `2k`, `1,5 kHz` in French): a
 * number, or `undefined` for text that is none, which the control refuses.
 */
export function typedNumber(parameter: Parameter, text: string) {
  const value = parameter.parse(text);
  return typeof value === "number" ? value : undefined;
}

/** The same, as a place along the travel from 0 to 1, for a control bound by its travel, like a Fader; for a choice, the place of the option it names. */
export function typedPosition(parameter: Parameter, text: string) {
  const value = parameter.parse(text);
  return value === undefined
    ? undefined
    : positionOf(parameter.descriptor, value);
}

/** What a change asks for: who makes it and why. */
export interface ChangeOrigin {
  reason?: string;
  source?: Source;
}

/** What a guard is told of a change before it is made, and how to refuse it. */
export interface ParameterChangeDetails extends Required<ChangeOrigin> {
  cancel: () => void;
  readonly canceled: boolean;
  /** True between `begin` and `end`: a drag, a scrub, a held key. */
  gesture: boolean;
  previous: ParameterValue;
}

/** What a set did: the value it holds now, and whether it had to bring it in. */
export type ParameterResult =
  | {
      adjusted: boolean;
      display: string;
      ok: true;
      previous: ParameterValue;
      value: ParameterValue;
    }
  | { display: string; error: string; ok: false; value: ParameterValue };

/** A parameter as an agent reads it. */
export type ParameterReading = {
  default: ParameterValue;
  display: string;
  /** What holds it while a person's gesture does (`"drag"`, `"keyboard"`, `"wheel"`): what an agent sets meanwhile goes into it. */
  gesture?: string;
  kind: "boolean" | "choice" | "number";
  max?: number;
  min?: number;
  options?: { label: string; value: string }[];
  scale?: string;
  step?: number;
  unit?: string;
  value: ParameterValue;
};

export interface Parameter {
  /** What an agent sees of it and may call: read by `createModelAgent`. */
  readonly agent: AgentFace;
  /** Starts a gesture: the sets until `end` are one change to the listeners' `commit`, and one step of undo. Says whether it opened one: `false` when one was open. */
  begin: (origin?: ChangeOrigin) => boolean;
  /** Drops a gesture: the value back as it was at `begin`, and no commit. */
  cancel: () => void;
  /** Whom a person must hear from first, as `data-agent-confirm` says it. */
  readonly confirm?: string;
  readonly descriptor: ParameterDescriptor;
  /** The value as a readout prints it. */
  display: (value?: ParameterValue) => string;
  /** Ends a gesture, and commits it when the value moved. Back where it began, it is told as a last change, `gesture` false. */
  end: () => void;
  get: () => ParameterValue;
  /** Calls `listener` before each change: `details.cancel()` keeps the value. */
  guard: (
    listener: (value: ParameterValue, details: ParameterChangeDetails) => void
  ) => () => void;
  readonly id: string;
  readonly label: string;
  /** The language its display is written and its text read in. */
  readonly locale: string;
  /** Moves by `steps`: grid steps on a linear scale with a step, hundredths of the travel otherwise, options of a choice. */
  nudge: (steps: number, origin?: ChangeOrigin) => ParameterResult;
  parse: (text: string) => ParameterValue | undefined;
  /** The value's place along the travel, from 0 to 1. */
  position: () => number;
  read: () => ParameterReading;
  reset: (origin?: ChangeOrigin) => ParameterResult;
  /** Takes a value or text in the parameter's unit (`2000`, `"2 kHz"`), brings it in, and says what it did. */
  set: (value: unknown, origin?: ChangeOrigin) => ParameterResult;
  setPosition: (position: number, origin?: ChangeOrigin) => ParameterResult;
  /** Calls `listener` with each change and each commit; returns how to stop. */
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/**
 * A parameter: one value in its domain's units, with no framework and no
 * DOM. A knob, a fader, a field, an engine and an agent all change it through
 * its verbs, each change says who made it, a guard can refuse it, and it is
 * the same whether a view shows it or not.
 */
export function createParameter(
  descriptor: ParameterDescriptor,
  options: {
    confirm?: string;
    /** The language its display is written and its text read in, as `Intl` takes it. @default "en-US" */
    locale?: string;
    value?: unknown;
  } = {}
): Parameter {
  const own = descriptor;
  let value =
    options.value === undefined ? own.default : clampOf(own, options.value);
  const listeners = new Set<(change: ModelChange) => void>();
  const guards = new Set<
    (value: ParameterValue, details: ParameterChangeDetails) => void
  >();
  /** The gesture going on: where it began, and whether a change of it was told, so its end is too. */
  let gesture:
    | { origin: Required<ChangeOrigin>; start: ParameterValue; told: boolean }
    | undefined;

  const emit = (change: ModelChange) => {
    for (const listener of listeners) {
      listener(change);
    }
  };
  const { locale = "en-US" } = options;
  const display = (shown: ParameterValue = value) =>
    formatOf(own, shown, locale);
  const failed = (error: string): ParameterResult => ({
    display: display(),
    error,
    ok: false,
    value,
  });

  const write = (
    next: ParameterValue,
    asked: unknown,
    origin: ChangeOrigin
  ): ParameterResult => {
    const previous = value;
    const full = {
      reason: origin.reason ?? gesture?.origin.reason ?? "set",
      source: origin.source ?? gesture?.origin.source ?? "programmatic",
    };
    if (next === previous) {
      return {
        adjusted: next !== asked,
        display: display(),
        ok: true,
        previous,
        value,
      };
    }
    let canceled = false;
    const details: ParameterChangeDetails = {
      ...full,
      cancel: () => {
        canceled = true;
      },
      get canceled() {
        return canceled;
      },
      gesture: gesture !== undefined,
      previous,
    };
    for (const listener of guards) {
      listener(next, details);
    }
    if (canceled) {
      return failed(
        `The change was refused: ${own.label} stays at ${display()}.`
      );
    }
    value = next;
    if (gesture) {
      gesture.told = true;
    }
    const change = { ...full, previous, value };
    emit({ ...change, gesture: gesture !== undefined, type: "change" });
    if (!gesture) {
      emit({ ...change, type: "commit" });
    }
    return {
      adjusted: next !== asked,
      display: display(),
      ok: true,
      previous,
      value,
    };
  };

  const set = (asked: unknown, origin: ChangeOrigin = {}) => {
    const wanted =
      typeof asked === "string"
        ? (parseOf(own, asked, locale) ?? asked)
        : asked;
    if (refusalOf(own, wanted) !== undefined) {
      return failed(`${takesOf(own)} ${JSON.stringify(asked)} is not.`);
    }
    return write(clampOf(own, wanted), wanted, origin);
  };

  const nudge = (steps: number, origin: ChangeOrigin = {}) => {
    if (!isNumber(steps)) {
      return failed("nudge takes a number of steps, such as 1 or -2.");
    }
    if (own.kind === "toggle") {
      return steps === 0 ? set(value, origin) : set(steps > 0, origin);
    }
    if (own.kind === "choice") {
      const index = own.options.findIndex((option) => option.value === value);
      const next =
        own.options[
          clamp(index + Math.round(steps), 0, own.options.length - 1)
        ];
      return set(next?.value, origin);
    }
    const number = own as NumberParameter;
    if (number.step && (number.scale ?? "linear") === "linear") {
      return set((value as number) + steps * number.step, origin);
    }
    const next = valueAtPosition(own, positionOf(own, value) + steps / 100);
    return write(next, next, origin);
  };

  const reading = (): ParameterReading => {
    const base = {
      default: own.default,
      display: display(),
      ...(gesture ? { gesture: gesture.origin.reason } : {}),
      value,
    };
    if (own.kind === "toggle") {
      return { ...base, kind: "boolean" };
    }
    if (own.kind === "choice") {
      return {
        ...base,
        kind: "choice",
        options: (own as ChoiceParameter).options.map(
          ({ label, value: option }) => ({ label, value: option })
        ),
      };
    }
    const scale = own.scale ?? "linear";
    return {
      ...base,
      kind: "number",
      max: own.max,
      min: own.min,
      scale: typeof scale === "string" ? scale : "custom",
      step: own.step,
      unit: own.unit,
    };
  };

  const parameter: Parameter = {
    agent: {
      actions: ["set", "reset", "nudge"],
      call: (action, args, origin) => {
        if (action === "set") {
          return set(args[0], origin);
        }
        if (action === "nudge") {
          return nudge(args[0] as number, origin);
        }
        return parameter.reset(origin);
      },
      component: "parameter",
      read: reading,
    },
    begin: (origin = {}) => {
      if (gesture) {
        return false;
      }
      gesture = {
        origin: {
          reason: origin.reason ?? "drag",
          source: origin.source ?? "programmatic",
        },
        start: value,
        told: false,
      };
      return true;
    },
    cancel: () => {
      const ended = gesture;
      gesture = undefined;
      if (!ended?.told) {
        return;
      }
      const previous = value;
      value = ended.start;
      emit({
        ...ended.origin,
        gesture: false,
        previous,
        reason: "cancel",
        type: "change",
        value,
      });
    },
    confirm: options.confirm,
    descriptor: own,
    display,
    end: () => {
      const ended = gesture;
      gesture = undefined;
      if (!ended?.told) {
        return;
      }
      const last = { ...ended.origin, previous: ended.start, value };
      emit(
        ended.start === value
          ? { ...last, gesture: false, type: "change" }
          : { ...last, type: "commit" }
      );
    },
    get: () => value,
    guard: (listener) => {
      guards.add(listener);
      return () => guards.delete(listener);
    },
    id: own.id,
    label: own.label,
    locale,
    nudge,
    parse: (text) => parseOf(own, text, locale),
    position: () => positionOf(own, value),
    read: reading,
    reset: (origin = {}) => set(own.default, { reason: "reset", ...origin }),
    set,
    setPosition: (position, origin = {}) =>
      isNumber(position)
        ? write(
            valueAtPosition(own, position),
            valueAtPosition(own, position),
            origin
          )
        : failed("setPosition takes a number from 0 to 1."),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return parameter;
}

/**
 * Calls `use` with `parameter`'s value now, then each time it changes to
 * another: what `use` returns is called as the next comes, so whatever
 * follows the choice (an instrument's controls, a pad's) leaves with it. It
 * runs within the change, so what comes next in the same call finds it.
 * Returns how to stop.
 */
export function followChoice(
  parameter: Pick<Parameter, "get" | "subscribe">,
  use: (value: string) => (() => void) | undefined
) {
  let now = String(parameter.get());
  let leave = use(now);
  const stop = parameter.subscribe(() => {
    const next = String(parameter.get());
    if (next !== now) {
      now = next;
      leave?.();
      leave = use(next);
    }
  });
  return () => {
    stop();
    leave?.();
  };
}