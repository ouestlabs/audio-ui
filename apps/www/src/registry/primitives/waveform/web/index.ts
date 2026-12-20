import { createParts, wrappedButton, wrappedChild } from "@ui-sdk/web";
import { type WaveformEditHandle, waveform } from "@/primitives/waveform";

const NAMES = ["aria-describedby", "aria-label", "aria-labelledby"];

/** An element of the page with the attributes given. */
function make(tag: string, attributes: Record<string, string> = {}) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

type Hosted = HTMLElement & {
  getAriaValueText?: (value: number, duration: number) => string;
};

/**
 * Makes the input part a surface or a region edge holds: a native
 * `<input type="range">` takes the focus, the keys and the name, and the
 * naming attributes of the part move onto it. Its own `input` and `change`
 * events stop here, because the waveform's report the position with a reason.
 */
function addInput(
  host: Hosted,
  tag: string,
  attributes: Record<string, string>
) {
  // Its own part, not an input of a part inside it: a region's edge holds one too.
  if ([...host.children].some((child) => child.localName === tag)) {
    return;
  }
  const part = make(tag, attributes) as Hosted;
  part.getAriaValueText = host.getAriaValueText;
  const input = make("input");
  for (const name of NAMES) {
    const value = host.getAttribute(name);
    if (value !== null) {
      input.setAttribute(name, value);
      host.removeAttribute(name);
    }
  }
  for (const type of ["input", "change"]) {
    input.addEventListener(type, (event) => event.stopPropagation());
  }
  part.appendChild(input);
  host.appendChild(part);
}

/** The seekable surface holds the input that names it. */
const renderControl = (el: HTMLElement) =>
  addInput(el as Hosted, "audio-ui-waveform-input", {});

/** A region's edge holds the input that resizes it, of the same region. */
const renderEdge = (edge: "end" | "start") => (el: HTMLElement) =>
  addInput(el as Hosted, `audio-ui-waveform-region-${edge}-input`, {
    region: el.getAttribute("region") ?? "",
  });

/** A selection's edge holds the input that resizes it. */
const renderSelectionEdge = (edge: "end" | "start") => (el: HTMLElement) =>
  addInput(el as Hosted, `audio-ui-waveform-selection-${edge}-input`, {});

/** The handle of an edit holds the input that makes it from the keys. */
const renderEditHandle = (handle: WaveformEditHandle) => (el: HTMLElement) =>
  addInput(el as Hosted, `audio-ui-waveform-${handle}-input`, {});

/** The gain line holds the input that edits it from the keys. */
const renderGainLine = (el: HTMLElement) =>
  addInput(el as Hosted, "audio-ui-waveform-gain-line-input", {});

/** The cue holds the input that moves it from the keys. */
const renderWarp = (el: HTMLElement) =>
  addInput(el as Hosted, "audio-ui-waveform-warp-input", {});

/** The markers' strip holds the input that goes through them. */
const renderMarkers = (el: HTMLElement) =>
  addInput(el as Hosted, "audio-ui-waveform-markers-input", {});

/** The box holds the input that moves its band from the keys. */
const renderBox = (el: HTMLElement) =>
  addInput(el as Hosted, "audio-ui-waveform-box-input", {});

/** The scrollbar holds the input that scrolls it. */
const renderScrollbar = (el: HTMLElement) =>
  addInput(el as Hosted, "audio-ui-waveform-scroll-input", {});

/** The level ruler holds the input that moves the levels. */
const renderLevelRuler = (el: HTMLElement) =>
  addInput(el as Hosted, "audio-ui-waveform-level-input", {});

/** The canvas is a native element the part holds, made on first use, filling it. */
function ownCanvas(el: HTMLElement) {
  const held = el.querySelector("canvas");
  if (held) {
    return held;
  }
  const canvas = make("canvas", {
    style: "display:block;height:100%;width:100%",
  });
  el.appendChild(canvas);
  return canvas;
}

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

/**
 * What a styled element draws on a waveform as it connects, and how it takes it
 * off: the styled custom element (`audio-ui/waveform/element.ts`) sets it on
 * the waveform's class, `Root.look`.
 */
type Look = (
  root: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) => () => void;

/**
 * Wears the waveform's look, if a styled element gave it one, once the modules
 * that import this one have run, and takes it off with `stop` when the
 * waveform leaves.
 */
