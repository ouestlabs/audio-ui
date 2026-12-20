import { fit, width as widthGlyph } from "@audio-ui/icons/glyphs";
import { useCallback, useState } from "react";
import { SliderField } from "@/components/audio-ui/slider-field";
import { ChoiceControl } from "@/lab/elements/inspector/settings/control-field";
import { widthLimits } from "@/lab/lib/width";

const CHOICES = [
  { label: "Auto", value: "auto" },
  { label: "Custom", value: "custom" },
];

const inPixels = (width: number) => `${width} px`;

/** The bench's width: its own, or one in pixels, dragged or typed, shown on the bench as it changes. */
export function WidthControl({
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
    (value: number) => {
      setDraft(value);
      onWidthPreview(value);
    },
    [onWidthPreview]
  );
  return (
    <>
      <ChoiceControl
        icon={widthGlyph}
        label="Width"
        onValueChange={choose}
        options={CHOICES}
        value={width === null ? "auto" : "custom"}
      />
      {draft === null ? null : (
        <SliderField
          format={inPixels}
          icon={fit}
          label="Pixels"
          largeStep={40}
          max={widthLimits.max}
          min={widthLimits.min}
          onValueChange={change}
          onValueCommit={onWidthChange}
          value={draft}
        />
      )}
    </>
  );
}
