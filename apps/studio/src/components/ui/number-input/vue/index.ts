import {
  NumberInputControl as NumberInputControlPrimitive,
  NumberInputGroup as NumberInputGroupPrimitive,
  NumberInput as NumberInputPrimitive,
  NumberInputScrubAreaCursor as NumberInputScrubAreaCursorPrimitive,
  NumberInputScrubArea as NumberInputScrubAreaPrimitive,
} from "@ui-sdk/vue/number-input";
import { type Component, defineComponent, h } from "vue";
import { cn } from "@/lib/utils";

/** How the parts of the number input are drawn: what the Vue parts below wear, as the React and web ones do. */
export const numberInputParts = Object.freeze({
  root: "flex w-full flex-col gap-2",
  control:
    "h-full w-full min-w-0 flex-1 border-0 inset-ring-0 bg-transparent px-1 text-center text-base tabular-nums outline-none placeholder:text-foreground/60 md:text-sm",
  group:
    "flex h-8 w-full items-center gap-0.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-0.5 transition-colors has-[input:focus-visible]:inset-ring-foreground/50 has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 has-[input[aria-invalid=true]]:inset-ring-destructive has-[input:disabled]:opacity-50",
  scrubArea: "cursor-ew-resize text-sm font-medium select-none",
});

/** A part of ui-sdk's number input, wearing `classes` beside the ones it is given. */
const worn = (part: Component, classes: string, name: string) =>
  defineComponent(
    (_props, { attrs, slots }) =>
      () =>
        h(part, { ...attrs, class: cn(classes, attrs.class as string) }, slots),
    { inheritAttrs: false, name }
  );

export const NumberInput = worn(
  NumberInputPrimitive,
  numberInputParts.root,
  "NumberInput"
);
export const NumberInputGroup = worn(
  NumberInputGroupPrimitive,
  numberInputParts.group,
  "NumberInputGroup"
);
export const NumberInputControl = worn(
  NumberInputControlPrimitive,
  numberInputParts.control,
  "NumberInputControl"
);
export const NumberInputScrubArea = worn(
  NumberInputScrubAreaPrimitive,
  numberInputParts.scrubArea,
  "NumberInputScrubArea"
);
export const NumberInputScrubAreaCursor = worn(
  NumberInputScrubAreaCursorPrimitive,
  "",
  "NumberInputScrubAreaCursor"
);
