import { useState } from "react";
import { XYField } from "@/registry/bases/audio-ui/elements/xy-field";

/** A cutoff, in hertz under a thousand and in kilohertz above, and a resonance. */
const filter = ({ x, y }: { x: number; y: number }) =>
  `${x < 1000 ? `${Math.round(x)} Hz` : `${(x / 1000).toFixed(1)} kHz`}, Q ${y.toFixed(1)}`;

export default function XYFieldDemo() {
  const [point, setPoint] = useState({ x: 2400, y: 4 });
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <XYField
        formatValue={filter}
        label="Filter"
        maxX={8000}
        maxY={12}
        minX={20}
        minY={0.5}
        onValueChange={setPoint}
        stepX={10}
        stepY={0.1}
        value={point}
      />
      <XYField
        defaultValue={{ x: 0, y: 0 }}
        label="Pan"
        maxX={1}
        maxY={1}
        minX={-1}
        minY={-1}
        stepX={0.01}
        stepY={0.01}
      />
    </div>
  );
}
