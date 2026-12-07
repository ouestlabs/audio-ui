import {
  clamp,
  decimalsOf,
  fractionOf,
  numberFormatter,
  parseNumber,
  scrubTo,
  valueAt,
} from "@ui-sdk/core/number";
import {
  type ChoiceParameter,
  type NumberParameter,
  type ParameterDescriptor,
  type ParameterValue,
  resolveScale,
} from "@/lib/engine/device";
import type { AgentFace, ModelChange, Source } from "@/models/model";

/** A number, then what follows it: `"2,5 kHz"` is `"2,5"` and `"kHz"`. */
const UNIT_TEXT = /^\s*(.*?\d[\d.,\s\u00a0\u202f]*?)\s*(\p{L}*|%)\s*$/u;
const ACCENTS = /\p{Diacritic}/gu;
const PREFIXES: Record<string, number> = {
  k: 1e3,
  K: 1e3,
  M: 1e6,
  m: 1e-3,
  u: 1e-6,
  µ: 1e-6,
};
const BASE_UNITS = ["Hz", "s"];
const TRUE_TEXT = new Set(["1", "on", "true", "yes"]);
const FALSE_TEXT = new Set(["0", "false", "no", "off"]);

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const fold = (text: string) =>
  text.normalize("NFD").replace(ACCENTS, "").trim().toLowerCase();

/** Why a value cannot go in a parameter, or `undefined` when it can (it may still be brought into range). */
export function refusalOf(parameter: ParameterDescriptor, asked: unknown) {
  if (parameter.kind === "toggle") {
    return typeof asked === "boolean" ? undefined : "not a boolean";
  }
  if (parameter.kind === "choice") {
    return parameter.options.some((option) => option.value === asked)
      ? undefined
      : "not one of the options";
  }
  return isNumber(asked) ? undefined : "not a number";
}

/** A number brought into the range and onto the grid of `step`, from `min`, as ui-sdk's controls snap it. */
function snap(parameter: NumberParameter, value: number) {
  const { max, min, step = 0 } = parameter;
  return scrubTo(value, { max, min, step }).value;
}

/** `value` as the parameter can hold it: clamped and snapped, or its default when it is of the wrong type. */
export function clampOf(
  parameter: ParameterDescriptor,
  value: unknown
): ParameterValue {
  if (refusalOf(parameter, value) !== undefined) {
    return parameter.default;
  }
  return parameter.kind === undefined || parameter.kind === "number"
    ? snap(parameter, value as number)
    : (value as ParameterValue);
}

/** Where `value` sits along the travel, from 0 to 1: a host's normalized value. */
export function positionOf(
  parameter: ParameterDescriptor,
  value: unknown
): number {
  if (parameter.kind === "toggle") {
    return value ? 1 : 0;
  }
  if (parameter.kind === "choice") {
    const index = parameter.options.findIndex(
      (option) => option.value === value
    );
    return index < 0 ? 0 : index / (parameter.options.length - 1);
  }
  return fractionOf(
    isNumber(value) ? value : parameter.default,
    parameter,
    numberScaleOf(parameter)
  );
}

/** The value at a position along the travel, snapped and clamped. */
export function valueAtPosition(
  parameter: ParameterDescriptor,
  position: number
): ParameterValue {
  const at = isNumber(position) ? clamp(position, 0, 1) : 0;
  if (parameter.kind === "toggle") {
    return at >= 0.5;
  }
  if (parameter.kind === "choice") {
    const index = Math.round(at * (parameter.options.length - 1));
    return parameter.options[index]?.value ?? parameter.default;
  }
  // Twelve significant digits, far finer than a readout: a value typed back from its place comes as typed, 5000 and not 4999.999999999999.
  const value = valueAt(at, parameter, numberScaleOf(parameter));
  return snap(parameter, Number(value.toPrecision(12)));
}

/** The units `Intl.NumberFormat` names itself, so it prints and spaces them as the locale does. */
const INTL_UNITS: Record<string, string> = {
  "%": "percent",
  min: "minute",
  ms: "millisecond",
  s: "second",
};
/** The units an SI prefix goes on once a value reaches a thousand: 2000 Hz reads 2 kHz. */
const PREFIXED_UNITS = new Set(["Hz"]);

