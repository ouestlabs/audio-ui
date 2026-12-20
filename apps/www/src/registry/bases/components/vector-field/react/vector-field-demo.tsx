import { useState } from "react";
import { VectorField } from "@/registry/bases/audio-ui/elements/vector-field";

export default function VectorFieldDemo() {
  const [position, setPosition] = useState([0, 1.5, -2]);
  return (
    <div className="grid w-full max-w-sm gap-1.5">
      <VectorField
        label="Position"
        max={10}
        min={-10}
        onValueChange={setPosition}
        step={0.1}
        value={position}
      />
      <VectorField
        defaultValue={[640, 360]}
        label="Size"
        labels={["W", "H"]}
        linkable
        max={4096}
        min={1}
      />
      <VectorField
        defaultValue={[0.2, 0.8]}
        label="Spread"
        labels={["L", "R"]}
        max={1}
        min={0}
        size="sm"
        step={0.01}
      />
    </div>
  );
}
