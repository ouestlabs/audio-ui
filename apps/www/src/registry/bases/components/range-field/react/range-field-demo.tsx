import { useState } from "react";
import { RangeField } from "@/registry/bases/audio-ui/elements/range-field";

/** A frequency, in hertz under a thousand and in kilohertz above. */
const hertz = (value: number) =>
  value < 1000 ? `${Math.round(value)} Hz` : `${(value / 1000).toFixed(1)} kHz`;

/** A bar of the arrangement, counted from one. */
const bar = (value: number) => `Bar ${value}`;

export default function RangeFieldDemo() {
  const [band, setBand] = useState([200, 4000]);
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <RangeField
        format={hertz}
        label="Band"
        largeStep={1000}
        max={20_000}
        min={20}
        onValueChange={setBand}
        step={10}
        value={band}
      />
      <RangeField
        defaultValue={[5, 9]}
        format={bar}
        label="Loop"
        max={32}
        min={1}
        minStepsBetweenThumbs={1}
      />
      <RangeField
        defaultValue={[40, 110]}
        label="Velocity"
        max={127}
        min={1}
        size="sm"
      />
    </div>
  );
}
