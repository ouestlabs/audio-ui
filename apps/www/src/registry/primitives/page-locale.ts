/**
 * The language a primitive writes its values in, and reads them back in: the
 * `locale` it is given, else the page's. A server knows neither the page's
 * language nor the visitor's, so until its root is on the page a primitive
 * writes `en-US`, the same text on the server and in the browser that takes
 * the page over.
 */
import { pageLocale } from "@ui-sdk/core";
import { formatNumber, parseNumber } from "@ui-sdk/core/number";

/** What a primitive's state holds of its language. */
export interface LocaleState {
  /** The language the app gives. */
  locale: Intl.LocalesArgument | undefined;
  /** The page's, once the root is on it: the nearest `lang`, else the visitor's. */
  pageLocale: string | null;
}

/** The language a state writes in. */
export const localeOf = (state: LocaleState) =>
  (state.locale as string | undefined) ?? state.pageLocale ?? "en-US";

/** Tells `store` the page's language, once `el` is on the page. */
export function bindPageLocale(
  el: HTMLElement,
  store: { set: (next: Pick<LocaleState, "pageLocale">) => void }
) {
  const read = () => store.set({ pageLocale: pageLocale(el) ?? null });
  if (el.isConnected) {
    read();
  } else {
    queueMicrotask(read);
  }
}

/**
 * A number as a field opens it for typing: as `locale` writes it, with every
 * decimal it has and no thousands grouped, so that `readNumber` reads the same
 * number back.
 */
export const writeNumber = (
  value: number,
  locale: string,
  format?: Intl.NumberFormatOptions
) =>
  formatNumber(value, locale, {
    ...format,
    maximumFractionDigits: 20,
    maximumSignificantDigits: undefined,
    minimumSignificantDigits: undefined,
    notation: "standard",
    useGrouping: false,
  });

/** A number with one mark that groups no thousands: `2,5`, `2.5 %`, `0,125`. */
const DECIMAL = /^\s*[-+]?(?:0*[.,]\d+|\d+[.,](?:\d{1,2}|\d{4,}))\D*$/;

/**
 * The number a person types, or `undefined` for text that is none. A lone
 * comma or point that can only mark a decimal does, whatever the language: a
 * French keyboard types `2,5` over a value written in English, where the
 * comma would group thousands and make it 25. Any other text is read as
 * `locale` writes a number.
 */
export function readNumber(
  text: string,
  locale: string,
  format?: Intl.NumberFormatOptions
): number | undefined {
  const decimal = DECIMAL.test(text)
    ? parseNumber(text.replace(",", "."), "en-US", format)
    : null;
  return decimal ?? parseNumber(text, locale, format) ?? undefined;
}
