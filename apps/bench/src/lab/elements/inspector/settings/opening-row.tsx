import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { LABEL, ROW } from "@/lab/elements/inspector/settings/row";
import { cx } from "@/lib/cx";

/** How far a press goes before it is a drag, in pixels. */
const SLOP = 4;

/** How long the row stays open once a value is chosen: the fill gets there first. */
const SETTLE = 220;

/** The focus goes where the row puts it, not where the mouse was pressed. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * A setting with a few values: its name and the value it has, and, pressed,
 * the row itself is its values, side by side: its mark is that row in small,
 * a cell for each value, where a menu's is its carets. A drag from the press chooses
 * as it is let go, a press opens the row for another, and the keys open it on
 * the focus. Nothing comes over the panel.
 */
export function OpeningRow({
  description,
  label,
  onValueChange,
  options,
  value,
}: {
  description?: string;
  label: string;
  onValueChange: (value: string | null) => void;
  options: { label: string; value: string }[];
  value: string;
}) {
  const row = useRef<HTMLDivElement>(null);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The press under way: where it began, whether the row was open then, and whether it went on as a drag. */
  const press = useRef<{
    from: number;
    moved: boolean;
    open: boolean;
  } | null>(null);
  const [open, setOpen] = useState(false);
  /** The value a drag is on, which the release chooses. */
  const [under, setUnder] = useState<string | null>(null);
  useEffect(() => () => clearTimeout(closing.current), []);

  const show = useCallback(() => {
    clearTimeout(closing.current);
    setOpen(true);
  }, []);
  const closeSoon = useCallback(() => {
    clearTimeout(closing.current);
    closing.current = setTimeout(() => setOpen(false), SETTLE);
  }, []);
  const down = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) {
        return;
      }
      press.current = { from: event.clientX, moved: false, open };
      row.current
        ?.querySelector<HTMLElement>("[data-checked]")
        ?.focus({ focusVisible: false, preventScroll: true });
      show();
    },
    [open, show]
  );
  const move = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const held = press.current;
    const element = row.current;
    if (!(held && element)) {
      return;
    }
    if (!held.moved && Math.abs(event.clientX - held.from) < SLOP) {
      return;
    }
    if (!held.moved) {
      held.moved = true;
      element.setPointerCapture(event.pointerId);
    }
    // By its place alone: the drag may leave the row.
    const parts = [...element.querySelectorAll<HTMLElement>("[data-choice]")];
    const { left, right } = element.getBoundingClientRect();
    const at = Math.min(Math.max(event.clientX, left), right - 1);
    const over = parts.find((part) => {
      const rect = part.getBoundingClientRect();
      return at >= rect.left && at < rect.right;
    });
    setUnder(over?.dataset.choice ?? null);
  }, []);
  const up = useCallback(() => {
    const held = press.current;
    press.current = null;
    if (held?.moved && under !== null) {
      onValueChange(under);
    }
    setUnder(null);
    if (held?.moved || held?.open) {
      closeSoon();
    }
  }, [closeSoon, onValueChange, under]);
  const drop = useCallback(() => {
    press.current = null;
    setUnder(null);
    closeSoon();
  }, [closeSoon]);
  const leave = useCallback((event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      clearTimeout(closing.current);
      setOpen(false);
    }
  }, []);
  const key = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) {
        event.stopPropagation();
        setOpen(false);
      } else if (event.key === "Enter") {
        setOpen(!open);
      } else if (event.key !== "Tab" && event.key !== "Escape") {
        show();
      }
    },
    [open, show]
  );

  const chosen = options.find((option) => option.value === value);
  return (
    <Field
      className={cx(
        ROW,
        "group/row cursor-pointer touch-pan-y select-none justify-between overflow-hidden has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
      )}
      data-open={open ? "" : undefined}
      onBlur={leave}
      onFocus={show}
      onKeyDown={key}
      onMouseDown={keepFocus}
      onPointerCancel={drop}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      ref={row}
      title={description}
    >
      <FieldLabel
        className={cx(
          LABEL,
          "pointer-events-none leading-none transition-[opacity,translate] duration-200 ease-out group-data-open/row:-translate-x-2 group-data-open/row:opacity-0 motion-reduce:transition-none"
        )}
      >
        {label}
      </FieldLabel>
      <span
        aria-hidden
        className="pointer-events-none flex items-center gap-2 font-medium text-foreground transition-opacity duration-150 group-data-open/row:opacity-0 motion-reduce:transition-none"
      >
        {chosen?.label}
        <span className="flex gap-0.5">
          {options.map((option) => (
            <span
              className="h-3 w-1.5 rounded-[2px] bg-foreground/15 data-chosen:bg-foreground/70"
              data-chosen={option.value === value ? "" : undefined}
              key={option.value}
            />
          ))}
        </span>
      </span>
      <SegmentedControl
        className="pointer-events-none absolute inset-0 isolate flex opacity-0 transition-opacity duration-150 group-data-open/row:pointer-events-auto group-data-open/row:opacity-100 motion-reduce:transition-none"
        onValueChange={onValueChange}
        value={under ?? value}
      >
        <SegmentedControlIndicator className="absolute inset-y-0 left-(--segmented-control-indicator-left) -z-10 w-(--segmented-control-indicator-width) rounded-lg bg-foreground/[0.12] transition-[left,width] duration-200 ease-out not-data-visible:hidden data-[activation-direction=none]:transition-none motion-reduce:transition-none" />
        {options.map((option) => (
          <SegmentedControlItem
            className="min-w-0 flex-1 cursor-pointer truncate px-2 font-medium text-foreground/60 outline-none transition-colors hover:text-foreground data-checked:text-foreground"
            data-choice={option.value}
            key={option.value}
            value={option.value}
          >
            {option.label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {description ? (
        <FieldDescription className="sr-only">{description}</FieldDescription>
      ) : null}
    </Field>
  );
}
