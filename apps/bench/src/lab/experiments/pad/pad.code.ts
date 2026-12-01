import type { Settings } from "@/lab/types";

/** The pads of the bench: their names, as an app would list them. */
export const PADS = [
  { label: "Kick", value: "kick" },
  { label: "Snare", value: "snare" },
  { label: "Hat", value: "hat" },
  { label: "Clap", value: "clap" },
] as const;

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The pads' code, as an app would write it for these settings. */
export function padCode(settings: Settings) {
  const props = [
    settings.lit && 'activePads={["kick"]}',
    'aria-label="Drums"',
    `columns={${settings.row ? 4 : 2}}`,
    settings.disabled && "disabled",
    settings.cancel
      ? `onPadOn={(pad, details) => {
  if (details.source === "agent") {
    details.cancel();
    return;
  }
  play(pad, details.velocity);
}}`
      : "onPadOn={(pad, details) => play(pad, details.velocity)}",
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const wrapper = [
    'className="w-72"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Strikes the pads"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
${indent(`<Pad\n${indent(props, "  ")}\n>\n  {PADS.map((pad) => (\n    <PadItem key={pad.value} value={pad.value}>\n      {pad.label}\n    </PadItem>\n  ))}\n</Pad>`, "  ")}
</div>`;

  return `import { Pad, PadItem } from "@/components/audio-ui/pad";

const PADS = [
${PADS.map((pad) => `  { label: "${pad.label}", value: "${pad.value}" },`).join("\n")}
];

export function DrumPads({
  play,
}: {
  play: (pad: string, velocity: number) => void;
}) {
  return (
${indent(body, "    ")}
  );
}
`;
}