function wearLook(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  },
  stop?: () => void
) {
  let off: (() => void) | undefined;
  let gone = false;
  queueMicrotask(() => {
    if (!gone) {
      off = (el.constructor as { look?: Look }).look?.(el, instance);
    }
    // A look that moved the element has seen it leave already.
    if (gone) {
      off?.();
    }
  });
  return () => {
    gone = true;
    stop?.();
    off?.();
  };
}

/** The whole web adapter of the waveform: a tag for each part, and how attributes read. */
export const parts = createParts(waveform, {
  control: {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderControl,
    tag: "audio-ui-waveform-control",
  },
  warp: {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderWarp,
    tag: "audio-ui-waveform-warp",
  },
  "warp-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-warp-input",
    target: wrappedChild("input"),
  },
  box: {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderBox,
    tag: "audio-ui-waveform-box",
  },
  "box-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-box-input",
    target: wrappedChild("input"),
  },
  cues: { display: "block", tag: "audio-ui-waveform-cues" },
  edit: {
    display: "block",
    properties: ["describe"],
    tag: "audio-ui-waveform-edit",
  },
  "fade-in": {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderEditHandle("fade-in"),
    tag: "audio-ui-waveform-fade-in",
  },
  "fade-in-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-fade-in-input",
    target: wrappedChild("input"),
  },
  "fade-out": {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderEditHandle("fade-out"),
    tag: "audio-ui-waveform-fade-out",
  },
  "fade-out-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-fade-out-input",
    target: wrappedChild("input"),
  },
  gain: {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderEditHandle("gain"),
    tag: "audio-ui-waveform-gain",
  },
  "gain-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-gain-input",
    target: wrappedChild("input"),
  },
  "gain-line": {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderGainLine,
    tag: "audio-ui-waveform-gain-line",
  },
  "gain-line-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-gain-line-input",
    target: wrappedChild("input"),
  },
  move: {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderEditHandle("move"),
    tag: "audio-ui-waveform-move",
  },
  "move-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-move-input",
    target: wrappedChild("input"),
  },
  measure: {
    display: "block",
    properties: ["format"],
    tag: "audio-ui-waveform-measure",
  },
  others: { display: "block", tag: "audio-ui-waveform-others" },
  gaps: { display: "block", tag: "audio-ui-waveform-gaps" },
  clipping: { display: "block", tag: "audio-ui-waveform-clipping" },
  edges: { display: "block", tag: "audio-ui-waveform-edges" },
  grid: { display: "block", tag: "audio-ui-waveform-grid" },
  guides: { display: "block", tag: "audio-ui-waveform-guides" },
  snap: { display: "block", tag: "audio-ui-waveform-snap" },
  hover: {
    display: "block",
    properties: ["format"],
    tag: "audio-ui-waveform-hover",
  },
  input: {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-input",
    target: wrappedChild("input"),
  },
  "level-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-level-input",
    target: wrappedChild("input"),
  },
  "level-lines": { display: "block", tag: "audio-ui-waveform-level-lines" },
  "level-ruler": {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderLevelRuler,
    tag: "audio-ui-waveform-level-ruler",
  },
  marker: { display: "block", tag: "audio-ui-waveform-marker" },
  "marker-lines": { display: "block", tag: "audio-ui-waveform-marker-lines" },
  markers: {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderMarkers,
    tag: "audio-ui-waveform-markers",
  },
  "markers-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-markers-input",
    target: wrappedChild("input"),
  },
  playhead: { display: "block", tag: "audio-ui-waveform-playhead" },
  region: {
    display: "block",
    kinds: { defaultValue: jsonAttribute, value: jsonAttribute },
    properties: ["defaultValue", "value"],
    tag: "audio-ui-waveform-region",
  },
  "region-end": {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderEdge("end"),
    tag: "audio-ui-waveform-region-end",
  },
  "region-end-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-region-end-input",
    target: wrappedChild("input"),
  },
  "region-start": {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderEdge("start"),
    tag: "audio-ui-waveform-region-start",
  },
  "region-start-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-region-start-input",
    target: wrappedChild("input"),
  },
  root: {
    api: ["setValue"],
    display: "block",
    events: {
      onAudition: "audition",
      onEdit: "edit",
      onBandChange: "bandchange",
      onBoxesChange: "boxeschange",
      onFadeCurveChange: "fadecurvechange",
      onFrequenciesChange: "frequencieschange",
      onFrequencyScaleChange: "frequencyscalechange",
      onLevelsChange: "levelschange",
      onRangeChange: "rangechange",
      onRegionChange: "regionchange",
      onRegionCommitted: "regioncommit",
      onScrub: "scrub",
      onSelectionChange: "selectionchange",
      onSelectionCommitted: "selectioncommit",
      onSelectionsChange: "selectionschange",
      onSpectrogramLookChange: "spectrogramlookchange",
      onTrackChange: "trackchange",
      onValueChange: "input",
      onValueCommit: "change",
      onViewChange: "viewchange",
      onWaveLookChange: "wavelookchange",
      onFrameLookChange: "framelookchange",
      onGuidesChange: "guideschange",
      onMarkersChange: "markerschange",
      onTrackSettingsChange: "tracksettingschange",
      onClipChange: "clipchange",
    },
    kinds: {
      cues: jsonAttribute,
      band: jsonAttribute,
      boxes: jsonAttribute,
      defaultBoxes: jsonAttribute,
      defaultBand: jsonAttribute,
      defaultFrequencies: jsonAttribute,
      defaultLevels: jsonAttribute,
      defaultRange: jsonAttribute,
      defaultSelection: jsonAttribute,
      defaultSelections: jsonAttribute,
      defaultSpectrogramLook: jsonAttribute,
      defaultWaveLook: jsonAttribute,
      defaultGuides: jsonAttribute,
      defaultMarkers: jsonAttribute,
      markers: jsonAttribute,
      defaultTrackSettings: jsonAttribute,
      trackSettings: jsonAttribute,
      guides: jsonAttribute,
      clip: jsonAttribute,
      defaultClip: jsonAttribute,
      waveLook: jsonAttribute,
      defaultFrameLook: jsonAttribute,
      frameLook: jsonAttribute,
      frequencies: jsonAttribute,
      gainLine: jsonAttribute,
      levels: jsonAttribute,
      pauses: jsonAttribute,
      spectrogramLook: jsonAttribute,
      range: jsonAttribute,
      selection: jsonAttribute,
      selections: jsonAttribute,
    },
    properties: ["channels", "notes", "paint", "recording", "source", "tracks"],
    state: {
      value: {
        get: (api) => api.value(),
        set: (api, value: number) => api.setValue(value),
      },
    },
    render: (el, instance) => wearLook(el, instance),
    tag: "audio-ui-waveform",
  },
  ruler: {
    display: "block",
    properties: ["format"],
    tag: "audio-ui-waveform-ruler",
  },
  selection: { display: "block", tag: "audio-ui-waveform-selection" },
  "selection-end": {
    display: "block",
    render: renderSelectionEdge("end"),
    tag: "audio-ui-waveform-selection-end",
  },
  "selection-end-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-selection-end-input",
    target: wrappedChild("input"),
  },
  "selection-start": {
    display: "block",
    render: renderSelectionEdge("start"),
    tag: "audio-ui-waveform-selection-start",
  },
  "selection-start-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-selection-start-input",
    target: wrappedChild("input"),
  },
  "scroll-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-waveform-scroll-input",
    target: wrappedChild("input"),
  },
  "scroll-thumb": { display: "block", tag: "audio-ui-waveform-scroll-thumb" },
  scrollbar: {
    display: "block",
    properties: ["getAriaValueText"],
    render: renderScrollbar,
    tag: "audio-ui-waveform-scrollbar",
  },
  thumb: { display: "block", tag: "audio-ui-waveform-thumb" },
  "track-foot": { display: "block", tag: "audio-ui-waveform-track-foot" },
  "track-lock": {
    display: "contents",
    tag: "audio-ui-waveform-track-lock",
    target: wrappedButton,
  },
  "track-mute": {
    display: "contents",
    tag: "audio-ui-waveform-track-mute",
    target: wrappedButton,
  },
  "track-solo": {
    display: "contents",
    tag: "audio-ui-waveform-track-solo",
    target: wrappedButton,
  },
  "track-scrollbar": {
    display: "block",
    tag: "audio-ui-waveform-track-scrollbar",
  },
  "track-head": {
    display: "contents",
    tag: "audio-ui-waveform-track-head",
    target: wrappedButton,
  },
  spectrogram: {
    display: "block",
    tag: "audio-ui-waveform-spectrogram",
    target: ownCanvas,
  },
  notes: {
    display: "block",
    tag: "audio-ui-waveform-notes",
    target: ownCanvas,
  },
  take: {
    display: "block",
    tag: "audio-ui-waveform-take",
    target: ownCanvas,
  },
  wave: {
    display: "block",
    tag: "audio-ui-waveform-wave",
    target: ownCanvas,
  },
});
