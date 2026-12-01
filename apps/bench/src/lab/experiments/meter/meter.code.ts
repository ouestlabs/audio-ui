import type { Settings } from "@/lab/types";

/** The scale of the marks, in decibels. */
export const MARKS = [-40, -24, -12, -6, 0];

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The meter's code, as an app would write it for these settings. */
export function meterCode(settings: Settings) {
  const props = [
    'aria-label="Master"',
    settings.marks && "marks={MARKS}",
    settings.horizontal && 'orientation="horizontal"',
    settings.warn && "warnThreshold={-10}",
    settings.peaks && "peak={[-6, -10]}",
    settings.live ? "source={levels}" : "value={[-9, -14]}",
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const wrapper = [
    settings.horizontal ? 'className="h-10 w-64"' : 'className="h-48"',
    settings.rtl && 'dir="rtl"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
${indent(`<Meter\n${indent(props, "  ")}\n/>`, "  ")}
</div>`;
  const live = settings.live
    ? `import type { MeterSource } from "@/components/audio-ui/meter/core";\n`
    : "";
  const argument = settings.live ? "{ levels }: { levels: MeterSource }" : "";

  const marks = settings.marks
    ? `\nconst MARKS = [${MARKS.join(", ")}];\n`
    : "";

  return `${live}import { Meter } from "@/components/audio-ui/meter";
${marks}
export function MasterMeter(${argument}) {
  return (
${indent(body, "    ")}
  );
}
`;
}
