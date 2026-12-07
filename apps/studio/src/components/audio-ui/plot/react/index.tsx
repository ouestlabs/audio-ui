import { createParts } from "@ui-sdk/react/primitive";
import {
  type ComponentProps,
  type ComponentType,
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
} from "react";
import { cn } from "@/lib/utils";
import {
  type BandState,
  type GridState,
  type HandleState,
  type LineState,
  type PathState,
  type PlotAxis,
  plot,
  valueOn,
} from "../core";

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
  createParts(plot, {
    band: "svg",
    curve: "svg",
    cursor: "div",
    "cursor-readout": "div",
    dot: "div",
    grid: "div",
    handle: "div",
    "input-x": "input",
    "input-y": "input",
    line: "svg",
    mark: "div",
    root: "div",
    trace: "svg",
  })
);

/** A path that keeps its width however the plot is stretched. */
const NON_SCALING = { vectorEffect: "non-scaling-stroke" } as const;

/** A curve across the plot: `y = fn(x)` in the axes' units. Style its `stroke` and `fill`. */
function Curve(props: ComponentProps<typeof parts.Curve>) {
  return (
    <parts.Curve {...props}>
      {({ d }: PathState) => (
        <path d={d} data-plot="path" style={NON_SCALING} />
      )}
    </parts.Curve>
  );
}

/** A live line across the plot, drawn straight in the DOM from a source. Style its `stroke` and `fill`. */
function Trace(props: ComponentProps<typeof parts.Trace>) {
  return (
    <parts.Trace {...props}>
      {({ d }: PathState) => (
        <path d={d} data-plot="path" style={NON_SCALING} />
      )}
    </parts.Trace>
  );
}

/** A straight line across the plot at a value. Style its `stroke`. */
function Line(props: ComponentProps<typeof parts.Line>) {
  return (
    <parts.Line {...props}>
      {({ x1, x2, y1, y2 }: LineState) => (
        <line style={NON_SCALING} x1={x1} x2={x2} y1={y1} y2={y2} />
      )}
    </parts.Line>
  );
}

/** A stretch of the plot between two values on one axis. Style its `fill`. */
function Band(props: ComponentProps<typeof parts.Band>) {
  return (
    <parts.Band {...props}>
      {({ height, width, x, y }: BandState) => (
        <rect height={height} width={width} x={x} y={y} />
      )}
    </parts.Band>
  );
}

/** Grid lines and their labels: `data-part="line"` and `data-part="label"`, each with `data-axis`. */
function Grid(props: ComponentProps<typeof parts.Grid>) {
  return (
    <parts.Grid {...props}>
      {({ columns, rows }: GridState) => (
        <>
          <svg
            aria-hidden="true"
            height="100%"
            preserveAspectRatio="none"
            style={{ inset: 0, overflow: "visible", position: "absolute" }}
            viewBox="0 0 1 1"
            width="100%"
          >
            {columns.map((tick) => (
              <line
                data-axis="x"
                data-part="line"
                data-zero={tick.value === 0 || undefined}
                key={`x-${tick.value}`}
                style={NON_SCALING}
                x1={tick.position}
                x2={tick.position}
                y1={0}
                y2={1}
              />
            ))}
            {rows.map((tick) => (
              <line
                data-axis="y"
                data-part="line"
                data-zero={tick.value === 0 || undefined}
                key={`y-${tick.value}`}
                style={NON_SCALING}
                x1={0}
                x2={1}
                y1={1 - tick.position}
                y2={1 - tick.position}
              />
            ))}
          </svg>
          {columns.map((tick) =>
            tick.label === null ? null : (
              <div
                data-axis="x"
                data-part="label"
                key={`x-${tick.value}`}
                style={{
                  left: `${tick.position * 100}%`,
                  position: "absolute",
                }}
              >
                {tick.label}
              </div>
            )
          )}
          {rows.map((tick) =>
            tick.label === null ? null : (
              <div
                data-axis="y"
                data-part="label"
                key={`y-${tick.value}`}
                style={{
                  position: "absolute",
                  top: `${(1 - tick.position) * 100}%`,
                }}
              >
                {tick.label}
              </div>
            )
          )}
        </>
      )}
    </parts.Grid>
  );
}

type HandleProps = ComponentProps<typeof parts.Handle> & {
  /** Names each axis input. Defaults to `aria-label`, followed by "X" or "Y" when the handle moves along both. */
  getAriaLabel?: (axis: "x" | "y") => string | undefined;
  /** Returns an axis input's `aria-valuetext`, from its value. */
  getAriaValueText?: (value: number, axis: "x" | "y") => string;
};

