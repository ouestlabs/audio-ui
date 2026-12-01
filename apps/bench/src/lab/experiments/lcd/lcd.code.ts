import type { Settings } from "@/lab/types";

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The attributes around the component: its direction, and the guard that hides a value from an agent. */
const around = (settings: Settings, size: string) =>
  [
    `className="${size}"`,
    settings.rtl && 'dir="rtl"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");

/** The code, as an app would write it for these settings. */
export function lcdCode(settings: Settings) {
  const body = `<div ${around(settings, "flex")}>
${indent(`<Lcd label="Preset"${settings.live ? " live" : ""}${settings.sm ? ' size="sm"' : ""}>\n  012 Warm Pad\n</Lcd>`, "  ")}
</div>`;

  return `import { Lcd } from "@/components/audio-ui/lcd";

export function PresetScreen() {
  return (
${indent(body, "    ")}
  );
}
`;
}
