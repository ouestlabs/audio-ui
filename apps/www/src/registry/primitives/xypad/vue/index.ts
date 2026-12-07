import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import { type XYPadPublicState, xypad } from "@/primitives/xypad";

/** Which element each part is. The thumb is the pad's one focusable part: a slider of two axes. */
const parts = createParts(xypad, {
  control: "div",
  label: "div",
  root: "div",
  thumb: "div",
  value: "output",
});

/** The readout: both axes, formatted, unless its slot says otherwise. */
const Value = defineComponent(
  (_props, { attrs, slots }) =>
    () =>
      h(parts.Value, attrs, {
        default:
          slots.default ??
          (({ state }: { state: XYPadPublicState }) => state.formattedPair),
      }),
  { inheritAttrs: false, name: "XYPadValue" }
);

export const XYPad = {
  Control: parts.Control,
  Label: parts.Label,
  Root: parts.Root,
  Thumb: parts.Thumb,
  Value,
};
