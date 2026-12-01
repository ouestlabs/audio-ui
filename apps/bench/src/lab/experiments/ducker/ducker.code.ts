import type { Settings } from "@/lab/types";

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The Ducker's code, as an app would write it for these settings. */
export function duckerCode(settings: Settings) {
  const wrapper = [
    'className="h-104 w-80"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Changes the ducker"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const panel = `<DuckerPanel
  onValueChange={setState}
  value={state}
/>`;
  const start = settings.off
    ? "{ ...duckerDevice.defaults(), enabled: false }"
    : "duckerDevice.defaults()";

  return `import { useState } from "react";
import { duckerDevice } from "@/components/audio-ui/devices/ducker/device";
import { DuckerPanel } from "@/components/audio-ui/devices/ducker/panel";

export function DuckerUnit() {
  const [state, setState] = useState(${start});

  return (
    <div ${wrapper}>
${indent(panel, "      ")}
    </div>
  );
}
`;
}
