import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import { pageLocale } from "@ui-sdk/core";
import {
  createSliderController,
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
  type SliderValueChangeDetails,
} from "@ui-sdk/react/slider";
import { cva, type VariantProps } from "class-variance-authority";
import {
  type ChangeEvent,
  type ComponentProps,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { readNumber, writeNumber } from "@/components/audio-ui/page-locale";

const sliderFieldVariants = cva(
  "relative flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden text-xs h-8 rounded-lg px-2.5 bg-foreground/5 inset-ring inset-ring-foreground/5 has-[:focus-visible:not([data-part=setting-field-hint])]:ring-3 has-[:focus-visible:not([data-part=setting-field-hint])]:ring-ring/50 data-disabled:opacity-50 touch-none select-none",
  {
    defaultVariants: { size: "default" },
    variants: {
      size: {
        default: "",
        sm: "h-7 px-2",
      },
    },
  }
);

/** What a slider field takes: the slider's own options (`value`, `min`, `max`, `step`, `largeStep`, `format`, `onValueChange`, `onValueCommit`), its name, and its size. */
export interface SliderFieldProps
  extends Omit<ComponentProps<typeof Slider<number>>, "children">,
    VariantProps<typeof sliderFieldVariants> {
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Its name, at the start of the field: the slider's accessible name too. */
  label: string;
  /** Where the fill starts, as a value: left out, at `min`; a pan's at 0, so that it goes left or right from the centre. */
  origin?: number;
  /** Reads what is typed, when `format` writes more than a number: the value, or `undefined` for text that is none. The typing then opens on the text `format` writes. */
  parse?: (text: string) => number | undefined;
}

/** The keys on the slider that open its value for typing. */
const TYPE_KEYS = new Set(["Enter", "F2"]);

/** The options of `format`, when it is no function: what a number is typed and read in. */
const numberFormat = (format: SliderFieldProps["format"]) =>
  typeof format === "function" ? undefined : format;

/** Where `value` stands along `[min, max]`, from 0 to 100. */
const percentOf = (value: number, min: number, max: number) =>
  max > min
    ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))
    : 0;

/**
 * A setting's field that is its slider, as a settings panel draws one: its
 * name at the start and its value at the end, over a fill from its origin to
 * the value, edge to edge, the fill's end the value. A press sets the value
 * where it is, a drag moves it, the arrows step it (Shift and the Page keys
 * by `largeStep`, Home and End to either end), and Enter or F2 opens the
 * value for typing: Enter takes it, on the step and in the range, Escape
 * leaves it. The value reads as `format` writes it,
 * to the eye and to a screen reader. Shaped as the style's input.
 */
