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

/** The switch's code, as an app would write it for these settings. */
export function rockerSwitchCode(settings: Settings) {
  const props = [
    'aria-label="Power"',
    "checked={power}",
    settings.disabled && "disabled",
    settings.cancel
      ? `onCheckedChange={(checked, details) => {
  if (details.source === "agent") {
    details.cancel();
    return;
  }
  setPower(checked);
}}`
      : "onCheckedChange={setPower}",
    settings.horizontal && 'orientation="horizontal"',
    settings.sm && 'size="sm"',
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const body = `<div ${around(settings, "flex", "Turns the power")}>
${indent(`<RockerSwitch\n${indent(props, "  ")}\n/>`, "  ")}
</div>`;

  return `import { useState } from "react";
import { RockerSwitch } from "@/components/audio-ui/rocker-switch";

export function PowerSwitch() {
  const [power, setPower] = useState(true);

  return (
${indent(body, "    ")}
  );
}
`;
}