const childrenOf = (
  children: HandleProps["children"],
  state: HandleState
): ReactNode => (typeof children === "function" ? children(state) : children);

/**
 * A point on the plot that can be moved, in the axes' units, with a native
 * `<input type="range">` for each axis it moves along carrying the names.
 */
function Handle({
  "aria-label": label,
  axis = "both",
  children,
  getAriaLabel,
  getAriaValueText,
  handle,
  ...props
}: HandleProps) {
  const nameOf = useCallback(
    (along: "x" | "y") =>
      getAriaLabel?.(along) ??
      (label && axis === "both" ? `${label} ${along.toUpperCase()}` : label),
    [axis, getAriaLabel, label]
  );
  return (
    <parts.Handle {...props} axis={axis} handle={handle}>
      {(state) => (
        <>
          {childrenOf(children, state)}
          {axis === "y" ? null : (
            <parts.InputX
              getAriaLabel={nameOf}
              getAriaValueText={getAriaValueText}
              handle={handle}
            />
          )}
          {axis === "x" ? null : (
            <parts.InputY
              getAriaLabel={nameOf}
              getAriaValueText={getAriaValueText}
              handle={handle}
            />
          )}
        </>
      )}
    </parts.Handle>
  );
}

/** The parts with no look: the styled ones below wear them, and so can a look of your own. */
export const PlotPrimitive = {
  Band,
  Curve,
  Cursor: parts.Cursor,
  CursorReadout: parts.CursorReadout,
  Dot: parts.Dot,
  Grid,
  Handle,
  Line,
  Mark: parts.Mark,
  Root: parts.Root,
  Trace,
};

/**
 * How each part of the plot is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the plot's props: the React plot applies these
 * classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework. A curve or a trace given `fillTo` carries
 * `data-fill`, an area; a mark its `data-axis`; a line of the cursor its
 * `data-orientation`.
 */
export const plotParts = Object.freeze({
  plot: "rounded-xl border bg-card relative h-48 w-full touch-none select-none data-disabled:opacity-50",
  "plot-graph":
    "text-primary absolute inset-0 overflow-hidden! rounded-[inherit]",
  // The lines at the edges (0 dB, the dry sound) follow the rounded corners of the frame. A halo in the surface colour keeps a label readable over the curve without hiding any of it.
  "plot-grid":
    "text-muted-foreground rounded-[inherit] text-[10px] text-muted-foreground tabular-nums leading-none [&>svg]:overflow-hidden! [&>svg]:rounded-[inherit] [&_[data-part=line]]:stroke-border [&_[data-part=line][data-zero]]:stroke-foreground/30 [&_[data-part=label]]:z-1 [&_[data-part=label]]:px-0.5 [&_[data-part=label]]:[text-shadow:0_0_2px_var(--card),0_0_2px_var(--card),0_0_4px_var(--card)] [&_[data-part=label][data-axis=x]]:-translate-x-1/2 [&_[data-part=label][data-axis=x]]:bottom-1.5 [&_[data-part=label][data-axis=y]]:-translate-y-1/2 [&_[data-part=label][data-axis=y]]:left-2",
  "plot-curve":
    "stroke-primary stroke-[1.5px] fill-none [stroke-linecap:round] [stroke-linejoin:round]",
  "plot-curve[data-fill]": "fill-primary/15 stroke-none",
  "plot-trace":
    "stroke-primary/40 stroke-1 fill-none [stroke-linecap:round] [stroke-linejoin:round]",
  "plot-trace[data-fill]": "fill-primary/10 stroke-none",
  "plot-dot":
    "rounded-full bg-primary ring-4 ring-primary/25 size-2.5 rounded-full",
  "plot-line": "stroke-border",
  "plot-band": "fill-foreground/5",
  "plot-mark":
    "bg-card/80 px-0.5 text-muted-foreground text-[10px] tabular-nums leading-none data-[axis=x]:bottom-1.5 data-[axis=y]:left-2 data-[axis=x]:-translate-x-1/2 data-[axis=y]:-translate-y-1/2",
  "plot-handle":
    "rounded-full border-2 border-primary bg-background shadow-xs data-selected:bg-primary transition-[box-shadow] duration-150 ease-out hover:ring-4 hover:ring-ring/30 focus-within:ring-3 focus-within:ring-ring/50 data-dragging:ring-4 data-dragging:ring-ring/30 motion-reduce:transition-none size-4 cursor-grab outline-none after:absolute after:-inset-2 pointer-coarse:after:-inset-3.5 data-dragging:cursor-grabbing data-disabled:pointer-events-none",
  "plot-cursor": "group/plot-cursor",
  "plot-cursor-line":
    "bg-foreground/25 absolute opacity-0 data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=horizontal]:top-(--plot-cursor-y) data-[orientation=vertical]:left-(--plot-cursor-x) data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px group-data-[selected]/plot-cursor:opacity-100",
  "plot-cursor-readout":
    "rounded-sm bg-card/80 px-1 font-mono text-[10px] text-muted-foreground top-1.5! right-2 left-auto! tabular-nums opacity-0 group-data-[selected]/plot-cursor:opacity-100",
});

