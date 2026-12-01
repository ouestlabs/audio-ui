import { createParts } from "@ui-sdk/react/primitive";
import type { ComponentProps } from "react";
import { xypad } from "./core";

/** Which element each part is. */
const parts = createParts(xypad, {
  control: "div",
  label: "div",
  root: "div",
  thumb: "div",
  value: "output",
});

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
