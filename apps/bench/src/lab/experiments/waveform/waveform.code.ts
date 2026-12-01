import type { Settings } from "@/lab/types";

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The waveform's code, as an app would write it for these settings. */
export function waveformCode(settings: Settings) {
  const props = [
    'aria-label="Track"',
    settings.disabled && "disabled",
    "duration={audio.duration}",
    settings.cancel
      ? `onValueChange={(seconds, details) => {
  if (details.source === "agent") {
    details.cancel();
    return;
  }
  seek(seconds);
}}`
      : "onValueChange={seek}",
    "value={time}",
    "values={peaks}",
    settings.playhead && 'variant="playhead"',
  ]
    .filter((prop) => typeof prop === "string")
    .join("\n");
  const wrapper = [
    'className="h-24 w-96"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Seeks the track"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
${indent(`<Waveform\n${indent(props, "  ")}\n/>`, "  ")}
</div>`;

  return `import { Waveform } from "@/components/audio-ui/waveform";

export function TrackWaveform({
  audio,
  peaks,
  seek,
  time,
}: {
  audio: HTMLAudioElement;
  peaks: number[];
  seek: (seconds: number) => void;
  time: number;
}) {
  return (
${indent(body, "    ")}
  );
}
`;
}