/** `Intl.NumberFormat` for the locale, a number of decimals and a unit, built once by ui-sdk. */
const numberFormat = (
  locale: string | undefined,
  decimals: { max: number; min: number },
  unit?: string
) =>
  numberFormatter(locale, {
    maximumFractionDigits: decimals.max,
    minimumFractionDigits: decimals.min,
    useGrouping: false,
    ...(unit ? { style: "unit", unit, unitDisplay: "short" } : {}),
  });

/**
 * A value as a readout prints it, with its unit, through `Intl.NumberFormat`
 * for the locale: its decimal mark, and the units Intl knows (`ms`, `s`,
 * `%`) as it writes them. Hz and dB, which Intl doesn't know, follow the
 * same number with their symbol, and Hz takes `k` from a thousand.
 */
export function formatOf(
  parameter: ParameterDescriptor,
  value: unknown,
  locale?: string
): string {
  if (parameter.kind === "toggle") {
    return value ? "On" : "Off";
  }
  if (parameter.kind === "choice") {
    return (
      parameter.options.find((option) => option.value === value)?.label ?? ""
    );
  }
  if (!isNumber(value)) {
    return "";
  }
  if (parameter.format) {
    return parameter.format(value);
  }
  const { unit } = parameter;
  const digits = parameter.step ? decimalsOf(parameter.step) : 0;
  const decimals = { max: digits, min: digits };
  const intl = unit ? INTL_UNITS[unit] : undefined;
  if (intl) {
    return numberFormat(locale, decimals, intl).format(value);
  }
  // The prefix follows what is shown: 999.9999 shows as 1000, so as 1 kHz.
  const rounded = Number(value.toFixed(digits));
  if (unit && PREFIXED_UNITS.has(unit) && Math.abs(rounded) >= 1000) {
    const kilo = numberFormat(locale, { max: 2, min: 0 }).format(
      rounded / 1000
    );
    return `${kilo} k${unit}`;
  }
  const text = numberFormat(locale, decimals).format(value);
  return unit ? `${text} ${unit}` : text;
}

/** How many of the parameter's unit one of `unit` is, as `kHz` is 1000 `Hz`; `undefined` for another unit. */
function factorOf(unit: string, of: string | undefined) {
  if (!unit || (of && fold(unit) === fold(of))) {
    return 1;
  }
  const own = of ?? "";
  const base = BASE_UNITS.find((name) => own.endsWith(name)) ?? own;
  const ownFactor = own === base ? 1 : PREFIXES[own.slice(0, -base.length)];
  if (ownFactor === undefined) {
    return;
  }
  const prefix =
    base && fold(unit).endsWith(fold(base))
      ? unit.slice(0, unit.length - base.length)
      : unit;
  if (prefix === unit && base && fold(unit) !== fold(base)) {
    const alone = PREFIXES[unit];
    return alone === undefined ? undefined : alone / ownFactor;
  }
  const factor = prefix ? PREFIXES[prefix] : 1;
  return factor === undefined ? undefined : factor / ownFactor;
}

/**
 * The value of `parameter` whose readout, read in `unit`, comes nearest
 * `number`: how a control that writes a unit of its own reads it back, a
 * cutoff from 0 to 10 that writes `1.2 kHz` taking `"1.2 kHz"` or `"1200 Hz"`.
 * Each value of its steps is tried, and of the readouts as near, the middle
 * one is taken; `undefined` when none is written in that unit.
 */
function throughFormat(
  parameter: NumberParameter,
  format: (value: number) => string,
  number: number,
  unit: string
) {
  const { max, min } = parameter;
  const step = parameter.step ?? (max - min) / 1000;
  const count = Math.round((max - min) / step);
  let gap = Number.POSITIVE_INFINITY;
  let nearest: number[] = [];
  for (let index = 0; index <= count; index += 1) {
    const value = Math.min(min + index * step, max);
    const [, digits = "", shownUnit = ""] = UNIT_TEXT.exec(format(value)) ?? [];
    const shown = parseNumber(digits, "en");
    const factor = shownUnit ? factorOf(shownUnit, unit) : undefined;
    if (shown !== null && factor !== undefined) {
      const distance = Math.abs(shown * factor - number);
      if (distance < gap) {
        gap = distance;
        nearest = [value];
      } else if (distance === gap) {
        nearest.push(value);
      }
    }
  }
  return nearest[Math.floor(nearest.length / 2)];
}

