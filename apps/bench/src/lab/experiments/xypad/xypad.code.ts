import type { Settings } from "@/lab/types";

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The pad's code, as an app would write it for these settings. */
export function xypadCode(settings: Settings) {
  const props = [
    'aria-label="Filter"',
    settings.disabled && "disabled",
    settings.cancel
      ? `onValueChange={(value, details) => {
  if (details.source === "agent") {
    details.cancel();
    return;
  }
  setPoint(value);
}}`
      : "onValueChange={setPoint}",
    "maxX={10_000}",
    "maxY={24}",
    "minX={20}",
    "minY={-24}",
    settings.coarse && "stepX={500}\nstepY={6}",
    "value={point}",
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const wrapper = [
    'className="size-64"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Moves the filter"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
${indent(`<XYPad\n${indent(props, "  ")}\n/>`, "  ")}
</div>`;

  return `import { useState } from "react";
import { XYPad } from "@/components/audio-ui/xypad";

export function FilterPad() {
  const [point, setPoint] = useState({ x: 1000, y: 0 });

  return (
${indent(body, "    ")}
  );
}
`;
}
