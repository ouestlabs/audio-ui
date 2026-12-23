import {
  parameterFieldParts as parts,
  parameterFieldSizes as sizes,
} from "@/registry/bases/audio-ui/elements/parameter-field-parts";

/** The field's root: ui-sdk's number input, told from any other of the page by its `data-part`. */
const FIELD = "number-input[data-part=parameter-field]";

/** The field's name and its unit, which shadcn's parts name by no slot. */
const NAMED = /^parameter-field-(?:label|unit)$/;
const partOf = (key: string) => (NAMED.test(key) ? `[data-part=${key}]` : key);

/**
 * The parameter field's parts for its sheet, each inside the field alone:
 * its parts are ui-sdk's and shadcn's, which a page has elsewhere too.
 */
export const parameterFieldParts = Object.freeze({
  [FIELD]: parts["number-input"],
  ...Object.fromEntries(
    Object.entries(parts)
      .filter(([key]) => key !== "number-input")
      .map(([key, classes]) => [`${FIELD} ${partOf(key)}`, classes])
  ),
});

/** The parts whose look changes with the field's `data-size`. */
export const parameterFieldSizes = Object.freeze({
  [FIELD]: sizes["number-input"],
  [partOf("parameter-field-label")]: sizes["parameter-field-label"],
});
