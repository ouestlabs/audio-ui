import { useState } from "react";
import { SliderField } from "@/registry/bases/audio-ui/elements/slider-field";

/** A gain in dB, its sign said. */
const decibels = (value: number) =>
  `${value > 0 ? "+" : ""}${value.toFixed(1)} dB`;

/** A share, in percent. */
const percent = (value: number) => `${Math.round(value)}%`;

/** A pan, centred or so far to the left or the right. */
const pan = (value: number) => {
  const amount = Math.abs(Math.round(value));
  if (amount === 0) {
    return "C";
  }
  return `${amount}${value < 0 ? "L" : "R"}`;
};

/** A rate, in hertz. */
const hertz = (value: number) => `${value.toFixed(2)} Hz`;

export default function SliderFieldDemo() {
  const [gain, setGain] = useState(-6);
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <SliderField
        format={decibels}
        label="Gain"
        largeStep={6}
        max={24}
        min={-36}
        onValueChange={setGain}
        step={0.5}
        value={gain}
      />
      <SliderField
        defaultValue={35}
        format={percent}
        label="Mix"
        max={100}
        min={0}
      />
      <SliderField
        defaultValue={-20}
        format={pan}
        label="Pan"
        max={50}
        min={-50}
        origin={0}
      />
      <SliderField
        defaultValue={2}
        format={hertz}
        label="Rate"
        max={10}
        min={0.05}
        size="sm"
        step={0.05}
      />
    </div>
  );
}