type RootProps = ComponentProps<typeof PlotPrimitive.Root>;
type HandleCallbacks = Pick<RootProps, "onValueChange" | "onValueCommit">;

/** What `useValueAtPointer` reads: the plot's element, and its axes. */
const PlotAxes = createContext<{
  axes: {
    x: PlotAxis;
    y: PlotAxis;
  };
  el: RefObject<HTMLDivElement | null>;
  /** What each handle asked to hear of its own changes. */
  handlers: RefObject<Map<string, HandleCallbacks>>;
} | null>(null);

/** The frame: give it a width and a height, draw in it with the parts below. */
function Plot({
  className,
  onValueChange,
  onValueCommit,
  ...props
}: RootProps) {
  const el = useRef<HTMLDivElement | null>(null);
  const handlers = useRef(new Map<string, HandleCallbacks>());
  // A handle hears its own changes through its props; the plot hears all of them.
  const change = useCallback<NonNullable<RootProps["onValueChange"]>>(
    (value, details) => {
      handlers.current.get(details.handle)?.onValueChange?.(value, details);
      onValueChange?.(value, details);
    },
    [onValueChange]
  );
  const commit = useCallback<NonNullable<RootProps["onValueCommit"]>>(
    (value, details) => {
      handlers.current.get(details.handle)?.onValueCommit?.(value, details);
      onValueCommit?.(value, details);
    },
    [onValueCommit]
  );
  const { maxX = 1, maxY = 1, minX = 0, minY = 0, scaleX, scaleY } = props;
  const context = useMemo(
    () => ({
      axes: {
        x: { max: maxX, min: minX, scale: scaleX ?? "linear" },
        y: { max: maxY, min: minY, scale: scaleY ?? "linear" },
      },
      el,
      handlers,
    }),
    [maxX, maxY, minX, minY, scaleX, scaleY]
  );
  return (
    <PlotAxes value={context}>
      <PlotPrimitive.Root
        className={cn(plotParts.plot, className)}
        data-slot="plot"
        onValueChange={change}
        onValueCommit={commit}
        ref={el}
        {...props}
      />
    </PlotAxes>
  );
}

/** The layer the parts draw in: it clips them to the frame's corners. */
function PlotGraph({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(plotParts["plot-graph"], className)}
      data-slot="plot-graph"
      {...props}
    />
  );
}

/** A curve: `y = fn(x)` across the plot. */
function PlotCurve({
  className,
  ...props
}: ComponentProps<typeof PlotPrimitive.Curve>) {
  return (
    <PlotPrimitive.Curve
      className={cn(plotParts["plot-curve"], className)}
      data-slot="plot-curve"
      {...props}
    />
  );
}

/** The same, filled down to `fillTo`: draw it under a `PlotCurve`. */
function PlotArea({
  className,
  ...props
}: ComponentProps<typeof PlotPrimitive.Curve>) {
  return (
    <PlotPrimitive.Curve
      className={cn(plotParts["plot-curve[data-fill]"], className)}
      data-slot="plot-curve"
      {...props}
    />
  );
}

/** A live line from a `source`, such as a spectrum: it follows the signal without re-rendering. */
function PlotTrace({
  className,
  ...props
}: ComponentProps<typeof PlotPrimitive.Trace>) {
  return (
    <PlotPrimitive.Trace
      className={cn(plotParts["plot-trace"], className)}
      data-slot="plot-trace"
      {...props}
    />
  );
}

/** The same, filled down to `fillTo`. */
function PlotTraceArea({
  className,
  ...props
}: ComponentProps<typeof PlotPrimitive.Trace>) {
  return (
    <PlotPrimitive.Trace
      className={cn(plotParts["plot-trace[data-fill]"], className)}
      data-slot="plot-trace"
      {...props}
    />
  );
}

/** Where the signal is right now: the input level on a compressor's curve. */
function PlotDot({
  className,
  ...props
}: ComponentProps<typeof PlotPrimitive.Dot>) {
  return (
    <PlotPrimitive.Dot
      className={cn(plotParts["plot-dot"], className)}
      data-slot="plot-dot"
      {...props}
    />
  );
}

