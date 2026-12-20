import {
  automation,
  headphones,
  locator,
  measure,
  scope,
  scrub,
  spectral,
  tracks,
} from "@audio-ui/icons/glyphs";
import { lazy } from "react";
import { audioEditorCode } from "@/lab/experiments/audio-editor/audio-editor.code";
import {
  frameSettings,
  spectrogramSettings,
  waveSettings,
} from "@/lab/experiments/audio-editor/audio-editor.look";
import {
  SCRUB_CHOICES,
  SCRUB_METHODS,
} from "@/lab/experiments/audio-editor/audio-editor.scrub";
import { choose } from "@/lab/lib/search";
import type { Experiment } from "@/lab/types";

/** The sound alone, with no tracks. */
const alone = { tracks: false };
const VIEWS = ["wave", "spectrogram", "notes"] as const;

export const audioEditor: Experiment = {
  Bench: lazy(async () => {
    const bench = await import(
      "@/lab/experiments/audio-editor/audio-editor.bench"
    );
    return { default: bench.AudioEditorBench };
  }),
  browserNotes: [],
  code: audioEditorCode,
  confirm: "Changes the tempo",
  fill: true,
  controls: [
    {
      description: "Two sounds mixed, a row each: a press in one edits it.",
      icon: tracks,
      key: "tracks",
      label: "tracks",
    },
    {
      description:
        "What the rows draw: the sound's shape, or its frequencies over time. Ctrl or mod and the wheel on the ruler beside it zooms them.",
      icon: scope,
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
      icon: spectral,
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
      icon: scrub,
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
      icon: headphones,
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
      icon: measure,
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
      icon: locator,
      key: "markers",
      label: "markers",
    },
    {
      description: "The gain over time, as a line with points to drag.",
      icon: automation,
      key: "gainLine",
      label: "gain line",
      when: { key: "view", values: ["wave"] },
    },
  ],
  examples: [
    {
      description: "The first second and a half fades in, its curve a cosine.",
      label: "Fade in the start",
      settings: alone,
      steps: [
        { action: "setSelection", args: [[0, 1.5]], ref: "Song" },
        { action: "fade", args: ["in", 1.5, "cos"], ref: "Song" },
      ],
    },
    {
      description: "Two seconds 6 dB quieter, its guides over the sound.",
      label: "Quieter by 6 dB",
      settings: alone,
      steps: [
        { action: "setSelection", args: [[2, 4]], ref: "Song" },
        { action: "gain", args: [-6], ref: "Song" },
      ],
    },
    {
      description:
        "A second of the chime carried into the handpan's track, over what is there.",
      label: "Carry into another track",
      settings: { tracks: true },
      steps: [
        { action: "setTrack", args: ["Chime"], ref: "Song" },
        { action: "setSelection", args: [[1, 2]], ref: "Song" },
        { action: "move", args: [4, { into: "Handpan" }], ref: "Song" },
      ],
    },
    {
      description: "A second taken out of both tracks at once.",
      label: "Delete through both tracks",
      settings: { tracks: true },
      steps: [
        { action: "setSelection", args: [[3, 4]], ref: "Song" },
        { action: "selectAcross", args: [["Chime", "Handpan"]], ref: "Song" },
        { action: "removeSelection", ref: "Song" },
      ],
    },
    {
      description: "The notes view, and the first two seconds a fifth higher.",
      label: "Up a fifth",
      settings: { tracks: false, ...choose("view", VIEWS, "notes") },
      steps: [
        { action: "setSelection", args: [[0, 2]], ref: "Song" },
        { action: "pitch", args: [7], ref: "Song" },
      ],
    },
    {
      description:
        "An edit, then the script's first step pointed at: its guides show over the sound.",
      label: "Point at a step",
      settings: alone,
      steps: [
        { action: "setSelection", args: [[5, 6]], ref: "Song" },
        { action: "gain", args: [3], ref: "Song" },
        { action: "point", args: [0], ref: "Script" },
      ],
    },
    {
      description: "Plays from two seconds in.",
      label: "Play from 2 s",
      settings: alone,
      steps: [
        { action: "seek", args: [2], ref: "Transport" },
        { action: "play", ref: "Transport" },
      ],
    },
    {
      description: "The studio in its dark theme, the components drawn in Vue.",
      label: "Dark, in Vue",
      steps: [
        { action: "setTheme", args: ["dark"], ref: "Studio" },
        { action: "setFramework", args: ["vue"], ref: "Studio" },
      ],
    },
    {
      description: "Refused: a pitch is so many semitones, and not 0.",
      label: "A pitch of nothing",
      settings: alone,
      steps: [
        { action: "setSelection", args: [[0, 1]], ref: "Song" },
        { action: "pitch", args: [0], ref: "Song" },
      ],
    },
    {
      description:
        "Reads the waveform: its picture in digits, the selection, the edits.",
      label: "Read the waveform",
      query: { text: "Song" },
    },
  ],
  id: "audio-editor",
  name: "Audio editor",
  notes: [
    "An audio editor over a real sound: audio.js's engine plays one of its samples and draws its waveform, and a transport bar plays, pauses, loops and seeks it.",
    "The bar reads a Player (a subset of the media element), so a native audio element, audio-sound or an engine of your own fit it, in React, Vue and as custom elements.",
    "Select a stretch of the sound: its corners fade it, dragged in, or crossfade over what they go through, dragged out; the pill between them sets its level. Drag the selection itself to move its audio: it goes in where it lands, with mod over what is there, with Alt as a copy. Hold Alt and drag the selection's end to change its length: an Alt-click there goes from stretch to speed to trim. Hold mod and drag one of the cues that show to stretch the sound either side of it. With the gain line on, a press on it puts a point, a drag moves it, and a double-click takes it off. audio.js makes each edit, and mod+Z takes it back. Delete takes out what is selected, K keeps it alone, and mod+C, mod+X and mod+V copy, cut and paste it at the caret, in another track too.",
    "Space plays and pauses, Home goes back to the start. Run `bun run audiojs:build` once for audio.js's engine; without it a silent player stands in.",
  ],
};
