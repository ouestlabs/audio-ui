import type { Settings } from "@/lab/types";

/** The rows of the bench's pattern. */
export const ROWS = ["Kick", "Snare", "Hat"] as const;

/** The pattern the bench starts with: a step per column, a row per sound. */
export const PATTERN: boolean[][] = [
  [true, false, false, false, true, false, false, false],
  [false, false, false, false, true, false, false, false],
  [true, false, true, false, true, false, true, false],
];

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The sequencer's code, as an app would write it for these settings. */
export function sequencerCode(settings: Settings) {
  const props = [
    'aria-label="Pattern"',
    "beatEvery={4}",
    settings.disabled && "disabled",
    settings.cancel
      ? `onValueChange={(next, details) => {
  if (details.source === "agent") {
    details.cancel();
    return;
  }
  setPattern(next);
}}`
      : "onValueChange={setPattern}",
    'rowLabels={["Kick", "Snare", "Hat"]}',
    settings.sm && 'size="sm"',
    settings.shaded && "shadeByVelocity",
    settings.velocity && "showVelocity",
    "value={pattern}",
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const wrapper = [
    'className="w-96"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Edits the pattern"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
${indent(`<Sequencer\n${indent(props, "  ")}\n/>`, "  ")}
</div>`;

  return `import { useState } from "react";
import { Sequencer } from "@/components/audio-ui/sequencer";

const START = [
${PATTERN.map((row) => `  [${row.join(", ")}],`).join("\n")}
];

export function DrumPattern() {
  const [pattern, setPattern] = useState(START);

  return (
${indent(body, "    ")}
  );
}
`;
}
