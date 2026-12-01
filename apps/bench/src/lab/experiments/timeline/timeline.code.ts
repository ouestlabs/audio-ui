import type { Settings } from "@/lab/types";

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The timeline's code, as an app would write it for these settings. */
export function timelineCode(settings: Settings) {
  const wrapper = [
    'className="w-[32rem]"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Moves the position"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
  <Timeline
    duration={16}${settings.disabled ? "\n    disabled" : ""}
    onPositionChange={setPosition}
    position={position}
    snapStep={1}
  >
    <TimelineViewport>
      <TimelineRuler aria-label="Position" className="h-6" />
      <TimelineTrack aria-label="Drums" track="drums">
        <TimelineLane className="h-14 flex-1">
          <TimelinePlayhead />
          <TimelineClip aria-label="Kick loop" clip="kick" value={clip} />
        </TimelineLane>
      </TimelineTrack>
    </TimelineViewport>
  </Timeline>
</div>`;

  return `import { useState } from "react";
import {
  Timeline,
  TimelineClip,
  TimelineLane,
  TimelinePlayhead,
  TimelineRuler,
  TimelineTrack,
  TimelineViewport,
} from "@/components/audio-ui/timeline";

export function Arrangement() {
  const [position, setPosition] = useState(4);
  const clip = { length: 4, start: 0 };

  return (
${indent(body, "    ")}
  );
}
`;
}
