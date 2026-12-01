import type { Settings } from "@/lab/types";

/** The scale of the marks, in hertz. */
export const MARKS = [20, 100, 1000, 10_000, 20_000];

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The change callback of the code: the app's own, or one that refuses the agent. */
const changeHandler = (cancels: boolean) =>
  cancels
    ? `onValueChange={(value, details) => {
  if (details.source === "agent") {
    details.cancel();
    return;
  }
  setCutoff(value);
}}`
    : "onValueChange={setCutoff}";

/** The knob's code, as an app would write it for these settings. */
export function knobCode(settings: Settings) {
  const props = [
    'aria-label="Cutoff"',
    settings.disabled && "disabled",
    settings.editable && "editableValue",
    "formatValue={formatHz}",
    settings.marks && "marks={MARKS}",
    "max={20_000}",
    "min={20}",
    changeHandler(settings.cancel),
    settings.log && 'scale="log"',
    settings.coarse ? "step={100}" : "step={1}",
    "value={cutoff}",
    'valueLabel="always"',
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const wrapper = [
    'className="flex flex-col items-center gap-3"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Sets the cutoff"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
${indent(`<Knob\n${indent(props, "  ")}\n/>`, "  ")}
</div>`;
  const marks = settings.marks
    ? `\nconst MARKS = [${MARKS.join(", ")}];\n`
    : "";

  return `import { useState } from "react";
import { Knob } from "@/components/audio-ui/knob";
${marks}
const formatHz = (value: number) =>
  value >= 1000
    ? \`\${(value / 1000).toFixed(1)} kHz\`
    : \`\${Math.round(value)} Hz\`;

export function FilterCutoff() {
  const [cutoff, setCutoff] = useState(1000);

  return (
${indent(body, "    ")}
  );
}
`;
}
