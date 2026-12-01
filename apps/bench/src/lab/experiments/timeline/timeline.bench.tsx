import { useCallback, useState } from "react";
import {
  Timeline,
  TimelineClip,
  TimelineLane,
  TimelinePlayhead,
  TimelineRuler,
  TimelineTrack,
  TimelineViewport,
} from "@/components/audio-ui/timeline";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

const START = 4;
const CLIP = { fadeIn: 0, fadeOut: 0, length: 4, offset: 0, start: 0 };

/** A track with one clip and the position, and the last one the app was told. */
export function TimelineBench({ confirm, onChange, settings }: BenchProps) {
  const [told, setTold] = useState("Nothing yet");

  const moved = useCallback(
    (position: number, details: BenchChange) => {
      if (onChange(details)) {
        setTold(`Step ${position}`);
      }
    },
    [onChange]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div className="w-[32rem]" data-agent-confirm={confirm}>
        <Timeline
          defaultPosition={START}
          disabled={settings.disabled}
          duration={16}
          onPositionChange={moved}
          snapStep={1}
        >
          <TimelineViewport>
            <TimelineRuler aria-label="Position" className="h-6" />
            <TimelineTrack aria-label="Drums" track="drums">
              <TimelineLane className="h-14 flex-1">
                <TimelinePlayhead />
                <TimelineClip aria-label="Kick loop" clip="kick" value={CLIP} />
              </TimelineLane>
            </TimelineTrack>
          </TimelineViewport>
        </Timeline>
      </div>
      <Result label="Last position" value={told} />
    </div>
  );
}
