import { lazy } from "react";
import { transportCode } from "@/lab/experiments/transport/transport.code";
import {
  frameSettings,
  spectrogramSettings,
  waveSettings,
} from "@/lab/experiments/transport/transport.look";
import {
  SCRUB_CHOICES,
  SCRUB_METHODS,
} from "@/lab/experiments/transport/transport.scrub";
import type { Experiment } from "@/lab/types";

export const transport: Experiment = {
  Bench: lazy(async () => {
    const bench = await import("@/lab/experiments/transport/transport.bench");
    return { default: bench.TransportBench };
  }),
  browserNotes: [],
  code: transportCode,
  confirm: "Changes the tempo",
  fill: true,
  controls: [
    {
      description: "Two sounds mixed, a row each: a press in one edits it.",
      key: "tracks",
      label: "tracks",
    },
    {
      description:
        "What the rows draw: the sound's shape, or its frequencies over time. Ctrl or mod and the wheel on the ruler beside it zooms them.",
      key: "view",
      label: "view",
      options: [
        { label: "Wave", value: "wave" },
        { label: "Spectrogram", value: "spectrogram" },
        { label: "Notes", value: "notes" },
      ],
    },
    {
      description:
        "How the spectrogram spaces its frequencies: by octave from 20 Hz, mel, auditory filter or hertz.",
      key: "frequencyScale",
      label: "frequency scale",
      options: [
        { label: "Log", value: "log" },
        { label: "Mel", value: "mel" },
        { label: "ERB", value: "erb" },
        { label: "Hz", value: "lin" },
      ],
      when: { key: "view", values: ["spectrogram"] },
    },
    ...spectrogramSettings.controls,
    ...waveSettings.controls,
    ...frameSettings.controls,
    {
      description:
        "What the caret plays while it is held or dragged: audio.js's ways to hear a moment. A tape is silent held still.",
      key: "scrub",
      label: "sound held",
      options: SCRUB_CHOICES.map((value) => ({
        label: value === "off" ? "Off" : SCRUB_METHODS[value],
        value,
      })),
    },
    {
      description:
        "Whether an edit is heard while it is made, as it will sound: a level, a fade, the gain line, a cue, a length, where a stretch goes.",
      key: "audition",
      label: "edit heard",
      options: [
        { label: "As it goes", value: "on" },
        { label: "Once made", value: "off" },
      ],
    },
    {
      description:
        "Marks over the sound of what an edit did, once made: its range, a level before and after, a fade's curve, what went. They stay until a press on the sound or another edit.",
      key: "guides",
      label: "guides",
      options: [
        { label: "An agent's", value: "agent" },
        { label: "Every edit's", value: "every" },
        { label: "Off", value: "off" },
      ],
    },
    {
      description:
        "Places of the sound with a name, in a strip over it. M puts one at the caret or over what is selected, a press selects its place, a drag moves it or an end of it, a double-click names it. They go with the sound an edit moves.",
      key: "markers",
      label: "markers",
    },
    {
      description: "The gain over time, as a line with points to drag.",
      key: "gainLine",
      label: "gain line",
      when: { key: "view", values: ["wave"] },
    },
  ],
  examples: [],
  id: "transport",
  name: "Transport",
  notes: [
    "A transport bar over a real sound: audio.js's engine plays one of its samples and draws its waveform; the bar plays, pauses, loops and seeks it.",
    "The bar reads a Player (a subset of the media element), so a native audio element, audio-sound or an engine of your own fit it, in React, Vue and as custom elements.",
    "Select a stretch of the sound: its corners fade it, dragged in, or crossfade over what they go through, dragged out; the pill between them sets its level. Drag the selection itself to move its audio: it goes in where it lands, with mod over what is there, with Alt as a copy. Hold Alt and drag the selection's end to change its length: an Alt-click there goes from stretch to speed to trim. Hold mod and drag one of the cues that show to stretch the sound either side of it. With the gain line on, a press on it puts a point, a drag moves it, and a double-click takes it off. audio.js makes each edit, and mod+Z takes it back. Delete takes out what is selected, K keeps it alone, and mod+C, mod+X and mod+V copy, cut and paste it at the caret, in another track too.",
    "Space plays and pauses, Home goes back to the start. Run `bun run audiojs:build` once for audio.js's engine; without it a silent player stands in.",
  ],
};
