import { createParts } from "@ui-sdk/react/primitive";
import {
  type ComponentProps,
  type ComponentType,
  createContext,
  type ReactNode,
  use,
} from "react";
import {
  type ArcState,
  type ChangeDetails,
  DEFAULT_ARC_STROKE_WIDTH,
  type KnobPrimitiveOptions,
  type KnobPublicState,
  knob,
} from "@/primitives/knob";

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
  createParts(knob, {
    control: "div",
    indicator: "svg",
    input: "input",
    label: "div",
    mark: "div",
    root: "div",
    thumb: "div",
    track: "svg",
    value: "output",
    "value-input": "input",
  })
);

/**
 * What a provider gives every knob below it. UI SDK has no such thing, so
 * each framework writes its own.
 */
type Defaults = Pick<KnobPrimitiveOptions, "dragMode">;
const KnobDefaults = createContext<Defaults>({});

function Provider({
  children,
  ...defaults
}: Defaults & { children: ReactNode }) {
  return <KnobDefaults value={defaults}>{children}</KnobDefaults>;
}

function KnobRoot(props: ComponentProps<typeof parts.Root>) {
  const defaults = use(KnobDefaults);
  // A prop left undefined by a wrapper does not hide what the provider gives.
  return (
    <parts.Root {...props} dragMode={props.dragMode ?? defaults.dragMode} />
  );
}

/** An arc in the part's own state, written as its child so the server renders it. */
function arc(strokeWidth: number) {
  return ({ arc: d }: ArcState) =>
    d ? (
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={strokeWidth}
      />
    ) : null;
}

function Track(props: ComponentProps<typeof parts.Track>) {
  return (
    <parts.Track {...props}>
      {arc(props.strokeWidth ?? DEFAULT_ARC_STROKE_WIDTH)}
    </parts.Track>
  );
}

function Indicator(props: ComponentProps<typeof parts.Indicator>) {
  return (
    <parts.Indicator {...props}>
      {arc(props.strokeWidth ?? DEFAULT_ARC_STROKE_WIDTH)}
    </parts.Indicator>
  );
}

type ThumbProps = ComponentProps<typeof parts.Thumb> & {
  getAriaValueText?: (formatted: string, value: number) => string;
};

const childrenOf = (
  children: ThumbProps["children"],
  state: KnobPublicState
): ReactNode => (typeof children === "function" ? children(state) : children);

/** The thumb, with the native input that carries the knob's name inside it. */
function KnobThumb({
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

/** The readout: its text, or, while the reader types a value, the field laid in its place. */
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

/** The published knob's types, by part, so code written against it compiles. */
export namespace Knob {
  export namespace Root {
    export type Props = ComponentProps<typeof parts.Root>;
    export type State = KnobPublicState;
    export type ChangeEventDetails = ChangeDetails;
    export type CommitEventDetails = Parameters<
      NonNullable<KnobPrimitiveOptions["onValueCommit"]>
    >[1];
  }
  export namespace Control {
    export type Props = ComponentProps<typeof parts.Control>;
    export type State = KnobPublicState;
  }
  export namespace Thumb {
    export type Props = ThumbProps;
    export type State = KnobPublicState;
  }
}

export const Knob = {
  Control: parts.Control,
  Indicator,
  Label: parts.Label,
  Mark: parts.Mark,
  Provider,
  Root: KnobRoot,
  Thumb: KnobThumb,
  Track,
  Value,
};
