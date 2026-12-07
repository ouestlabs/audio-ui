import type { ChangeDetails } from "@ui-sdk/core";
import {
  type ComponentPublicInstance,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
} from "vue";
import {
  bindReset,
  bindTypedValue,
  typedValueOf,
} from "@/components/audio-ui/parameter-field/core";
import {
  NumberInput,
  NumberInputControl,
  NumberInputGroup,
  NumberInputScrubArea,
} from "@/components/ui/number-input/vue";
import { cn } from "@/lib/utils";

/** How the parts of the field are drawn, beyond the number input's: its name, its unit, the strip a scrub starts on. The React and web fields wear the same. */
const parameterFieldParts = Object.freeze({
  control: "text-end font-mono",
  label: "font-normal text-muted-foreground text-xs uppercase tracking-wide",
  scrub: "px-1.5",
  unit: "font-normal text-muted-foreground",
});

/** How many digits after the point a step needs: 0.01 needs two. */
function decimalsOf(step: number) {
  const text = String(step);
  const point = text.indexOf(".");
  return point < 0 ? 0 : text.length - point - 1;
}

/**
 * A number with its name and its unit, drawn as the React `ParameterField`
 * is: scrub the name or the unit to change it, double click them to return
 * it to `defaultValue`, or type it. Give it `label`, `unit`, `value`,
 * `defaultValue`, `min`, `max`, `step`, `locale`, `scrubSensitivity`,
 * `onValueChange` and `onValueCommit`, and `parse` for a value typed in its
 * unit, as the React field takes them.
 */
export const ParameterField = defineComponent(
  (
    props: {
      defaultValue?: number;
      label: string;
      locale?: string;
      max?: number;
      min?: number;
      onValueChange?: (value: number, details: unknown) => void;
      onValueCommit?: (value: number) => void;
      parse?: (text: string) => number | undefined;
      scrubSensitivity?: number;
      step?: number;
      unit?: string;
      value?: number;
    },
    { attrs }
  ) => {
    const own = ref(props.value ?? props.defaultValue ?? props.min ?? 0);
    /** A change of the steps, a scrub or a reset, told as it comes: the field's own value follows unless it was refused. */
    const changed = (next: number, details: ChangeDetails) => {
      props.onValueChange?.(next, details);
      if (!details.canceled) {
        own.value = next;
      }
    };
    const formatOf = (step: number) => {
      const digits = decimalsOf(step);
      return {
        maximumFractionDigits: digits,
        minimumFractionDigits: digits,
        useGrouping: false,
      };
    };
    // A value typed in its unit, read as the props are at each key.
    const root = ref<ComponentPublicInstance | null>(null);
    let stops: (() => void)[] = [];
    onMounted(() => {
      const el = root.value?.$el;
      if (!(el instanceof HTMLElement)) {
        return;
      }
      stops = [
        bindTypedValue(el, () =>
          props.parse
            ? typedValueOf({
                format: formatOf(props.step ?? 1),
                locale: props.locale,
                max: props.max,
                min: props.min,
                parse: props.parse,
                unit: props.unit,
                value: props.value ?? own.value,
              })
            : undefined
        ),
        // A double click on the name or the unit returns it to its default.
        bindReset(el, () => ({
          defaultValue: props.defaultValue,
          onValueChange: changed,
          onValueCommit: (next) => props.onValueCommit?.(next),
          value: props.value ?? own.value,
        })),
      ];
    });
    onBeforeUnmount(() => {
      for (const stop of stops) {
        stop();
      }
    });
    return () => {
      const step = props.step ?? 1;
      const word = (text: string, classes: string) =>
        h(
          NumberInputScrubArea,
          {
            class: parameterFieldParts.scrub,
            pixelsPerStep: props.scrubSensitivity ?? 4,
          },
          () => [h("span", { class: classes }, text)]
        );
      return h(
        NumberInput,
        {
          class: cn("w-auto min-w-0", attrs.class as string),
          "data-part": "parameter-field",
          format: formatOf(step),
          largeStep: step * 10,
          locale: props.locale,
          max: props.max,
          min: props.min,
          onValueChange: (next: number | null, details: ChangeDetails) => {
            // While it is being typed the field keeps its own text.
            if (next !== null && details.reason !== "input-change") {
              changed(next, details);
            }
          },
          onValueCommit: (next: number | null) => {
            if (next !== null) {
              props.onValueCommit?.(next);
            }
          },
          ref: root,
          smallStep: step / 10,
          step,
          value: props.value ?? own.value,
          wheel: false,
        },
        () => [
          h(NumberInputGroup, {}, () => [
            word(props.label, parameterFieldParts.label),
            h(NumberInputControl, {
              "aria-label": props.label,
              class: parameterFieldParts.control,
            }),
            props.unit === undefined
              ? null
              : word(props.unit, parameterFieldParts.unit),
          ]),
        ]
      );
    };
  },
  {
    inheritAttrs: false,
    name: "ParameterField",
    props: [
      "defaultValue",
      "label",
      "locale",
      "max",
      "min",
      "onValueChange",
      "onValueCommit",
      "parse",
      "scrubSensitivity",
      "step",
      "unit",
      "value",
    ],
  }
);
