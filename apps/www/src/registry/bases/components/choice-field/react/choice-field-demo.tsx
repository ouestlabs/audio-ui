import { useState } from "react";
import { ChoiceField } from "@/registry/bases/audio-ui/elements/choice-field";
import { SliderField } from "@/registry/bases/audio-ui/elements/slider-field";

const SLOPES = [
  { label: "12", value: "12" },
  { label: "24", value: "24" },
  { label: "36", value: "36" },
  { label: "48", value: "48" },
];

const DETECTORS = [
  { label: "peak", value: "peak" },
  { label: "rms", value: "rms" },
];

const CURVES = [
  { label: "lin", value: "linear" },
  { label: "log", value: "logarithmic" },
  { label: "exp", value: "exponential" },
];

/** A frequency in hertz, as a cutoff reads. */
const hertz = (value: number) =>
  value >= 1000 ? `${(value / 1000).toFixed(1)} kHz` : `${value} Hz`;

export default function ChoiceFieldDemo() {
  const [slope, setSlope] = useState("24");
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <SliderField
        defaultValue={1200}
        format={hertz}
        label="Cutoff"
        max={8000}
        min={100}
        step={100}
      />
      <ChoiceField
        label="Slope"
        onValueChange={setSlope}
        options={SLOPES}
        value={slope}
      />
      <ChoiceField defaultValue="peak" label="Detector" options={DETECTORS} />
      <ChoiceField
        defaultValue="linear"
        label="Curve"
        options={CURVES}
        size="sm"
      />
    </div>
  );
}
