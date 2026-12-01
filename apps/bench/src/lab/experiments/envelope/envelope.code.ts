import type { Settings } from "@/lab/types";

/** The shape the bench starts with: a fast attack, a hold and a release. */
export const SHAPE = [
  { x: 0, y: 0 },
  { x: 0.15, y: 1 },
  { x: 0.5, y: 0.6 },
  { x: 1, y: 0 },
];

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The envelope's code, as an app would write it for these settings. */
export function envelopeCode(settings: Settings) {
  const props = [
    'aria-label="Amp"',
    settings.disabled && "disabled",
    settings.locked && "maxPoints={4}",
    settings.cancel
      ? `onValueChange={(points, details) => {
  if (details.source === "agent") {
    details.cancel();
    return;
  }
  setShape(points);
}}`
      : "onValueChange={setShape}",
    "value={shape}",
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const wrapper = [
    'className="h-40 w-80"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Edits the envelope"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
${indent(`<Envelope\n${indent(props, "  ")}\n/>`, "  ")}
</div>`;

  return `import { useState } from "react";
import { Envelope } from "@/components/audio-ui/envelope";

const START = [
${SHAPE.map((point) => `  { x: ${point.x}, y: ${point.y} },`).join("\n")}
];

export function AmpEnvelope() {
  const [shape, setShape] = useState(START);

  return (
${indent(body, "    ")}
  );
}
`;
}
