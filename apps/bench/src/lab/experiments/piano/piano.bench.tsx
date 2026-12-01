import { useCallback, useState } from "react";
import { Piano } from "@/components/audio-ui/piano";
import { Result } from "@/lab/experiments/result";
import type { BenchChange, BenchProps } from "@/lab/types";

const HELD = [60, 64];
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/** A pitch as a musician names it: 60 is C4. */
const nameOf = (pitch: number) =>
  `${NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;

/** One octave of keys, and the last note the app was told. */
export function PianoBench({ confirm, onChange, settings }: BenchProps) {
  const [told, setTold] = useState("Nothing yet");

  const play = useCallback(
    (pitch: number, details: BenchChange & { velocity: number }) => {
      if (onChange(details)) {
        setTold(`${nameOf(pitch)} at ${Math.round(details.velocity * 100)} %`);
      }
    },
    [onChange]
  );
  return (
    <div className="flex flex-col items-center gap-10">
      <div
        className={settings.vertical ? "h-96 w-32" : "h-32 w-96"}
        data-agent-confirm={confirm}
      >
        <Piano
          activeNotes={settings.held ? HELD : undefined}
          aria-label="Keys"
          disabled={settings.disabled}
          maxPitch={72}
          minPitch={60}
          onNoteOn={play}
          orientation={settings.vertical ? "vertical" : "horizontal"}
        />
      </div>
      <Result label="Last note" value={told} />
    </div>
  );
}