export function SliderField({
  className,
  hint,
  icon,
  label,
  origin,
  parse,
  size,
  ...props
}: SliderFieldProps) {
  const {
    disabled,
    format,
    locale,
    max = 100,
    min = 0,
    onValueChange,
    onValueCommit,
    readOnly,
  } = props;
  // Moves the slider from the value typed in: the owner's, when it passes one.
  const [own] = useState(() => createSliderController<number>());
  const controller = props.controller ?? own;
  // The text being typed into the value, or null when it shows the value.
  const [typing, setTyping] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  // The text the typing opened on: left as it is, it changes nothing.
  const opened = useRef("");
  // Set once the typing is over, so the focus leaving the closing input takes nothing again.
  const done = useRef<boolean>(true);
  // The value the slider last told, which a value typed in commits: one held outside comes back a render later.
  const told = useRef<number | null>(null);
  const tell = useCallback(
    (value: number, details: SliderValueChangeDetails) => {
      told.current = value;
      onValueChange?.(value, details);
    },
    [onValueChange]
  );
  const close = useCallback(
    (refocus: boolean) => {
      done.current = true;
      setTyping(null);
      setRefused(false);
      if (refocus) {
        controller.focus();
      }
    },
    [controller]
  );
  /** Takes the text typed in: a number moves the slider and commits, other text is refused, or left when the focus goes. */
  const take = useCallback(
    (input: HTMLInputElement, event: Event, leaving: boolean) => {
      if (done.current) {
        return;
      }
      const text = input.value;
      if (text === opened.current) {
        close(!leaving);
        return;
      }
      const typed = parse
        ? parse(text)
        : readNumber(
            text,
            locale ?? pageLocale(input) ?? "en-US",
            numberFormat(format)
          );
      if (typed === undefined || !Number.isFinite(typed)) {
        if (leaving) {
          close(false);
        } else {
          setRefused(true);
        }
        return;
      }
      // A change the slider takes, it tells first: the value commits as told.
      if (controller.setValue(typed, { event, reason: "imperative" })) {
        onValueCommit?.(told.current ?? typed, {
          reason: "imperative",
          // A value typed in.
          source: "keyboard",
          thumb: null,
        });
      }
      close(!leaving);
    },
    [close, controller, format, locale, onValueCommit, parse]
  );
  /** Enter or F2 on the slider opens its value for typing. */
  const openKey = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (!TYPE_KEYS.has(event.key) || disabled || readOnly) {
        return;
      }
      event.preventDefault();
      done.current = false;
      setRefused(false);
      // The slider's value text is what `format` writes, which `parse` reads.
      const slider = event.target as Element;
      opened.current =
        (parse && slider.getAttribute("aria-valuetext")) ||
        writeNumber(
          controller.getValue(),
          locale ?? pageLocale(slider) ?? "en-US",
          numberFormat(format)
        );
      setTyping(opened.current);
    },
    [controller, disabled, format, locale, parse, readOnly]
  );
  const retype = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setTyping(event.currentTarget.value);
    setRefused(false);
  }, []);
  const leave = useCallback(
    (event: FocusEvent<HTMLInputElement>) =>
      take(event.currentTarget, event.nativeEvent, true),
    [take]
  );
  const typeKey = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        event.preventDefault();
        take(event.currentTarget, event.nativeEvent, false);
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      }
    },
    [close, take]
  );
  const focusTyping = useCallback((input: HTMLInputElement | null) => {
    input?.focus();
    input?.select();
  }, []);
  const from = origin === undefined ? null : percentOf(origin, min, max);
  // From the origin to the value, either way: a pan's fill leaves the centre. The track carries where it runs, which the slider leaves alone.
  const span = useCallback(
    ({ value }: { value: number | number[] }) => {
      const at = percentOf(
        Array.isArray(value) ? (value[0] ?? min) : value,
        min,
        max
      );
      return from === null
        ? undefined
        : ({
            "--slider-field-from": `${Math.min(at, from)}%`,
            "--slider-field-size": `${Math.abs(at - from)}%`,
          } as CSSProperties);
    },
    [from, max, min]
  );
  return (
    <Slider<number>
      className={cn(sliderFieldVariants({ size }), className)}
      data-part="slider-field"
      {...props}
      controller={controller}
      onValueChange={tell}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none relative z-1 min-w-0 truncate font-medium text-foreground/70"
      >
        {icon ? (
          <GlyphIcon
            aria-hidden="true"
            className="me-1.5 inline-block size-3.5 shrink-0 align-[-0.175em]"
            glyph={icon}
          />
        ) : null}
        {label}
      </span>
      {hint ? (
        <Tooltip toggleable>
          <TooltipTrigger
            aria-label={`About ${label}`}
            className="relative z-1 -ms-2 me-auto flex size-4 shrink-0 cursor-help items-center justify-center rounded-md text-muted-foreground outline-none transition-colors duration-100 before:absolute before:-inset-1.5 hover:text-foreground focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 in-data-multiline:absolute in-data-multiline:end-2.5 in-data-multiline:top-2 in-data-multiline:m-0 motion-reduce:transition-none"
            data-part="setting-field-hint"
          >
            <GlyphIcon aria-hidden="true" className="size-3.5" glyph={info} />
          </TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
      ) : null}
      <SliderControl className="absolute inset-0 cursor-ew-resize">
        <SliderTrack className="relative h-full" style={span}>
          {from === null ? (
            <SliderIndicator className="h-full bg-foreground/10 transition-[background-color] duration-100 in-data-dragging:bg-foreground/16 motion-reduce:transition-none" />
          ) : (
            <>
              <span
                aria-hidden="true"
                className="absolute top-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-foreground/25 rtl:translate-x-1/2"
                style={{ insetInlineStart: `${from}%` }}
              />
              <span
                aria-hidden="true"
                className="h-full bg-foreground/10 transition-[background-color] duration-100 in-data-dragging:bg-foreground/16 motion-reduce:transition-none absolute inset-y-0 start-(--slider-field-from) w-(--slider-field-size)"
                data-part="slider-field-fill"
              />
            </>
          )}
          {/* The value's own input, which takes the keys: the fill's end shows where it is. */}
          <SliderThumb
            aria-label={label}
            className="h-full w-px opacity-0 outline-none"
            onKeyDown={openKey}
          />
        </SliderTrack>
      </SliderControl>
      {typing === null ? (
        <SliderValue
          aria-hidden="true"
          className="pointer-events-none relative z-1 shrink-0 font-mono text-foreground tabular-nums"
        />
      ) : (
        <input
          aria-invalid={refused || undefined}
          aria-label={label}
          className="relative z-1 w-[7ch] min-w-0 shrink-0 select-text bg-transparent text-end font-mono text-foreground tabular-nums outline-none aria-invalid:text-destructive"
          data-part="slider-field-input"
          enterKeyHint="done"
          inputMode="decimal"
          onBlur={leave}
          onChange={retype}
          onKeyDown={typeKey}
          ref={focusTyping}
          value={typing}
        />
      )}
    </Slider>
  );
}

export { sliderFieldVariants };
