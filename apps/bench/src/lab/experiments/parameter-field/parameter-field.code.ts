import type { Settings } from "@/lab/types";

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The attributes around the component: its direction, and the guards an agent meets. */
const around = (settings: Settings, size: string, confirm: string) =>
  [
    `className="${size}"`,
    settings.rtl && 'dir="rtl"',
    settings.confirm && `data-agent-confirm="${confirm}"`,
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");

/** The field's code, as an app would write it for these settings. */
export function parameterFieldCode(settings: Settings) {
  const props = [
    settings.disabled && "disabled",
    'label="Gain"',
    "max={24}",
    "min={-36}",
    "onValueChange={setGain}",
    "precision={1}",
    settings.sm && 'size="sm"',
    "step={0.1}",
    settings.steppers && "steppers",
    'unit="dB"',
    "value={gain}",
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const body = `<div ${around(settings, "w-48", "Sets the gain")}>
${indent(`<ParameterField\n${indent(props, "  ")}\n/>`, "  ")}
</div>`;

  return `import { useState } from "react";
import { ParameterField } from "@/components/audio-ui/parameter-field";

export function GainField() {
  const [gain, setGain] = useState(-6);

  return (
${indent(body, "    ")}
  );
}
`;
}
