import { useState } from "react";
import { ChoiceField } from "@/registry/bases/audio-ui/elements/choice-field";
import { SelectField } from "@/registry/bases/audio-ui/elements/select-field";

const TYPES = [
  { label: "lowpass", value: "lowpass" },
  { label: "highpass", value: "highpass" },
  { label: "bandpass", value: "bandpass" },
  { label: "notch", value: "notch" },
  { label: "peaking", value: "peaking" },
  { label: "lowshelf", value: "lowshelf" },
  { label: "highshelf", value: "highshelf" },
];

const WINDOWS = [
  { label: "Hann", value: "hann" },
  { label: "Hamming", value: "hamming" },
  { label: "Blackman", value: "blackman" },
  { label: "Blackman-Harris", value: "blackman-harris" },
  { label: "Rectangular", value: "rectangular" },
];

const SIZES = [
  { label: "1024", value: "1024" },
  { label: "2048", value: "2048" },
  { label: "4096", value: "4096" },
];

export default function SelectFieldDemo() {
  const [type, setType] = useState("lowpass");
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <SelectField
        label="Type"
        onValueChange={setType}
        options={TYPES}
        value={type}
      />
      <SelectField defaultValue="hann" label="Window" options={WINDOWS} />
      <ChoiceField defaultValue="2048" label="Size" options={SIZES} />
    </div>
  );
}
