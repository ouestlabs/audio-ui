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
export function tunerCode(settings: Settings) {
  const body = `<div ${around(settings, "w-72")}>
${indent("<TunerDisplay source={pitch} />", "  ")}
</div>`;

  return `import { TunerDisplay } from "@/components/audio-ui/tuner";

export function GuitarTuner() {
  return (
${indent(body, "    ")}
  );
}
`;
}
