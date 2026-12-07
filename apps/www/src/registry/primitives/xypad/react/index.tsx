import { createParts } from "@ui-sdk/react/primitive";
import type { ComponentProps } from "react";
import { xypad } from "@/primitives/xypad";

/** Which element each part is. The thumb is the pad's one focusable part: a slider of two axes. */
const parts = createParts(xypad, {
  control: "div",
  label: "div",
  root: "div",
  thumb: "div",
  value: "output",
});

/** The readout: both axes, formatted, unless its children say otherwise. */
function Value({ children, ...props }: ComponentProps<typeof parts.Value>) {
  return (
    <parts.Value {...props}>
      {children ?? (({ formattedPair }) => formattedPair)}
    </parts.Value>
  );
}

export const XYPad = {
  Control: parts.Control,
  Label: parts.Label,
  Root: parts.Root,
  Thumb: parts.Thumb,
  Value,
};
