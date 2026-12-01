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
export function needleMeterCode(settings: Settings) {
  const body = `<div ${around(settings, "w-64")}>
${indent(`<NeedleMeter aria-label="Output" reference={-18} source={levels} />`, "  ")}
</div>`;

  return `import { NeedleMeter } from "@/components/audio-ui/needle-meter";\nimport type { Source } from "@/components/audio-ui/primitive";

export function OutputMeter() {
  return (
${indent(body, "    ")}
  );
}
`;
}