/**
 * Text read as a value, a host's text to value: `"2 kHz"`, `"2k"` or `"2000"`
 * for a cutoff in Hz, `"1.5 s"` for a time in ms, an option's label or value,
 * `on` or `off`; for a control that writes a unit of its own (a `format`), text
 * in that unit, read back through it. `undefined` when the text names none.
 */
export function parseOf(
  parameter: ParameterDescriptor,
  text: string,
  locale?: string
): ParameterValue | undefined {
  const folded = fold(text);
  if (parameter.kind === "toggle") {
    if (TRUE_TEXT.has(folded)) {
      return true;
    }
    return FALSE_TEXT.has(folded) ? false : undefined;
  }
  if (parameter.kind === "choice") {
    return parameter.options.find(
      (option) => fold(option.label) === folded || fold(option.value) === folded
    )?.value;
  }
  const [, digits = "", unit = ""] = UNIT_TEXT.exec(text) ?? [];
  const number = parseNumber(digits, locale);
  if (number === null) {
    return;
  }
  const factor = factorOf(unit, parameter.unit);
  if (factor !== undefined) {
    return number * factor;
  }
  return parameter.format
    ? throughFormat(parameter, parameter.format, number, unit)
    : undefined;
}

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

/** The step of a choice on a control bound by its travel: one detent per option. */
export function detentOf(parameter: ParameterDescriptor) {
  return parameter.kind === "choice" && parameter.options.length > 1
    ? 1 / (parameter.options.length - 1)
    : undefined;
}

/** The step of a control bound by its travel, from 0 to 1: a choice's detent, a number's own step on a linear scale, so a key moves it by one, and a thousandth of the travel where it has none or its scale bends. */
export function travelStepOf(parameter: ParameterDescriptor) {
  if (parameter.kind === "toggle" || parameter.kind === "choice") {
    return detentOf(parameter) ?? 1;
  }
  const { max, min, step } = parameter;
  return step && numberScaleOf(parameter) === "linear"
    ? step / (max - min)
    : 0.001;
}

/** The marks of a choice on a control bound by its travel: a tick at each option's detent, so its positions show before it is turned. */
export function marksOf(parameter: ParameterDescriptor) {
  if (parameter.kind !== "choice" || parameter.options.length < 2) {
    return;
  }
  return parameter.options.map((option) => positionOf(parameter, option.value));
}

/** What a parameter takes, in a sentence an agent or a person can act on. */
export function takesOf(parameter: ParameterDescriptor) {
  if (parameter.kind === "toggle") {
    return `${parameter.label} takes true or false.`;
  }
  if (parameter.kind === "choice") {
    const options = parameter.options.map((option) => option.label).join(", ");
    return `${parameter.label} takes one of: ${options}.`;
  }
  const unit = parameter.unit ? ` in ${parameter.unit}` : "";
  return `${parameter.label} takes a number${unit} from ${parameter.min} to ${parameter.max}, or text such as "${formatOf(parameter, parameter.default)}".`;
}

/** The scale as a ui-sdk control takes it: `"linear"`, `"log"`, or `to` and `from` into an even space. */
export function numberScaleOf(
  parameter: Pick<NumberParameter, "max" | "min" | "scale">
) {
  const { max, min, scale = "linear" } = parameter;
  if (scale === "linear" || scale === "log") {
    return scale;
  }
  const resolved = resolveScale(scale);
  return {
    from: (position: number) => resolved.toValue(position, min, max),
    to: (value: number) => resolved.toPosition(value, min, max),
  };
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
  /** Ends a gesture, and commits it when the value moved. */
  end: () => void;
  get: () => ParameterValue;
  /** Calls `listener` before each change: `details.cancel()` keeps the value. */
  guard: (
    listener: (value: ParameterValue, details: ParameterChangeDetails) => void
  ) => () => void;
  readonly id: string;
  readonly label: string;
  /** The language its display is written and its text read in. */
  readonly locale?: string;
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
    /** The language its display is written and its text read in, as `Intl` takes it. The page's by default. */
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
  let gesture:
    | { origin: Required<ChangeOrigin>; start: ParameterValue }
    | undefined;

  const emit = (change: ModelChange) => {
    for (const listener of listeners) {
      listener(change);
    }
  };
  const { locale } = options;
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
      };
      return true;
    },
    cancel: () => {
      const ended = gesture;
      gesture = undefined;
      if (!ended || ended.start === value) {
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
      if (ended && ended.start !== value) {
        emit({
          ...ended.origin,
          previous: ended.start,
          type: "commit",
          value,
        });
      }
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
