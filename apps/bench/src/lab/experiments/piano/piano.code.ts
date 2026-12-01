import type { Settings } from "@/lab/types";

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The keyboard's code, as an app would write it for these settings. */
export function pianoCode(settings: Settings) {
  const props = [
    settings.held && "activeNotes={[60, 64]}",
    'aria-label="Keys"',
    settings.disabled && "disabled",
    "maxPitch={72}",
    "minPitch={60}",
    "onNoteOff={stop}",
    "onNoteOn={play}",
    settings.vertical && 'orientation="vertical"',
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const wrapper = [
    settings.vertical ? 'className="h-96 w-32"' : 'className="h-32 w-96"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Plays the keys"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
${indent(`<Piano\n${indent(props, "  ")}\n/>`, "  ")}
</div>`;

  return `import { Piano } from "@/components/audio-ui/piano";

export function Keys({
  play,
  stop,
}: {
  play: (pitch: number) => void;
  stop: (pitch: number) => void;
}) {
  return (
${indent(body, "    ")}
  );
}
`;
}
