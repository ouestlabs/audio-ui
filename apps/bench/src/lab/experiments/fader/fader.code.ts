import type { Settings } from "@/lab/types";

/** The scale of the marks, in decibels. */
export const MARKS = [-60, -24, -12, 0, 6];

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
  setVolume(value);
}}`
    : "onValueChange={setVolume}";

/** The fader's code, as an app would write it for these settings. */
export function faderCode(settings: Settings) {
  const props = [
    'aria-label="Volume"',
    settings.disabled && "disabled",
    settings.editable && "editableValue",
    "formatValue={formatDb}",
    settings.marks && "marks={MARKS}",
    "max={6}",
    "min={-60}",
    changeHandler(settings.cancel),
    settings.horizontal && 'orientation="horizontal"',
    settings.coarse ? "step={6}" : "step={1}",
    "value={volume}",
    'valueLabel="always"',
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const wrapper = [
    settings.horizontal ? 'className="w-64"' : 'className="h-48"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Sets the volume"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
${indent(`<Fader\n${indent(props, "  ")}\n/>`, "  ")}
</div>`;
  const marks = settings.marks
    ? `\nconst MARKS = [${MARKS.join(", ")}];\n`
    : "";

  return `import { useState } from "react";
import { Fader } from "@/components/audio-ui/fader";
${marks}
const formatDb = (value: number) =>
  value <= -60 ? "-∞ dB" : \`\${value > 0 ? "+" : ""}\${value} dB\`;

export function ChannelVolume() {
  const [volume, setVolume] = useState(0);

  return (
${indent(body, "    ")}
  );
}
`;
}
