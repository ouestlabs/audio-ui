import { useState } from "react";
import { ColorField } from "@/registry/bases/audio-ui/elements/color-field";

/** A palette for tracks, in hex. */
const PALETTE = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#84cc16",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
];

export default function ColorFieldDemo() {
  const [color, setColor] = useState("#3b82f6");
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <ColorField
        label="Track"
        onValueChange={setColor}
        swatches={PALETTE}
        value={color}
      />
      <ColorField
        alpha
        defaultValue="oklch(0.7 0.15 150 / 0.8)"
        format="oklch"
        label="Clip"
      />
    </div>
  );
}
