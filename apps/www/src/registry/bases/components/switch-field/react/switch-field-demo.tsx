import { useState } from "react";
import { SliderField } from "@/registry/bases/audio-ui/elements/slider-field";
import { SwitchField } from "@/registry/bases/audio-ui/elements/switch-field";

/** A delay's time, in milliseconds. */
const milliseconds = (value: number) => `${Math.round(value)} ms`;

export default function SwitchFieldDemo() {
  const [bypass, setBypass] = useState(false);
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <SliderField
        defaultValue={375}
        format={milliseconds}
        label="Time"
        max={2000}
        min={1}
      />
      <SwitchField
        checked={bypass}
        label="Bypass"
        onCheckedChange={setBypass}
      />
      <SwitchField defaultChecked label="Sync to tempo" />
      <SwitchField label="Soft clip" size="sm" />
    </div>
  );
}
