import {
  announce,
  type ChangeDetails,
  pageLocale,
  sourceOf,
} from "@ui-sdk/core";
import { formatNumber } from "@ui-sdk/core/number";

/** What a field reads typed text with, asked as each key comes. */
export interface TypedValue {
  /** Takes a value typed and read by `parse`, on Enter or on leaving the field with text changed: with it, the field commits what was typed itself, where a number input that never saw the typing would commit what it last held. */
  commit?: (value: number, event: Event) => void;
  /** What the field takes, said when typed text is refused: "Type a value from 20 Hz to 20000 Hz." */
  hint: string;
  /** Reads typed text as the value's owner does (`2k`, `2 kHz`), or returns `undefined` for text that is no value. */
  parse: (text: string) => number | undefined;
  /** The value as the field writes it now, which Escape and a refusal left behind put back. */
  shown: string;
  /** A value as the field writes it and reads it back: in its language and its format. */
  write: (value: number) => string;
}

/** What a field reads typed text with, from what the field is given: the parse of the value it shows, and how it writes numbers. */
export function typedValueOf(options: {
  commit?: (value: number, event: Event) => void;
  format?: Intl.NumberFormatOptions;
  /** The field, whose place on the page says its language when `locale` is not given. */
  host?: Element | null;
  locale?: string;
  max?: number;
  min?: number;
  parse: (text: string) => number | undefined;
  unit?: string;
  value: number;
}): TypedValue {
  // The language the number input shows it in, and reads it back.
  const locale = options.locale ?? pageLocale(options.host ?? undefined);
  const write = (value: number) => formatNumber(value, locale, options.format);
  const unit = options.unit ? ` ${options.unit}` : "";
  return {
    hint:
      options.min === undefined || options.max === undefined
        ? "Type a number."
        : `Type a value from ${write(options.min)}${unit} to ${write(options.max)}${unit}.`,
    ...(options.commit ? { commit: options.commit } : {}),
    parse: options.parse,
    shown: write(options.value),
    write,
  };
}

/**
 * Lets a number input take a value typed in its unit, as the value's owner
 * reads it. The letters of a unit go in, where the number input refuses them
 * as they are typed; Enter and leaving the field write what `parse` reads as
 * the number the input reads, so the input commits it as its own. Text that is
 * no value is refused on Enter: it stays, the field is said invalid with the
 * hint (`aria-invalid`, its title, a screen reader). Leaving the field with
 * such text, or pressing Escape, puts the value back. Listens on `host`, around
 * the input, before the number input does: React listens on the page's root,
 * the other frameworks on the input. `read` is asked at each key, and
 * `undefined` leaves the input to itself. Returns how to stop.
 */
export function bindTypedValue(
  host: HTMLElement,
  read: () => TypedValue | undefined
): () => void {
  const fieldOf = (event: Event) =>
    event.target instanceof HTMLInputElement && host.contains(event.target)
      ? event.target
      : null;
  /** Writes `text` as if it were typed, so the number input takes it: through the native setter, since React watches the value. */
  const retype = (input: HTMLInputElement, text: string) => {
    if (input.value === text) {
      return;
    }
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set?.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const accepted = (input: HTMLInputElement) => {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("title");
  };
  /** The value typed text reads as: `null` for no text, or for the text the field shows, the input's own; `undefined` for text that is no value. */
  const valueOf = (typed: TypedValue, text: string) => {
    if (text.trim() === "" || text.trim() === typed.shown) {
      return null;
    }
    const value = typed.parse(text);
    return value !== undefined && Number.isFinite(value) ? value : undefined;
  };
  const onBeforeInput = (event: Event) => {
    if (fieldOf(event) && read()) {
      event.stopPropagation();
    }
  };
  const onInput = (event: Event) => {
    const input = fieldOf(event);
    if (input && read()) {
      accepted(input);
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const input = fieldOf(event);
    const typed = input && !event.isComposing ? read() : undefined;
    if (!(input && typed)) {
      return;
    }
    if (event.key === "Escape") {
      retype(input, typed.shown);
      accepted(input);
      return;
    }
    if (event.key !== "Enter") {
      return;
    }
    const value = valueOf(typed, input.value);
    if (typeof value === "number") {
      retype(input, typed.write(value));
      typed.commit?.(value, event);
    }
    if (value !== undefined) {
      return;
    }
    // The text stays, said refused, and the number input never sees the Enter that would put the value back.
    event.preventDefault();
    event.stopPropagation();
    input.setAttribute("aria-invalid", "true");
    input.title = typed.hint;
    announce(typed.hint, { doc: input.ownerDocument });
  };
  const onFocusOut = (event: FocusEvent) => {
    const input = fieldOf(event);
    const typed = input ? read() : undefined;
    if (!(input && typed)) {
      return;
    }
    const value = valueOf(typed, input.value);
    const changed = input.value.trim() !== typed.shown;
    if (value !== null) {
      retype(input, value === undefined ? typed.shown : typed.write(value));
    }
    if (typeof value === "number" && changed) {
      typed.commit?.(value, event);
    }
    accepted(input);
  };
  host.addEventListener("beforeinput", onBeforeInput, true);
  host.addEventListener("input", onInput, true);
  host.addEventListener("keydown", onKeyDown, true);
  host.addEventListener("focusout", onFocusOut, true);
  return () => {
    host.removeEventListener("beforeinput", onBeforeInput, true);
    host.removeEventListener("input", onInput, true);
    host.removeEventListener("keydown", onKeyDown, true);
    host.removeEventListener("focusout", onFocusOut, true);
  };
}

/** What a field's reset reads as it is asked: the value, what it returns to, and whom it tells. */
export interface FieldReset {
  /** What a double click on the name or the unit returns the value to: with none, it does nothing. */
  defaultValue?: number;
  disabled?: boolean;
  /** The change, with reason `"reset"`: `details.cancel()` refuses it, and nothing is committed. */
  onValueChange: (value: number, details: ChangeDetails) => void;
  /** The reset made: the change is over. */
  onValueCommit: (value: number) => void;
  value: number;
}

/**
 * Returns a field to its default on a double click on its name or its unit,
 * the number input's scrub areas, as a knob returns to its own on a double
 * tap: one change, with reason `"reset"`, committed. The scrub areas keep
 * their own drag and keys; a double click elsewhere, on the text, selects it.
 * `read` is asked at each double click, `undefined` leaving the field to
 * itself. Returns how to stop.
 */
export function bindReset(
  host: HTMLElement,
  read: () => FieldReset | undefined
): () => void {
  const onDoubleClick = (event: MouseEvent) => {
    const area =
      event.target instanceof Element
        ? event.target.closest('[data-slot="number-input-scrub-area"]')
        : null;
    const field = area && host.contains(area) ? read() : undefined;
    const value = field?.defaultValue;
    if (
      !field ||
      field.disabled ||
      value === undefined ||
      value === field.value
    ) {
      return;
    }
    let canceled = false;
    field.onValueChange(value, {
      cancel: () => {
        canceled = true;
      },
      get canceled() {
        return canceled;
      },
      event,
      reason: "reset",
      source: sourceOf(event),
    } as ChangeDetails);
    if (!canceled) {
      field.onValueCommit(value);
    }
  };
  host.addEventListener("dblclick", onDoubleClick);
  return () => host.removeEventListener("dblclick", onDoubleClick);
}
