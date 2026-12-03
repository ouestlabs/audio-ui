import { ArrowsHorizontalIcon } from "@phosphor-icons/react";
import { type FocusEvent, useCallback, useState } from "react";
import {
  NumberInput,
  NumberInputControl,
  NumberInputGroup,
  NumberInputScrubArea,
  NumberInputScrubAreaCursor,
} from "@/components/ui/number-input/react";
import { ChoiceRow } from "@/lab/elements/inspector/settings/choice-row";
import { LABEL, ROW } from "@/lab/elements/inspector/settings/row";
import { widthLimits } from "@/lab/lib/width";
import { cx } from "@/lib/cx";

const CHOICES = [
  { label: "Auto", value: "auto" },
  { label: "Custom", value: "custom" },
];

/** The bench's width: its own, or one in pixels, typed or scrubbed, shown on the bench as it changes. */
export function WidthRow({
  onWidthChange,
  onWidthPreview,
  width,
}: {
  onWidthChange: (width: number | null) => void;
  onWidthPreview: (width: number) => void;
  width: number | null;
}) {
  const [draft, setDraft] = useState(width);
  const [applied, setApplied] = useState(width);
  const [revision, setRevision] = useState(0);
  if (applied !== width) {
    setApplied(width);
    setDraft(width);
  }

  const choose = useCallback(
    (value: string) => {
      onWidthChange(value === "auto" ? null : widthLimits.initial);
    },
    [onWidthChange]
  );
  const change = useCallback(
    (value: number | null, details: { reason: string }) => {
      setDraft(value);
      if (value !== null && details.reason !== "input-change") {
        onWidthPreview(value);
      }
    },
    [onWidthPreview]
  );
  const commit = useCallback(
    (value: number | null) => {
      if (value !== null) {
        onWidthChange(value);
      }
    },
    [onWidthChange]
  );
  // An emptied field gets the width back: it keeps the last one that was set.
  const leave = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      if (event.currentTarget.value.trim() !== "") {
        return;
      }
      setTimeout(() => {
        setDraft(width);
        setRevision((count) => count + 1);
      }, 0);
    },
    [width]
  );

  return (
    <>
      <ChoiceRow
        label="Width"
        onValueChange={choose}
        options={CHOICES}
        value={width === null ? "auto" : "custom"}
      />
      {width === null ? null : (
        <NumberInput
          className={cx(ROW, "pe-1.5")}
          key={revision}
          largeStep={40}
          max={widthLimits.max}
          min={widthLimits.min}
          onValueChange={change}
          onValueCommit={commit}
          value={draft}
        >
          <span aria-hidden className={LABEL}>
            pixels
          </span>
          <NumberInputGroup className="ms-auto h-6.5 w-28 bg-transparent">
            <NumberInputScrubArea
              className="flex h-full shrink-0 cursor-ew-resize touch-none items-center px-2 font-normal text-muted-foreground hover:text-foreground data-scrubbing:text-foreground"
              pixelsPerStep={1}
            >
              <span aria-hidden>W</span>
              <NumberInputScrubAreaCursor>
                <ArrowsHorizontalIcon
                  aria-hidden
                  className="-mt-2 -ml-2 size-4"
                />
              </NumberInputScrubAreaCursor>
            </NumberInputScrubArea>
            <NumberInputControl
              aria-label="Width in pixels"
              className="cursor-text text-start"
              onBlur={leave}
            />
            <span
              aria-hidden
              className="select-none pe-2 text-muted-foreground text-sm"
            >
              px
            </span>
          </NumberInputGroup>
        </NumberInput>
      )}
    </>
  );
}
