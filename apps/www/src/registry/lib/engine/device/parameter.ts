/**
 * The rules of a parameter, read from its description alone: whether a value
 * fits, the value it is brought to, its place along a control's travel and
 * back, the text a readout prints and the text a person types, its detents
 * and marks, and what it takes in a sentence. A device's values and a
 * parameter's model follow the same rules.
 */
import {
  clamp,
  decimalsOf,
  fractionOf,
  numberFormatter,
  parseNumber,
  scrubTo,
  valueAt,
} from "@ui-sdk/core/number";
import type {
  NumberParameter,
  ParameterDescriptor,
  ParameterValue,
} from "./define";
import { resolveScale } from "./scale";

/** A number, then what follows it: `"2,5 kHz"` is `"2,5"` and `"kHz"`. */
const UNIT_TEXT = /^\s*(.*?\d[\d.,\s\u00a0\u202f]*?)\s*(\p{L}*|%)\s*$/u;
/** A number whose one mark groups no thousands, so a decimal's in every language: `2,5`, `0.125`. */
const DECIMAL = /^[-+]?(?:0*[.,]\d+|\d+[.,](?:\d{1,2}|\d{4,}))$/;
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
  locale: string,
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
 * same number with their symbol, and Hz takes `k` from a thousand. In English
 * when no locale is said, whatever the machine's: a server and the browser
 * that takes its page over write the same text.
 */
export function formatOf(
  parameter: ParameterDescriptor,
  value: unknown,
  locale = "en-US"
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
 * in that unit, read back through it. Numbers as `locale` writes them, a
 * decimal with a comma or a point. `undefined` when the text names none.
 */
export function parseOf(
  parameter: ParameterDescriptor,
  text: string,
  locale = "en-US"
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
  const number = DECIMAL.test(digits)
    ? Number(digits.replace(",", "."))
    : parseNumber(digits, locale);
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
