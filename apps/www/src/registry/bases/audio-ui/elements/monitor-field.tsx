import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import { cva, type VariantProps } from "class-variance-authority";
import { useEffect, useRef, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/registry/lib/utils";
import { Plot } from "@/registry/primitives/plot/react";
import { createSource, type Source } from "@/registry/primitives/primitive";

const monitorFieldVariants = cva("cn-setting-field cn-monitor-field", {
  defaultVariants: { size: "default" },
  variants: {
    size: {
      default: "",
      sm: "cn-setting-field-size-sm",
    },
  },
});

/** What a monitor field takes: its name, the value it reads, the range it draws, how the value is written, how much it keeps, and its size. */
export interface MonitorFieldProps
  extends VariantProps<typeof monitorFieldVariants> {
  className?: string;
  /** Writes the value at the field's end. @default two digits after the point */
  format?: (value: number) => string;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** How often it reads `source`, in ms. @default 50 */
  interval?: number;
  /** Its name, at the start of the field. */
  label: string;
  /** The value at the top of the field. @default 1 */
  max?: number;
  /** The value at its foot. @default 0 */
  min?: number;
  /** How many readings it draws, the oldest first. @default 64 */
  samples?: number;
  /** The value it watches: a level, a CPU load, a modulation, read without a render. */
  source: Source<number>;
}

const twoDigits = (value: number) => value.toFixed(2);

/**
 * A value that moves, as a field: its name at the start, the latest reading
 * at the end, the readings of the last moments drawn behind them, from `min`
 * at the foot to `max` at the top, the newest at the end. Read only. It
 * follows its source on the animation frame, writing the text and the line
 * without a render.
 */
export function MonitorField({
  className,
  format = twoDigits,
  interval = 50,
  hint,
  icon,
  label,
  max = 1,
  min = 0,
  samples = 64,
  size,
  source,
}: MonitorFieldProps) {
  const [history] = useState(() =>
    createSource<Float32Array>(
      new Float32Array(samples).fill(source.getSnapshot())
    )
  );
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let readings = history.getSnapshot();
    if (readings.length !== samples) {
      readings = new Float32Array(samples).fill(source.getSnapshot());
    }
    const node = text.current?.firstChild ?? null;
    let last = Number.NEGATIVE_INFINITY;
    let frame = 0;
    // One reading an interval, on the frame: the line shifts by one, the text is the latest.
    const read = (now: number) => {
      frame = requestAnimationFrame(read);
      if (now - last < interval) {
        return;
      }
      last = now;
      const value = source.getSnapshot();
      readings.copyWithin(0, 1);
      readings[readings.length - 1] = value;
      history.set(readings);
      if (node) {
        (node as Text).data = format(value);
      }
    };
    frame = requestAnimationFrame(read);
    return () => cancelAnimationFrame(frame);
  }, [format, history, interval, samples, source]);
  return (
    <div
      className={cn(monitorFieldVariants({ size }), className)}
      data-part="monitor-field"
      data-size={size ?? "default"}
    >
      <Plot.Root
        aria-hidden="true"
        className="cn-monitor-field-plot"
        maxX={1}
        maxY={max}
        minX={0}
        minY={min}
      >
        <Plot.Trace
          className="cn-monitor-field-area"
          fillTo={min}
          source={history}
        />
        <Plot.Trace className="cn-monitor-field-line" source={history} />
      </Plot.Root>
      <span className="cn-setting-field-label">
        {icon ? (
          <GlyphIcon
            aria-hidden="true"
            className="cn-setting-field-icon"
            glyph={icon}
          />
        ) : null}
        {label}
      </span>
      {hint ? (
        <Tooltip toggleable>
          <TooltipTrigger
            aria-label={`About ${label}`}
            className="cn-setting-field-hint"
            data-part="setting-field-hint"
          >
            <GlyphIcon aria-hidden="true" className="size-3.5" glyph={info} />
          </TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
      ) : null}
      <span className="cn-monitor-field-value" ref={text}>
        {format(source.getSnapshot())}
      </span>
    </div>
  );
}

export { monitorFieldVariants };