/** A rule at a value: 0 dB, a cutoff, a threshold. */
function PlotLine({
  className,
  ...props
}: ComponentProps<typeof PlotPrimitive.Line>) {
  return (
    <PlotPrimitive.Line
      className={cn(plotParts["plot-line"], className)}
      data-slot="plot-line"
      {...props}
    />
  );
}

type PlotCursorProps = Omit<
  ComponentProps<typeof PlotPrimitive.Cursor>,
  "children"
> & {
  /** Turns the value under the pointer, in the axes' units, into the text shown in the corner. */
  format: (value: { x: number; y: number }) => string;
};

/** Crosshair lines and a readout of what is under the pointer, for mouse and pen. */
function PlotCursor({ className, format, ...props }: PlotCursorProps) {
  return (
    <PlotPrimitive.Cursor
      className={cn(plotParts["plot-cursor"], className)}
      data-slot="plot-cursor"
      {...props}
    >
      <div
        className={plotParts["plot-cursor-line"]}
        data-orientation="vertical"
        data-slot="plot-cursor-line"
      />
      <div
        className={plotParts["plot-cursor-line"]}
        data-orientation="horizontal"
        data-slot="plot-cursor-line"
      />
      <PlotPrimitive.CursorReadout
        className={plotParts["plot-cursor-readout"]}
        data-slot="plot-cursor-readout"
        format={format}
      />
    </PlotPrimitive.Cursor>
  );
}

/** Grid lines and labels at round values it works out from the axes: pass `x` and `y` to choose which axes, and `ticks` or `format` to choose the values and their text. */
function PlotGrid({
  className,
  ...props
}: ComponentProps<typeof PlotPrimitive.Grid>) {
  return (
    <PlotPrimitive.Grid
      className={cn(plotParts["plot-grid"], className)}
      data-slot="plot-grid"
      {...props}
    />
  );
}

/** A label at a value on an axis: "1k" under a frequency, "+12" by a gain. */
function PlotMark({
  axis,
  className,
  ...props
}: ComponentProps<typeof PlotPrimitive.Mark>) {
  return (
    <PlotPrimitive.Mark
      axis={axis}
      className={cn(plotParts["plot-mark"], className)}
      data-slot="plot-mark"
      {...props}
    />
  );
}

/** A shaded stretch of one axis. */
function PlotBand({
  className,
  ...props
}: ComponentProps<typeof PlotPrimitive.Band>) {
  return (
    <PlotPrimitive.Band
      className={cn(plotParts["plot-band"], className)}
      data-slot="plot-band"
      {...props}
    />
  );
}

type PlotHandleProps = Omit<
  ComponentProps<typeof PlotPrimitive.Handle>,
  "handle"
> &
  HandleCallbacks & {
    /** The handle's name, in what the plot reports. Defaults to one of its own. */
    handle?: string;
  };

/** A point to drag: a band, a cutoff, a threshold. Arrow keys move it too. */
function PlotHandle({
  className,
  handle,
  onValueChange,
  onValueCommit,
  ...props
}: PlotHandleProps) {
  const own = useId();
  const name = handle ?? own;
  const context = use(PlotAxes);
  useEffect(() => {
    const handlers = context?.handlers.current;
    handlers?.set(name, { onValueChange, onValueCommit });
    return () => {
      handlers?.delete(name);
    };
  }, [context, name, onValueChange, onValueCommit]);
  return (
    <PlotPrimitive.Handle
      className={cn(plotParts["plot-handle"], className)}
      data-slot="plot-handle"
      handle={name}
      {...props}
    />
  );
}

/** Turns a pointer position into a value on the plot, for adding a point where someone double-clicks. Read it inside a `Plot`. */
function useValueAtPointer() {
  const context = use(PlotAxes);
  return useCallback(
    (clientX: number, clientY: number) => {
      const rect = context?.el.current?.getBoundingClientRect();
      if (!(context && rect) || rect.width === 0 || rect.height === 0) {
        return null;
      }
      const across = Math.min(
        1,
        Math.max(0, (clientX - rect.left) / rect.width)
      );
      const up = Math.min(
        1,
        Math.max(0, 1 - (clientY - rect.top) / rect.height)
      );
      return {
        x: valueOn(context.axes.x, across),
        y: valueOn(context.axes.y, up),
      };
    },
    [context]
  );
}

export {
  Plot,
  PlotArea,
  PlotBand,
  PlotCursor,
  PlotCurve,
  PlotDot,
  PlotGraph,
  PlotGrid,
  PlotHandle,
  PlotLine,
  PlotMark,
  PlotTrace,
  PlotTraceArea,
  useValueAtPointer,
};
