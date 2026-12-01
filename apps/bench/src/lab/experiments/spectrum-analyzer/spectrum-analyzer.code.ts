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
export function spectrumAnalyzerCode(settings: Settings) {
  const body = `<div ${around(settings, "h-40 w-96")}>
${indent(`<SpectrumAnalyzer${settings.peaks ? " peakHold" : ""} source={spectrum} />`, "  ")}
</div>`;

  return `import { SpectrumAnalyzer } from "@/components/audio-ui/spectrum-analyzer";

export function OutputSpectrum() {
  return (
${indent(body, "    ")}
  );
}
`;
}
