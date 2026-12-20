import type { Glyph } from "@audio-ui/icons";
import {
  clock,
  contrast,
  droplet,
  fade,
  finerGrid,
  fourierTransform,
  limiter,
  loudness,
  spectrum,
  stereo,
  stft,
  wavearea,
  weighting,
} from "@audio-ui/icons/glyphs";
import type {
  WaveformFrameLook,
  WaveformSpectrogramLook,
  WaveformWaveLook,
} from "@/components/audio-ui/waveform/core";
import {
  FRAME_LOOK,
  FRAME_LOOKS,
  SPECTROGRAM_LOOK,
  SPECTROGRAM_LOOKS,
  WAVE_LOOK,
  WAVE_LOOKS,
} from "@/components/audio-ui/waveform/look";
import type { Control, Settings } from "@/lab/types";

/** A key of a look, as the bench shows it. */
export interface Entry {
  description: string;
  /** A glyph before its name. */
  icon: Glyph;
  key: string;
  label: string;
  /** What a value is called; left out, its own word. */
  names?: Record<string, string>;
  slider?: boolean;
  /** What a number is in. */
  unit?: string;
  when?: Control["when"];
}

const MAPS = {
  grey: "Grey",
  inferno: "Inferno",
  magma: "Magma",
  temperature: "Temperature",
  viridis: "Viridis",
};

/** A value as a setting writes it: a number as it reads, no FFT size as `auto`. */
const asSetting = (value: unknown) => (value === null ? "auto" : String(value));

/** A look kept in the bench's settings, as `<name>-<key>.<value>`: its controls, and its way from them and back. */
export function settingsOf<Look extends object>(
  name: string,
  initial: Look,
  looks: { [Key in keyof Look]: readonly unknown[] },
  entries: (Entry & { key: keyof Look & string })[],
  /** When its controls show: its own view alone, left out; always, `null`. */
  shown: Control["when"] | null = { key: "view", values: [name] }
) {
  /** Each key's values, the default first, as the bench reads a choice. */
  const valuesOf = (key: keyof Look) => [
    initial[key],
    ...looks[key].filter((value) => value !== initial[key]),
  ];
  const settingOf = (key: string) => `${name}-${key}`;
  return {
    controls: entries.map(
      ({ description, icon, key, label, names, slider, unit = "", when }) => ({
        description,
        icon,
        key: settingOf(key),
        label,
        options: valuesOf(key).map((value) => {
          const setting = asSetting(value);
          return {
            label: names?.[setting] ?? `${setting}${unit}`,
            value: setting,
          };
        }),
        slider,
        when: when ?? shown ?? undefined,
      })
    ) satisfies Control[],
    read: (settings: Settings) =>
      Object.fromEntries(
        entries.map(({ key }) => [
          key,
          valuesOf(key).find(
            (value) => settings[`${settingOf(key)}.${asSetting(value)}`]
          ) ?? initial[key],
        ])
      ) as Look,
    write: (look: Look): Settings =>
      Object.fromEntries(
        entries.flatMap(({ key }) =>
          valuesOf(key).map((value, index) => [
            `${settingOf(key)}.${asSetting(value)}`,
            index > 0 && value === look[key],
          ])
        )
      ),
  };
}

/** The keys of a wave's look as the bench shows them, under `name`. */
export const waveEntries = (
  name: string
): (Entry & { key: keyof WaveformWaveLook })[] => [
  {
    description:
      "What colours each stretch of the wave: its bands as red, green and blue, its lows, mids and highs each a wave of its own, where its spectrum centres, or its loudest frequency.",
    icon: droplet,
    key: "color",
    label: "colour",
    names: {
      bands: "RGB",
      centroid: "Centroid",
      dominant: "Dominant",
      layers: "Three bands",
      none: "One colour",
    },
  },
  {
    description: "The colours its frequencies take, from low to high.",
    icon: spectrum,
    key: "map",
    label: "colormap",
    names: MAPS,
    when: { key: `${name}-color`, values: ["layers", "centroid", "dominant"] },
  },
  {
    description: "How the wave is filled between its peaks.",
    icon: wavearea,
    key: "fill",
    label: "fill",
    names: {
      body: "Body",
      cloud: "Cloud",
      density: "Density",
      flat: "Flat",
      rms: "RMS",
    },
  },
  {
    description:
      "The sound's channels in a row each, or all in one, over each other, each in its own hue. Tracks keep a row each.",
    icon: stereo,
    key: "lanes",
    label: "channels",
    names: { one: "One lane", split: "A lane each" },
  },
  {
    description:
      "Zoomed out, the levels as they are heard: K as loud as it sounds (ITU-R BS.1770), A as a sound level meter weighs it (IEC 61672). Zoomed in, its samples.",
    icon: weighting,
    key: "weighting",
    label: "weighting",
    names: { a: "A", k: "K", none: "None" },
  },
];

/** The wave's look in the bench's settings. */
export const waveSettings = settingsOf<WaveformWaveLook>(
  "wave",
  WAVE_LOOK,
  WAVE_LOOKS,
  waveEntries("wave")
);

/** What stands around the sound, in the bench's settings. */
export const frameSettings = settingsOf<WaveformFrameLook>(
  "frame",
  FRAME_LOOK,
  FRAME_LOOKS,
  [
    {
      description:
        "How the time ruler marks time: ticks with their times, ticks alone, or nothing. It is pressed and dragged all the same.",
      icon: clock,
      key: "ruler",
      label: "time ruler",
      names: { labels: "Times", none: "None", ticks: "Ticks" },
    },
    {
      description:
        "The lines behind the sound, at the rulers' marks: faint, or as squared paper, twice as strong with squares between.",
      icon: finerGrid,
      key: "grid",
      label: "grid",
      names: { lines: "Lines", none: "None", paper: "Paper" },
    },
    {
      description:
        "Zoomed in, an edge the sound runs on past: it fades out there, or stops.",
      icon: fade,
      key: "edges",
      label: "edges",
      names: { cut: "Cut", faded: "Faded" },
    },
    {
      description:
        "Where the sound is at full scale or past it: a red line under the stretch, a cross where it crosses, and a tint past full scale once the levels show it.",
      icon: limiter,
      key: "clipping",
      label: "clipping",
      names: { marked: "Marked", none: "Not marked" },
    },
  ],
  { key: "view", values: ["wave", "spectrogram", "notes"] }
);

/** The spectrogram's look in the bench's settings, in audio.js's order of its menu. */
export const spectrogramSettings = settingsOf<WaveformSpectrogramLook>(
  "spectrogram",
  SPECTROGRAM_LOOK,
  SPECTROGRAM_LOOKS,
  [
    {
      description:
        "The spectrogram's colours: grey, the screen's ink, or a colormap.",
      icon: droplet,
      key: "map",
      label: "colours",
      names: MAPS,
    },
    {
      description: "How a column draws its frames.",
      icon: stft,
      key: "method",
      label: "method",
      names: { bands: "By band", frames: "Frames", reassigned: "Reassigned" },
    },
    {
      description:
        "A level's share of the range raised to it: under 1 the quiet parts show brighter.",
      icon: contrast,
      key: "gamma",
      label: "gamma",
      slider: true,
    },
    {
      description: "From the loudest down this many dB to the floor.",
      icon: loudness,
      key: "depth",
      label: "range",
      slider: true,
      unit: " dB",
    },
    {
      description:
        "Frames of this many samples; auto, 40 ms and more on a zoomed band.",
      icon: fourierTransform,
      key: "size",
      label: "FFT size",
      names: { auto: "Auto" },
      slider: true,
    },
  ]
);
