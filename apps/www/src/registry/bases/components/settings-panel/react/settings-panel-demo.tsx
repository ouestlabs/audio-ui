import {
  bandpass,
  channelEq,
  clock,
  distortion,
  highpass,
  lfo,
  lowpass,
  meter,
  phase,
  rotateCcw,
  shapes,
  waveSine,
  waveSquare,
  waveTriangle,
} from "@audio-ui/icons/glyphs";
import { useEffect } from "react";
import {
  type Settings,
  SettingsPanel,
} from "@/registry/bases/audio-ui/elements/settings-panel";
import { createSource } from "@/registry/primitives/primitive";

/** A level that wanders, as a meter's would. */
const level = createSource(0.4);

const SETTINGS = {
  cutoff: {
    defaultValue: 2400,
    format: { maximumFractionDigits: 0 },
    hint: "Where the filter starts to cut, in Hz.",
    icon: lowpass,
    max: 8000,
    min: 20,
    step: 10,
    type: "slider",
  },
  mode: {
    icon: channelEq,
    options: [
      { icon: lowpass, label: "Lowpass", value: "lowpass" },
      { icon: bandpass, label: "Bandpass", value: "bandpass" },
      { icon: highpass, label: "Highpass", value: "highpass" },
    ],
    type: "choice",
  },
  drive: {
    hint: "Saturates the signal before the filter.",
    icon: distortion,
    type: "switch",
  },
  lfo: {
    icon: lfo,
    label: "LFO",
    settings: {
      rate: {
        defaultValue: 2,
        icon: clock,
        max: 10,
        min: 0.1,
        step: 0.1,
        type: "slider",
      },
      phase: {
        defaultValue: 90,
        hint: "Where in its cycle the LFO starts.",
        icon: phase,
        step: 15,
        type: "angle",
      },
      shape: {
        icon: shapes,
        options: [
          { icon: waveSine, label: "Sine", value: "sine" },
          { icon: waveTriangle, label: "Triangle", value: "triangle" },
          { icon: waveSquare, label: "Square", value: "square" },
        ],
        type: "choice",
      },
    },
    type: "folder",
  },
  rule: { type: "separator" },
  output: { icon: meter, max: 1, min: 0, source: level, type: "monitor" },
  reset: { icon: rotateCcw, label: "Reset filter", type: "action" },
} as const satisfies Settings;

export default function SettingsPanelDemo() {
  useEffect(() => {
    const timer = setInterval(() => {
      const next = level.getSnapshot() + (Math.random() - 0.5) * 0.15;
      level.set(Math.min(0.95, Math.max(0.05, next)));
    }, 50);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="w-full max-w-xs">
      <SettingsPanel settings={SETTINGS} />
    </div>
  );
}
