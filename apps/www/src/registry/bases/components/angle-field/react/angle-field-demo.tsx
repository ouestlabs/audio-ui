import { useState } from "react";
import { AngleField } from "@/registry/bases/audio-ui/elements/angle-field";

export default function AngleFieldDemo() {
  const [azimuth, setAzimuth] = useState(135);
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <AngleField label="Azimuth" onValueChange={setAzimuth} value={azimuth} />
      <AngleField defaultValue={90} label="LFO phase" step={15} />
      <AngleField defaultValue={0} label="Rotation" size="sm" />
    </div>
  );
}
