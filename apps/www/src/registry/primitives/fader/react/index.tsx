import { createParts } from "@ui-sdk/react/primitive";
import type { ComponentProps, ComponentType, ReactNode } from "react";
import type { FaderPublicState } from "@/primitives/fader";
import { fader } from "@/primitives/fader";

const noop = () => undefined;

/** The parts that are native inputs: `input`, `rulerInput`, `inputX`. */
const INPUT_PART = /input[xy]?$/i;

/**
 * The kernel listens to the native inputs itself, so React sees a `value` and
 * no `onChange`: this tells it the field is read elsewhere, and keeps it from
 * warning of one.
 */
function quietInputs<Parts extends object>(source: Parts): Parts {
  const quiet: Record<string, unknown> = {};
  for (const [name, Part] of Object.entries(source)) {
    const Component = Part as ComponentType<{ onChange?: () => void }>;
    quiet[name] = INPUT_PART.test(name)
      ? (props: object) => <Component {...props} onChange={noop} />
      : Part;
  }
  return quiet as Parts;
}

/** Which element each part is. */
const parts = quietInputs(
  createParts(fader, {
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
  })
);

type ThumbProps = ComponentProps<typeof parts.Thumb> & {
  getAriaValueText?: (
    formatted: string,
    value: number,
    index: number
  ) => string;
};

const childrenOf = (
  children: ThumbProps["children"],
  state: FaderPublicState
): ReactNode => (typeof children === "function" ? children(state) : children);

/** The thumb, with the native input that carries the fader's name inside it. */
function FaderThumb({
  "aria-label": label,
  children,
  getAriaValueText,
  ...props
}: ThumbProps) {
  return (
    <parts.Thumb {...props}>
      {(state) => (
        <>
          {childrenOf(children, state)}
          <parts.Input aria-label={label} getAriaValueText={getAriaValueText} />
        </>
      )}
    </parts.Thumb>
  );
}

/** The readout: its text, or the field the reader types a value into. */
function Value({ children, ...props }: ComponentProps<typeof parts.Value>) {
  return (
    <parts.Value {...props}>
      {(state) => {
        if (state.editing) {
          return <parts.ValueInput aria-label={props["aria-label"]} />;
        }
        if (typeof children === "function") {
          return children(state);
        }
        return children ?? state.formatted;
      }}
    </parts.Value>
  );
}

export const Fader = {
  Control: parts.Control,
  Indicator: parts.Indicator,
  Label: parts.Label,
  Mark: parts.Mark,
  Root: parts.Root,
  Thumb: FaderThumb,
  Track: parts.Track,
  Value,
};
