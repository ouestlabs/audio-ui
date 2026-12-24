import { describe, expect, test } from "bun:test";
import { readNumber, writeNumber } from "@/registry/primitives/page-locale.ts";

const VALUES = [0, 2.5, 1.125, 1234.5, 12_345, -0.25, 0.07, 0.1 + 0.2, 1e-7];
const FORMATS = {
  "a currency": { currency: "EUR", style: "currency" },
  "a number": undefined,
  "a percentage": { style: "percent" },
  "a unit": { style: "unit", unit: "kilometer" },
  "two digits at most": { maximumSignificantDigits: 2 },
} satisfies Record<string, Intl.NumberFormatOptions | undefined>;

describe("a number opened for typing is read back as the same number", () => {
  for (const locale of ["en-US", "de", "fr", "de-CH", "ar-EG", "hi"]) {
    for (const [name, format] of Object.entries(FORMATS)) {
      test(`${name} in ${locale}`, () => {
        for (const value of VALUES) {
          const text = writeNumber(value, locale, format);
          expect(readNumber(text, locale, format)).toBeCloseTo(value, 12);
        }
      });
    }
  }
});
