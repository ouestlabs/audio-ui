/** What is measured: on the preview of each component's page, the gestures it is made for. */
import {
  click,
  drag,
  type Gesture,
  glide,
  pinch,
  press,
  scroll,
  watch,
  zoomBy,
} from "./gestures.ts";

export interface Scenario {
  /** Puts the component back as it was, once measured. */
  after?: Gesture;
  /** Makes the component ready for the gesture, before it is measured. */
  before?: Gesture;
  /** What one frame in twenty may take, in ms, when it is not yet the budget of the others. */
  budget?: number;
  gesture: Gesture;
  name: string;
  /** Measured while the component plays: after the others, which it would disturb. */
  playing?: boolean;
}

export interface Subject {
  /** The component's page: `/docs/components/base/<page>`. */
  page: string;
  /** The demo of the page it is measured on, when it is not the first. */
  preview?: string;
  scenarios: readonly Scenario[];
}

const slot = (name: string) => `[data-slot="${name}"]`;

/** 30 frames a second on the slowed processor, for the gestures still over 60: https://github.com/ouestlabs/audio-ui/issues/1074. */
const STILL_OVER_MS = 1000 / 30;

const TIMELINE = slot("timeline-viewport");
const WAVEFORM = slot("waveform-control");
const FADER = slot("fader-thumb");
const KEYS = slot("piano-key");
/** A knob follows the pointer's angle around its center: the hand holds it by its side. */
const TURN = drag(slot("knob-control"), 0, 60, [0.9, 0.5]);

export const SUBJECTS: readonly Subject[] = [
  {
    page: "arrangement",
    scenarios: [
      { budget: STILL_OVER_MS, gesture: pinch(TIMELINE), name: "zoom" },
      {
        after: zoomBy(TIMELINE, 600),
        before: zoomBy(TIMELINE, -120),
        gesture: scroll(TIMELINE, "x"),
        name: "scroll",
      },
      {
        // The third clip has room to move, on its left: the first fills its track.
        gesture: drag(`${slot("timeline-clip-title")} >> nth=2`, -60, 0),
        name: "drag a clip",
      },
      {
        budget: STILL_OVER_MS,
        gesture: press(slot("timeline-clip-title")),
        name: "press clips",
      },
      { gesture: drag(slot("timeline-ruler"), 160, 0), name: "scrub" },
      { gesture: watch, name: "play", playing: true },
      {
        budget: STILL_OVER_MS,
        gesture: pinch(TIMELINE),
        name: "zoom while playing",
        playing: true,
      },
    ],
  },
  {
    page: "audio-editor",
    scenarios: [
      { gesture: pinch(WAVEFORM), name: "zoom" },
      { gesture: drag(WAVEFORM, 160, 0), name: "select" },
      { gesture: watch, name: "play", playing: true },
    ],
  },
  {
    page: "envelope",
    scenarios: [
      { gesture: drag(slot("envelope-point"), 30, 30), name: "drag" },
    ],
  },
  {
    page: "equalizer",
    scenarios: [
      { gesture: watch, name: "play", playing: true },
      { gesture: TURN, name: "drag while playing", playing: true },
    ],
  },
  { page: "fader", scenarios: [{ gesture: drag(FADER, 0, 40), name: "drag" }] },
  { page: "knob", scenarios: [{ gesture: TURN, name: "drag" }] },
  {
    page: "mixer",
    scenarios: [
      { gesture: watch, name: "play", playing: true },
      {
        gesture: drag(FADER, 0, 40),
        name: "drag while playing",
        playing: true,
      },
    ],
  },
  {
    page: "pad",
    scenarios: [{ gesture: press(slot("pad-item")), name: "press" }],
  },
  { page: "piano", scenarios: [{ gesture: glide(KEYS), name: "glide" }] },
  {
    page: "piano-roll",
    scenarios: [
      { gesture: drag(slot("piano-roll-note"), 40, 24), name: "drag a note" },
      {
        budget: STILL_OVER_MS,
        gesture: press(slot("piano-roll-note")),
        name: "press notes",
      },
      { gesture: pinch(TIMELINE), name: "zoom" },
      { gesture: scroll(TIMELINE, "y"), name: "scroll" },
      { gesture: watch, name: "play", playing: true },
    ],
  },
  {
    page: "plot",
    scenarios: [{ gesture: drag(slot("plot-handle"), 40, 30), name: "drag" }],
  },
  { page: "poly-synth", scenarios: [{ gesture: glide(KEYS), name: "glide" }] },
  {
    page: "sequencer",
    scenarios: [
      { gesture: press(slot("sequencer-cell")), name: "press" },
      { gesture: watch, name: "play", playing: true },
    ],
  },
  {
    page: "spectrum-analyzer",
    scenarios: [{ gesture: watch, name: "play", playing: true }],
  },
  {
    page: "waveform",
    preview: "waveform-editor-demo",
    scenarios: [
      { gesture: pinch(WAVEFORM), name: "zoom" },
      {
        after: zoomBy(WAVEFORM, 600),
        before: zoomBy(WAVEFORM, -240),
        gesture: scroll(WAVEFORM, "x"),
        name: "scroll",
      },
      { gesture: drag(WAVEFORM, 160, 0), name: "select" },
      {
        after: click('button[value="wave"]'),
        before: click('button[value="spectrogram"]'),
        gesture: pinch(WAVEFORM),
        name: "zoom the spectrogram",
      },
    ],
  },
  {
    page: "xypad",
    scenarios: [{ gesture: drag('[role="slider"]', 40, 30), name: "drag" }],
  },
];
