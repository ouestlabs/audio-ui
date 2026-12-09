import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import { type FaderPublicState, fader } from "@/primitives/fader";

/** Which element each part is. */
const parts = createParts(fader, {
  control: "div",
  indicator: "div",
  input: "input",
  label: "div",
  mark: "div",
  root: "div",
  thumb: "div",
  track: "div",
  value: "output",
  "value-input": "input",
});

/** The thumb, with the native input that carries the fader's name inside it. */
const Thumb = defineComponent(
  (
    props: {
      getAriaValueText?: (
        formatted: string,
        value: number,
        index: number
      ) => string;
    },
    { attrs, slots }
  ) =>
    () => {
      const { "aria-label": label, ...rest } = attrs;
      return h(parts.Thumb, rest, {
        default: (scope: { state: FaderPublicState }) => [
          slots.default?.(scope),
          h(parts.Input, {
            "aria-label": label as string | undefined,
            getAriaValueText: props.getAriaValueText,
          }),
        ],
      });
    },
  { inheritAttrs: false, name: "FaderThumb", props: ["getAriaValueText"] }
);

/** The readout: its text, or the field the reader types a value into. */
const Value = defineComponent(
  (_props, { attrs, slots }) =>
    () =>
      h(parts.Value, attrs, {
        default: (scope: { state: FaderPublicState }) => {
          if (scope.state.editing) {
            return h(parts.ValueInput, {
              "aria-label": attrs["aria-label"] as string | undefined,
            });
          }
          return slots.default ? slots.default(scope) : scope.state.formatted;
        },
      }),
  { inheritAttrs: false, name: "FaderValue" }
);

export const Fader = {
  Control: parts.Control,
  Indicator: parts.Indicator,
  Label: parts.Label,
  Mark: parts.Mark,
  Root: parts.Root,
  Thumb,
  Track: parts.Track,
  Value,
};
