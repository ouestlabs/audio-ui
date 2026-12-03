import type { WaveformSpectrogramLook } from "@/components/audio-ui/waveform/core";
import {
  SPECTROGRAM_LOOK,
  SPECTROGRAM_LOOKS,
} from "@/components/audio-ui/waveform/core/look";
import type { Control, Settings } from "@/lab/types";

type Key = keyof WaveformSpectrogramLook;

/** A value as a setting writes it: a number as it reads, no FFT size as `auto`. */
const asSetting = (value: unknown) => (value === null ? "auto" : String(value));

/** Each key's values as settings, the default first, as the bench reads a choice. */
const valuesOf = (key: Key) => {
  const values = SPECTROGRAM_LOOKS[key] as readonly unknown[];
  const first = SPECTROGRAM_LOOK[key];
  return [first, ...values.filter((value) => value !== first)].map(asSetting);
};

const KEYS: readonly Key[] = ["map", "method", "gamma", "depth", "size"];

/** The setting each key of the look is kept in. */
const settingOf = (key: Key) => `spectrogram-${key}`;

const LABELS: Record<Key, string> = {
  depth: "range",
  gamma: "gamma",
  map: "colours",
  method: "method",
  size: "FFT size",
};

const DESCRIPTIONS: Record<Key, string> = {
  depth: "From the loudest down this many dB to the floor.",
  gamma:
    "A level's share of the range raised to it: under 1 the quiet parts show brighter.",
  map: "The spectrogram's colours: grey, the screen's ink, or a colormap.",
  method: "How a column draws its frames.",
  size: "Frames of this many samples; auto, 40 ms and more on a zoomed band.",
};

const labelOf = (key: Key, value: string) => {
  if (key === "depth") {
    return `${value} dB`;
  }
  if (key === "size" && value === "auto") {
    return "Auto";
  }
  if (key === "method") {
    return { bands: "By band", frames: "Frames", reassigned: "Reassigned" }[
      value
    ];
  }
  return key === "map" ? value[0]?.toUpperCase() + value.slice(1) : value;
};

/** The spectrogram's look as the bench's choices, in audio.js's order of its menu. */
export const LOOK_CONTROLS: Control[] = KEYS.map((key) => ({
  description: DESCRIPTIONS[key],
  key: settingOf(key),
  label: LABELS[key],
  when: { key: "view", value: "spectrogram" },
  slider: key === "gamma" || key === "depth" || key === "size",
  options: valuesOf(key).map((value) => ({
    label: labelOf(key, value) ?? value,
    value,
  })),
}));

/** The look the settings choose. */
export function lookOfSettings(settings: Settings): WaveformSpectrogramLook {
  const entries = KEYS.map((key) => {
    const values = SPECTROGRAM_LOOKS[key] as readonly unknown[];
    const on = valuesOf(key).find(
      (value) => settings[`${settingOf(key)}.${value}`]
    );
    const picked = values.find((each) => asSetting(each) === on);
    return [key, on === undefined ? SPECTROGRAM_LOOK[key] : picked];
  });
  return Object.fromEntries(entries) as WaveformSpectrogramLook;
}

/** The settings a look writes: each choice on, the others and the defaults off. */
export function settingsOfLook(look: WaveformSpectrogramLook): Settings {
  return Object.fromEntries(
    KEYS.flatMap((key) =>
      valuesOf(key).map((value, index) => [
        `${settingOf(key)}.${value}`,
        index > 0 && value === asSetting(look[key]),
      ])
    )
  );
}
