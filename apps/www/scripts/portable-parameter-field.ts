import {
  parameterFieldParts as parts,
  parameterFieldSizes as sizes,
} from "@/registry/bases/audio-ui/elements/parameter-field-parts";

/** The field's root: ui-sdk's number input, told from any other of the page by its `data-part`. */
const FIELD = "number-input[data-part=parameter-field]";

/**
 * The parameter field's parts for its sheet, each inside the field alone:
 * its parts are ui-sdk's and shadcn's, which a page has elsewhere too.
 */
export const parameterFieldParts = Object.freeze({
  [FIELD]: parts["number-input"],
  ...Object.fromEntries(
    Object.entries(parts)
      .filter(([slot]) => slot !== "number-input")
      .map(([slot, classes]) => [`${FIELD} ${slot}`, classes])
  ),
});

/** The parts whose look changes with the field's `data-size`. */
export const parameterFieldSizes = Object.freeze({
  [FIELD]: sizes["number-input"],
  "parameter-field-label": sizes["parameter-field-label"],
});
