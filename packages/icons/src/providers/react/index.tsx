import {
  createElement,
  type ReactNode,
  type SVGProps,
  useId,
  useMemo,
} from "react";
import { type DrawnNode, draw } from "../../core/draw.ts";
import { type CurveOptions, curveGlyph, type Glyph } from "../../core/glyph.ts";
import {
  addAudioTrack,
  addAutomation,
  addLane,
  addMidiTrack,
  addRack,
  amp,
  arm,
  arpeggiator,
  arrowDown,
  arrowLeft,
  arrowRight,
  arrowUp,
  assert,
  audioBuffer,
  audioGraph,
  audioToMidi,
  audioType,
  auditory,
  automation,
  automationArm,
  autoPan,
  aWeighting,
  bandpass,
  bassEnhancer,
  beat,
  bitcrusher,
  bookOpen,
  bot,
  bounce,
  bpm,
  braces,
  bus,
  cassetteTape,
  chain,
  chance,
  channelEq,
  check,
  chevronDown,
  chevronLeft,
  chevronRight,
  chevronsUpDown,
  chevronUp,
  chord,
  chorus,
  clip,
  clipboard,
  clock,
  code,
  compander,
  compare,
  component,
  compressor,
  contrast,
  convert,
  copy,
  copyToTrack,
  cornerDownLeft,
  countIn,
  cpu,
  crate,
  crop,
  decode,
  deEsser,
  defeedback,
  delay,
  denoise,
  desilence,
  dewow,
  dial,
  digitalFilter,
  distortion,
  download,
  droplet,
  drumMachine,
  duplicate,
  effect,
  electricPiano,
  ellipsis,
  encode,
  envelope,
  eq,
  exciter,
  expander,
  exportAudio,
  externalLink,
  extractAudio,
  fade,
  fader,
  faders,
  fastForward,
  filePlus,
  fileText,
  filter,
  finerGrid,
  fit,
  flanger,
  flaskConical,
  fmSynth,
  fold,
  folderOpen,
  fourierTransform,
  freeze,
  gate,
  gauge,
  graphicEq,
  group,
  guitar,
  headphones,
  highpass,
  highshelf,
  importAudio,
  info,
  insert,
  insertTime,
  invert,
  jack,
  join,
  keyboard,
  knob,
  latency,
  layoutGrid,
  legato,
  lfo,
  limiter,
  linefont,
  link,
  locator,
  lock,
  lockOpen,
  loop,
  losslessCheck,
  loudness,
  lowpass,
  lowshelf,
  magnet,
  master,
  maximize,
  measure,
  menu,
  meter,
  metronome,
  mic,
  micOff,
  micOn,
  midi,
  midiNotes,
  midiToAudio,
  midSide,
  minimize,
  minus,
  mir,
  modWheel,
  monitor,
  mono,
  monoSynth,
  moon,
  multiband,
  musicalKey,
  mute,
  neural,
  nextMarker,
  noFades,
  normalize,
  notch,
  note,
  noteKeys,
  organ,
  package as packageGlyph,
  pad,
  pan,
  panelLeft,
  patchbay,
  pause,
  pcmConvert,
  peaking,
  pencil,
  periodicFunction,
  phase,
  phaser,
  piano,
  pianoRoll,
  pin,
  pitch,
  pitchBend,
  pitchTempo,
  play,
  playhead,
  plot,
  plugin,
  plus,
  power,
  previousMarker,
  process,
  prosody,
  punchIn,
  punchOut,
  quantize,
  rack,
  record,
  redo,
  resample,
  reverb,
  reverse,
  roomMeasure,
  rotary,
  rotateCcw,
  rss,
  sampler,
  saturate,
  save,
  saveAs,
  scale,
  scissors,
  scope,
  scrub,
  search,
  select,
  send,
  sequencer,
  shapes,
  shift,
  sidechain,
  simplify,
  sinusoidal,
  skipBack,
  skipForward,
  slidersHorizontal,
  solo,
  sparkles,
  spatial,
  speaker,
  spectral,
  spectrogram,
  spectrum,
  split,
  stems,
  stereo,
  stft,
  stop,
  stretch,
  stringMachine,
  stutter,
  sun,
  sustain,
  synth,
  takes,
  test,
  tiltEq,
  timeSignature,
  tone,
  tracks,
  transcribe,
  transient,
  trash,
  tremolo,
  triangleAlert,
  triplets,
  tune,
  tuner,
  tuningFork,
  undo,
  unlimiter,
  upload,
  utility,
  velocity,
  vibe,
  videoAudio,
  vinylRecord,
  vocalRemover,
  vocals,
  vocoder,
  voice,
  volume,
  wah,
  waterfall,
  wavearea,
  wavefont,
  waveform,
  waveSawtooth,
  waveShaper,
  waveSine,
  waveSquare,
  waveTriangle,
  weighting,
  widerGrid,
  width,
  windowFunction,
  window as windowGlyph,
  x,
  xyPad,
  zoomIn,
  zoomOut,
} from "../../core/glyphs.ts";

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "ref"> {
  /** Props of the shapes the glyph names with `data-part`, as the metronome's `needle`. */
  parts?: Record<string, Record<string, string>>;
  /** The width and height of the icon. @default "1em" */
  size?: number | string;
}

/** A drawn node's `style`, as React takes it: `stroke:var(--icon-accent, currentColor)` is `{ stroke: "var(...)" }`. */
const styleOf = (style: string) =>
  Object.fromEntries(
    style.split(";").map((declaration) => {
      const at = declaration.indexOf(":");
      return [declaration.slice(0, at), declaration.slice(at + 1)];
    })
  );

function toElement(
  drawn: DrawnNode,
  key: number,
  parts: IconProps["parts"]
): ReactNode {
  const { style, ...attrs } = drawn.attrs;
  return createElement(
    drawn.tag,
    {
      ...attrs,
      ...(style ? { style: styleOf(String(style)) } : {}),
      ...parts?.[String(drawn.attrs["data-part"])],
      key,
    },
    drawn.children?.map((child, index) => toElement(child, index, parts))
  );
}

/** An icon that draws any glyph: one of `glyphs`, picked by name, or one of the app's own. */
export function GlyphIcon({
  glyph,
  parts,
  size = "1em",
  ...props
}: IconProps & { glyph: Glyph }) {
  const id = `icon-${useId().replaceAll(":", "")}`;
  const { nodes, strokeWidth } = draw(glyph, id);
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={strokeWidth}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {nodes.map((drawn, index) => toElement(drawn, index, parts))}
    </svg>
  );
}

/** An icon that draws `glyph` in the current text color. */
export function createIcon(glyph: Glyph, name: string) {
  function NamedIcon(props: IconProps) {
    return <GlyphIcon glyph={glyph} {...props} />;
  }
  NamedIcon.displayName = name;
  return NamedIcon;
}

export interface CurveIconProps
  extends Omit<IconProps, keyof CurveOptions>,
    CurveOptions {
  /** The function to draw: its output for an input from `from` to `to`. */
  shape: (input: number) => number;
}

/** The curve of a function, as an icon: a button that draws what a device does. */
export function CurveIcon({
  from,
  max,
  min,
  samples,
  shape,
  to,
  ...props
}: CurveIconProps) {
  const glyph = useMemo(
    () => curveGlyph(shape, { from, max, min, samples, to }),
    [from, max, min, samples, shape, to]
  );
  return <GlyphIcon glyph={glyph} {...props} />;
}

export const KnobIcon = /* @__PURE__ */ createIcon(knob, "KnobIcon");
export const TracksIcon = /* @__PURE__ */ createIcon(tracks, "TracksIcon");
export const RackIcon = /* @__PURE__ */ createIcon(rack, "RackIcon");
export const FadersIcon = /* @__PURE__ */ createIcon(faders, "FadersIcon");
export const WaveformIcon = /* @__PURE__ */ createIcon(
  waveform,
  "WaveformIcon"
);
export const EnvelopeIcon = /* @__PURE__ */ createIcon(
  envelope,
  "EnvelopeIcon"
);
export const XyPadIcon = /* @__PURE__ */ createIcon(xyPad, "XyPadIcon");
export const PadIcon = /* @__PURE__ */ createIcon(pad, "PadIcon");
export const PianoIcon = /* @__PURE__ */ createIcon(piano, "PianoIcon");
export const MeterIcon = /* @__PURE__ */ createIcon(meter, "MeterIcon");
export const GaugeIcon = /* @__PURE__ */ createIcon(gauge, "GaugeIcon");
export const SpectrumIcon = /* @__PURE__ */ createIcon(
  spectrum,
  "SpectrumIcon"
);
export const ScopeIcon = /* @__PURE__ */ createIcon(scope, "ScopeIcon");
export const PlotIcon = /* @__PURE__ */ createIcon(plot, "PlotIcon");
export const PlayIcon = /* @__PURE__ */ createIcon(play, "PlayIcon");
export const PauseIcon = /* @__PURE__ */ createIcon(pause, "PauseIcon");
export const StopIcon = /* @__PURE__ */ createIcon(stop, "StopIcon");
export const RecordIcon = /* @__PURE__ */ createIcon(record, "RecordIcon");
export const LoopIcon = /* @__PURE__ */ createIcon(loop, "LoopIcon");
export const MicIcon = /* @__PURE__ */ createIcon(mic, "MicIcon");
export const SpeakerIcon = /* @__PURE__ */ createIcon(speaker, "SpeakerIcon");
export const HeadphonesIcon = /* @__PURE__ */ createIcon(
  headphones,
  "HeadphonesIcon"
);
export const SequencerIcon = /* @__PURE__ */ createIcon(
  sequencer,
  "SequencerIcon"
);
export const PianoRollIcon = /* @__PURE__ */ createIcon(
  pianoRoll,
  "PianoRollIcon"
);
export const CompressorIcon = /* @__PURE__ */ createIcon(
  compressor,
  "CompressorIcon"
);
export const DelayIcon = /* @__PURE__ */ createIcon(delay, "DelayIcon");
export const ReverbIcon = /* @__PURE__ */ createIcon(reverb, "ReverbIcon");
export const DistortionIcon = /* @__PURE__ */ createIcon(
  distortion,
  "DistortionIcon"
);
export const StereoIcon = /* @__PURE__ */ createIcon(stereo, "StereoIcon");
export const MonoIcon = /* @__PURE__ */ createIcon(mono, "MonoIcon");
export const CassetteTapeIcon = /* @__PURE__ */ createIcon(
  cassetteTape,
  "CassetteTapeIcon"
);
export const VinylRecordIcon = /* @__PURE__ */ createIcon(
  vinylRecord,
  "VinylRecordIcon"
);
export const ClipIcon = /* @__PURE__ */ createIcon(clip, "ClipIcon");
export const AutomationIcon = /* @__PURE__ */ createIcon(
  automation,
  "AutomationIcon"
);
export const MagnetIcon = /* @__PURE__ */ createIcon(magnet, "MagnetIcon");
export const WaveSineIcon = /* @__PURE__ */ createIcon(
  waveSine,
  "WaveSineIcon"
);
export const WaveSquareIcon = /* @__PURE__ */ createIcon(
  waveSquare,
  "WaveSquareIcon"
);
export const WaveSawtoothIcon = /* @__PURE__ */ createIcon(
  waveSawtooth,
  "WaveSawtoothIcon"
);
export const WaveTriangleIcon = /* @__PURE__ */ createIcon(
  waveTriangle,
  "WaveTriangleIcon"
);
export const LowpassIcon = /* @__PURE__ */ createIcon(lowpass, "LowpassIcon");
export const HighpassIcon = /* @__PURE__ */ createIcon(
  highpass,
  "HighpassIcon"
);
export const BandpassIcon = /* @__PURE__ */ createIcon(
  bandpass,
  "BandpassIcon"
);
export const NotchIcon = /* @__PURE__ */ createIcon(notch, "NotchIcon");
export const LowshelfIcon = /* @__PURE__ */ createIcon(
  lowshelf,
  "LowshelfIcon"
);
export const HighshelfIcon = /* @__PURE__ */ createIcon(
  highshelf,
  "HighshelfIcon"
);
export const PeakingIcon = /* @__PURE__ */ createIcon(peaking, "PeakingIcon");
export const ChannelEqIcon = /* @__PURE__ */ createIcon(
  channelEq,
  "ChannelEqIcon"
);
export const GraphicEqIcon = /* @__PURE__ */ createIcon(
  graphicEq,
  "GraphicEqIcon"
);
export const TiltEqIcon = /* @__PURE__ */ createIcon(tiltEq, "TiltEqIcon");
export const MetronomeIcon = /* @__PURE__ */ createIcon(
  metronome,
  "MetronomeIcon"
);
export const JackIcon = /* @__PURE__ */ createIcon(jack, "JackIcon");
export const PatchbayIcon = /* @__PURE__ */ createIcon(
  patchbay,
  "PatchbayIcon"
);
export const FaderIcon = /* @__PURE__ */ createIcon(fader, "FaderIcon");
export const PlayheadIcon = /* @__PURE__ */ createIcon(
  playhead,
  "PlayheadIcon"
);
export const SparklesIcon = /* @__PURE__ */ createIcon(
  sparkles,
  "SparklesIcon"
);
export const BotIcon = /* @__PURE__ */ createIcon(bot, "BotIcon");
export const SkipBackIcon = /* @__PURE__ */ createIcon(
  skipBack,
  "SkipBackIcon"
);
export const PunchInIcon = /* @__PURE__ */ createIcon(punchIn, "PunchInIcon");
export const PunchOutIcon = /* @__PURE__ */ createIcon(
  punchOut,
  "PunchOutIcon"
);
export const CountInIcon = /* @__PURE__ */ createIcon(countIn, "CountInIcon");
export const AutomationArmIcon = /* @__PURE__ */ createIcon(
  automationArm,
  "AutomationArmIcon"
);
export const FastForwardIcon = /* @__PURE__ */ createIcon(
  fastForward,
  "FastForwardIcon"
);
export const SkipForwardIcon = /* @__PURE__ */ createIcon(
  skipForward,
  "SkipForwardIcon"
);
export const PreviousMarkerIcon = /* @__PURE__ */ createIcon(
  previousMarker,
  "PreviousMarkerIcon"
);
export const NextMarkerIcon = /* @__PURE__ */ createIcon(
  nextMarker,
  "NextMarkerIcon"
);
export const DialIcon = /* @__PURE__ */ createIcon(dial, "DialIcon");
export const SplitIcon = /* @__PURE__ */ createIcon(split, "SplitIcon");
export const JoinIcon = /* @__PURE__ */ createIcon(join, "JoinIcon");
export const FadeIcon = /* @__PURE__ */ createIcon(fade, "FadeIcon");
export const NoFadesIcon = /* @__PURE__ */ createIcon(noFades, "NoFadesIcon");
export const InsertTimeIcon = /* @__PURE__ */ createIcon(
  insertTime,
  "InsertTimeIcon"
);
export const TakesIcon = /* @__PURE__ */ createIcon(takes, "TakesIcon");
export const AddLaneIcon = /* @__PURE__ */ createIcon(addLane, "AddLaneIcon");
export const AddAutomationIcon = /* @__PURE__ */ createIcon(
  addAutomation,
  "AddAutomationIcon"
);
export const AddAudioTrackIcon = /* @__PURE__ */ createIcon(
  addAudioTrack,
  "AddAudioTrackIcon"
);
export const AddMidiTrackIcon = /* @__PURE__ */ createIcon(
  addMidiTrack,
  "AddMidiTrackIcon"
);
export const CopyToTrackIcon = /* @__PURE__ */ createIcon(
  copyToTrack,
  "CopyToTrackIcon"
);
export const TripletsIcon = /* @__PURE__ */ createIcon(
  triplets,
  "TripletsIcon"
);
export const FinerGridIcon = /* @__PURE__ */ createIcon(
  finerGrid,
  "FinerGridIcon"
);
export const WiderGridIcon = /* @__PURE__ */ createIcon(
  widerGrid,
  "WiderGridIcon"
);
export const FitIcon = /* @__PURE__ */ createIcon(fit, "FitIcon");
export const CheckIcon = /* @__PURE__ */ createIcon(check, "CheckIcon");
export const ScissorsIcon = /* @__PURE__ */ createIcon(
  scissors,
  "ScissorsIcon"
);
export const CopyIcon = /* @__PURE__ */ createIcon(copy, "CopyIcon");
export const ClipboardIcon = /* @__PURE__ */ createIcon(
  clipboard,
  "ClipboardIcon"
);
export const DuplicateIcon = /* @__PURE__ */ createIcon(
  duplicate,
  "DuplicateIcon"
);
export const TrashIcon = /* @__PURE__ */ createIcon(trash, "TrashIcon");
export const DropletIcon = /* @__PURE__ */ createIcon(droplet, "DropletIcon");
export const PencilIcon = /* @__PURE__ */ createIcon(pencil, "PencilIcon");
export const LinkIcon = /* @__PURE__ */ createIcon(link, "LinkIcon");
export const LockIcon = /* @__PURE__ */ createIcon(lock, "LockIcon");
export const LockOpenIcon = /* @__PURE__ */ createIcon(
  lockOpen,
  "LockOpenIcon"
);
export const PowerIcon = /* @__PURE__ */ createIcon(power, "PowerIcon");
export const ClockIcon = /* @__PURE__ */ createIcon(clock, "ClockIcon");
export const PlusIcon = /* @__PURE__ */ createIcon(plus, "PlusIcon");
export const MinusIcon = /* @__PURE__ */ createIcon(minus, "MinusIcon");
export const EllipsisIcon = /* @__PURE__ */ createIcon(
  ellipsis,
  "EllipsisIcon"
);
export const MenuIcon = /* @__PURE__ */ createIcon(menu, "MenuIcon");
export const FilePlusIcon = /* @__PURE__ */ createIcon(
  filePlus,
  "FilePlusIcon"
);
export const FolderOpenIcon = /* @__PURE__ */ createIcon(
  folderOpen,
  "FolderOpenIcon"
);
export const FileTextIcon = /* @__PURE__ */ createIcon(
  fileText,
  "FileTextIcon"
);
export const PackageIcon = /* @__PURE__ */ createIcon(
  packageGlyph,
  "PackageIcon"
);
export const SaveIcon = /* @__PURE__ */ createIcon(save, "SaveIcon");
export const SaveAsIcon = /* @__PURE__ */ createIcon(saveAs, "SaveAsIcon");
export const DownloadIcon = /* @__PURE__ */ createIcon(
  download,
  "DownloadIcon"
);
export const UploadIcon = /* @__PURE__ */ createIcon(upload, "UploadIcon");
export const SlidersHorizontalIcon = /* @__PURE__ */ createIcon(
  slidersHorizontal,
  "SlidersHorizontalIcon"
);
export const UndoIcon = /* @__PURE__ */ createIcon(undo, "UndoIcon");
export const RedoIcon = /* @__PURE__ */ createIcon(redo, "RedoIcon");
export const KeyboardIcon = /* @__PURE__ */ createIcon(
  keyboard,
  "KeyboardIcon"
);
export const PanelLeftIcon = /* @__PURE__ */ createIcon(
  panelLeft,
  "PanelLeftIcon"
);
export const MaximizeIcon = /* @__PURE__ */ createIcon(
  maximize,
  "MaximizeIcon"
);
export const MinimizeIcon = /* @__PURE__ */ createIcon(
  minimize,
  "MinimizeIcon"
);
export const PinIcon = /* @__PURE__ */ createIcon(pin, "PinIcon");
export const XIcon = /* @__PURE__ */ createIcon(x, "XIcon");
export const SearchIcon = /* @__PURE__ */ createIcon(search, "SearchIcon");
export const CropIcon = /* @__PURE__ */ createIcon(crop, "CropIcon");
export const CodeIcon = /* @__PURE__ */ createIcon(code, "CodeIcon");
export const InfoIcon = /* @__PURE__ */ createIcon(info, "InfoIcon");
export const TriangleAlertIcon = /* @__PURE__ */ createIcon(
  triangleAlert,
  "TriangleAlertIcon"
);
export const ExternalLinkIcon = /* @__PURE__ */ createIcon(
  externalLink,
  "ExternalLinkIcon"
);
export const CornerDownLeftIcon = /* @__PURE__ */ createIcon(
  cornerDownLeft,
  "CornerDownLeftIcon"
);
export const BookOpenIcon = /* @__PURE__ */ createIcon(
  bookOpen,
  "BookOpenIcon"
);
export const RssIcon = /* @__PURE__ */ createIcon(rss, "RssIcon");
export const ArrowUpIcon = /* @__PURE__ */ createIcon(arrowUp, "ArrowUpIcon");
export const ArrowDownIcon = /* @__PURE__ */ createIcon(
  arrowDown,
  "ArrowDownIcon"
);
export const ArrowLeftIcon = /* @__PURE__ */ createIcon(
  arrowLeft,
  "ArrowLeftIcon"
);
export const ArrowRightIcon = /* @__PURE__ */ createIcon(
  arrowRight,
  "ArrowRightIcon"
);
export const ChevronRightIcon = /* @__PURE__ */ createIcon(
  chevronRight,
  "ChevronRightIcon"
);
export const ChevronLeftIcon = /* @__PURE__ */ createIcon(
  chevronLeft,
  "ChevronLeftIcon"
);
export const ChevronUpIcon = /* @__PURE__ */ createIcon(
  chevronUp,
  "ChevronUpIcon"
);
export const ChevronDownIcon = /* @__PURE__ */ createIcon(
  chevronDown,
  "ChevronDownIcon"
);
export const ChevronsUpDownIcon = /* @__PURE__ */ createIcon(
  chevronsUpDown,
  "ChevronsUpDownIcon"
);
export const RotateCcwIcon = /* @__PURE__ */ createIcon(
  rotateCcw,
  "RotateCcwIcon"
);
export const ShapesIcon = /* @__PURE__ */ createIcon(shapes, "ShapesIcon");
export const ComponentIcon = /* @__PURE__ */ createIcon(
  component,
  "ComponentIcon"
);
export const BracesIcon = /* @__PURE__ */ createIcon(braces, "BracesIcon");
export const LayoutGridIcon = /* @__PURE__ */ createIcon(
  layoutGrid,
  "LayoutGridIcon"
);
export const ContrastIcon = /* @__PURE__ */ createIcon(
  contrast,
  "ContrastIcon"
);
export const SunIcon = /* @__PURE__ */ createIcon(sun, "SunIcon");
export const MoonIcon = /* @__PURE__ */ createIcon(moon, "MoonIcon");
export const CpuIcon = /* @__PURE__ */ createIcon(cpu, "CpuIcon");
export const FlaskConicalIcon = /* @__PURE__ */ createIcon(
  flaskConical,
  "FlaskConicalIcon"
);
export const DecodeIcon = /* @__PURE__ */ createIcon(decode, "DecodeIcon");
export const EncodeIcon = /* @__PURE__ */ createIcon(encode, "EncodeIcon");
export const MidiNotesIcon = /* @__PURE__ */ createIcon(
  midiNotes,
  "MidiNotesIcon"
);
export const AudioTypeIcon = /* @__PURE__ */ createIcon(
  audioType,
  "AudioTypeIcon"
);
export const PcmConvertIcon = /* @__PURE__ */ createIcon(
  pcmConvert,
  "PcmConvertIcon"
);
export const LoudnessIcon = /* @__PURE__ */ createIcon(
  loudness,
  "LoudnessIcon"
);
export const MeasureIcon = /* @__PURE__ */ createIcon(measure, "MeasureIcon");
export const SpectralIcon = /* @__PURE__ */ createIcon(
  spectral,
  "SpectralIcon"
);
export const PitchIcon = /* @__PURE__ */ createIcon(pitch, "PitchIcon");
export const BeatIcon = /* @__PURE__ */ createIcon(beat, "BeatIcon");
export const MirIcon = /* @__PURE__ */ createIcon(mir, "MirIcon");
export const AuditoryIcon = /* @__PURE__ */ createIcon(
  auditory,
  "AuditoryIcon"
);
export const WeightingIcon = /* @__PURE__ */ createIcon(
  weighting,
  "WeightingIcon"
);
export const FilterIcon = /* @__PURE__ */ createIcon(filter, "FilterIcon");
export const EqIcon = /* @__PURE__ */ createIcon(eq, "EqIcon");
export const EffectIcon = /* @__PURE__ */ createIcon(effect, "EffectIcon");
export const SaturateIcon = /* @__PURE__ */ createIcon(
  saturate,
  "SaturateIcon"
);
export const AmpIcon = /* @__PURE__ */ createIcon(amp, "AmpIcon");
export const SpatialIcon = /* @__PURE__ */ createIcon(spatial, "SpatialIcon");
export const DenoiseIcon = /* @__PURE__ */ createIcon(denoise, "DenoiseIcon");
export const DefeedbackIcon = /* @__PURE__ */ createIcon(
  defeedback,
  "DefeedbackIcon"
);
export const VocalsIcon = /* @__PURE__ */ createIcon(vocals, "VocalsIcon");
export const ChainIcon = /* @__PURE__ */ createIcon(chain, "ChainIcon");
export const StretchIcon = /* @__PURE__ */ createIcon(stretch, "StretchIcon");
export const ShiftIcon = /* @__PURE__ */ createIcon(shift, "ShiftIcon");
export const TuneIcon = /* @__PURE__ */ createIcon(tune, "TuneIcon");
export const ScrubIcon = /* @__PURE__ */ createIcon(scrub, "ScrubIcon");
export const SinusoidalIcon = /* @__PURE__ */ createIcon(
  sinusoidal,
  "SinusoidalIcon"
);
export const SynthIcon = /* @__PURE__ */ createIcon(synth, "SynthIcon");
export const VoiceIcon = /* @__PURE__ */ createIcon(voice, "VoiceIcon");
export const NeuralIcon = /* @__PURE__ */ createIcon(neural, "NeuralIcon");
export const WaveareaIcon = /* @__PURE__ */ createIcon(
  wavearea,
  "WaveareaIcon"
);
export const LocatorIcon = /* @__PURE__ */ createIcon(locator, "LocatorIcon");
export const TimeSignatureIcon = /* @__PURE__ */ createIcon(
  timeSignature,
  "TimeSignatureIcon"
);
export const CompareIcon = /* @__PURE__ */ createIcon(compare, "CompareIcon");
export const ProcessIcon = /* @__PURE__ */ createIcon(process, "ProcessIcon");
export const ZoomInIcon = /* @__PURE__ */ createIcon(zoomIn, "ZoomInIcon");
export const ZoomOutIcon = /* @__PURE__ */ createIcon(zoomOut, "ZoomOutIcon");
export const ReverseIcon = /* @__PURE__ */ createIcon(reverse, "ReverseIcon");
export const SimplifyIcon = /* @__PURE__ */ createIcon(
  simplify,
  "SimplifyIcon"
);
export const FoldIcon = /* @__PURE__ */ createIcon(fold, "FoldIcon");
export const SelectIcon = /* @__PURE__ */ createIcon(select, "SelectIcon");
export const WaterfallIcon = /* @__PURE__ */ createIcon(
  waterfall,
  "WaterfallIcon"
);
export const WavefontIcon = /* @__PURE__ */ createIcon(
  wavefont,
  "WavefontIcon"
);
export const LinefontIcon = /* @__PURE__ */ createIcon(
  linefont,
  "LinefontIcon"
);
export const AudioGraphIcon = /* @__PURE__ */ createIcon(
  audioGraph,
  "AudioGraphIcon"
);
export const AudioBufferIcon = /* @__PURE__ */ createIcon(
  audioBuffer,
  "AudioBufferIcon"
);
export const MicOnIcon = /* @__PURE__ */ createIcon(micOn, "MicOnIcon");
export const MicOffIcon = /* @__PURE__ */ createIcon(micOff, "MicOffIcon");
export const PluginIcon = /* @__PURE__ */ createIcon(plugin, "PluginIcon");
export const DigitalFilterIcon = /* @__PURE__ */ createIcon(
  digitalFilter,
  "DigitalFilterIcon"
);
export const FourierTransformIcon = /* @__PURE__ */ createIcon(
  fourierTransform,
  "FourierTransformIcon"
);
export const WindowFunctionIcon = /* @__PURE__ */ createIcon(
  windowFunction,
  "WindowFunctionIcon"
);
export const PeriodicFunctionIcon = /* @__PURE__ */ createIcon(
  periodicFunction,
  "PeriodicFunctionIcon"
);
export const AWeightingIcon = /* @__PURE__ */ createIcon(
  aWeighting,
  "AWeightingIcon"
);
export const StftIcon = /* @__PURE__ */ createIcon(stft, "StftIcon");
export const WindowIcon = /* @__PURE__ */ createIcon(windowGlyph, "WindowIcon");
export const ResampleIcon = /* @__PURE__ */ createIcon(
  resample,
  "ResampleIcon"
);
export const NoteKeysIcon = /* @__PURE__ */ createIcon(
  noteKeys,
  "NoteKeysIcon"
);
export const ExtractAudioIcon = /* @__PURE__ */ createIcon(
  extractAudio,
  "ExtractAudioIcon"
);
export const VideoAudioIcon = /* @__PURE__ */ createIcon(
  videoAudio,
  "VideoAudioIcon"
);
export const ConvertIcon = /* @__PURE__ */ createIcon(convert, "ConvertIcon");
export const NormalizeIcon = /* @__PURE__ */ createIcon(
  normalize,
  "NormalizeIcon"
);
export const MusicalKeyIcon = /* @__PURE__ */ createIcon(
  musicalKey,
  "MusicalKeyIcon"
);
export const BpmIcon = /* @__PURE__ */ createIcon(bpm, "BpmIcon");
export const VocalRemoverIcon = /* @__PURE__ */ createIcon(
  vocalRemover,
  "VocalRemoverIcon"
);
export const PitchTempoIcon = /* @__PURE__ */ createIcon(
  pitchTempo,
  "PitchTempoIcon"
);
export const AddRackIcon = /* @__PURE__ */ createIcon(addRack, "AddRackIcon");
export const LimiterIcon = /* @__PURE__ */ createIcon(limiter, "LimiterIcon");
export const GateIcon = /* @__PURE__ */ createIcon(gate, "GateIcon");
export const DeEsserIcon = /* @__PURE__ */ createIcon(deEsser, "DeEsserIcon");
export const ChorusIcon = /* @__PURE__ */ createIcon(chorus, "ChorusIcon");
export const FlangerIcon = /* @__PURE__ */ createIcon(flanger, "FlangerIcon");
export const PhaserIcon = /* @__PURE__ */ createIcon(phaser, "PhaserIcon");
export const TremoloIcon = /* @__PURE__ */ createIcon(tremolo, "TremoloIcon");
export const BitcrusherIcon = /* @__PURE__ */ createIcon(
  bitcrusher,
  "BitcrusherIcon"
);
export const VocoderIcon = /* @__PURE__ */ createIcon(vocoder, "VocoderIcon");
export const LfoIcon = /* @__PURE__ */ createIcon(lfo, "LfoIcon");
export const SidechainIcon = /* @__PURE__ */ createIcon(
  sidechain,
  "SidechainIcon"
);
export const ExpanderIcon = /* @__PURE__ */ createIcon(
  expander,
  "ExpanderIcon"
);
export const CompanderIcon = /* @__PURE__ */ createIcon(
  compander,
  "CompanderIcon"
);
export const UnlimiterIcon = /* @__PURE__ */ createIcon(
  unlimiter,
  "UnlimiterIcon"
);
export const MultibandIcon = /* @__PURE__ */ createIcon(
  multiband,
  "MultibandIcon"
);
export const TransientIcon = /* @__PURE__ */ createIcon(
  transient,
  "TransientIcon"
);
export const ExciterIcon = /* @__PURE__ */ createIcon(exciter, "ExciterIcon");
export const BassEnhancerIcon = /* @__PURE__ */ createIcon(
  bassEnhancer,
  "BassEnhancerIcon"
);
export const AutoPanIcon = /* @__PURE__ */ createIcon(autoPan, "AutoPanIcon");
export const VibeIcon = /* @__PURE__ */ createIcon(vibe, "VibeIcon");
export const WahIcon = /* @__PURE__ */ createIcon(wah, "WahIcon");
export const RotaryIcon = /* @__PURE__ */ createIcon(rotary, "RotaryIcon");
export const StutterIcon = /* @__PURE__ */ createIcon(stutter, "StutterIcon");
export const InsertIcon = /* @__PURE__ */ createIcon(insert, "InsertIcon");
export const TunerIcon = /* @__PURE__ */ createIcon(tuner, "TunerIcon");
export const SpectrogramIcon = /* @__PURE__ */ createIcon(
  spectrogram,
  "SpectrogramIcon"
);
export const RoomMeasureIcon = /* @__PURE__ */ createIcon(
  roomMeasure,
  "RoomMeasureIcon"
);
export const AudioToMidiIcon = /* @__PURE__ */ createIcon(
  audioToMidi,
  "AudioToMidiIcon"
);
export const MidiToAudioIcon = /* @__PURE__ */ createIcon(
  midiToAudio,
  "MidiToAudioIcon"
);
export const ImportAudioIcon = /* @__PURE__ */ createIcon(
  importAudio,
  "ImportAudioIcon"
);
export const ExportAudioIcon = /* @__PURE__ */ createIcon(
  exportAudio,
  "ExportAudioIcon"
);
export const CrateIcon = /* @__PURE__ */ createIcon(crate, "CrateIcon");
export const DesilenceIcon = /* @__PURE__ */ createIcon(
  desilence,
  "DesilenceIcon"
);
export const DewowIcon = /* @__PURE__ */ createIcon(dewow, "DewowIcon");
export const LatencyIcon = /* @__PURE__ */ createIcon(latency, "LatencyIcon");
export const LosslessCheckIcon = /* @__PURE__ */ createIcon(
  losslessCheck,
  "LosslessCheckIcon"
);
export const ProsodyIcon = /* @__PURE__ */ createIcon(prosody, "ProsodyIcon");
export const StemsIcon = /* @__PURE__ */ createIcon(stems, "StemsIcon");
export const ToneIcon = /* @__PURE__ */ createIcon(tone, "ToneIcon");
export const SamplerIcon = /* @__PURE__ */ createIcon(sampler, "SamplerIcon");
export const DrumMachineIcon = /* @__PURE__ */ createIcon(
  drumMachine,
  "DrumMachineIcon"
);
export const MonoSynthIcon = /* @__PURE__ */ createIcon(
  monoSynth,
  "MonoSynthIcon"
);
export const ElectricPianoIcon = /* @__PURE__ */ createIcon(
  electricPiano,
  "ElectricPianoIcon"
);
export const OrganIcon = /* @__PURE__ */ createIcon(organ, "OrganIcon");
export const StringMachineIcon = /* @__PURE__ */ createIcon(
  stringMachine,
  "StringMachineIcon"
);
export const GuitarIcon = /* @__PURE__ */ createIcon(guitar, "GuitarIcon");
export const FmSynthIcon = /* @__PURE__ */ createIcon(fmSynth, "FmSynthIcon");
export const WaveShaperIcon = /* @__PURE__ */ createIcon(
  waveShaper,
  "WaveShaperIcon"
);
export const TranscribeIcon = /* @__PURE__ */ createIcon(
  transcribe,
  "TranscribeIcon"
);
export const TuningForkIcon = /* @__PURE__ */ createIcon(
  tuningFork,
  "TuningForkIcon"
);
export const AssertIcon = /* @__PURE__ */ createIcon(assert, "AssertIcon");
export const TestIcon = /* @__PURE__ */ createIcon(test, "TestIcon");
export const SoloIcon = /* @__PURE__ */ createIcon(solo, "SoloIcon");
export const ArmIcon = /* @__PURE__ */ createIcon(arm, "ArmIcon");
export const MonitorIcon = /* @__PURE__ */ createIcon(monitor, "MonitorIcon");
export const PanIcon = /* @__PURE__ */ createIcon(pan, "PanIcon");
export const SendIcon = /* @__PURE__ */ createIcon(send, "SendIcon");
export const BusIcon = /* @__PURE__ */ createIcon(bus, "BusIcon");
export const GroupIcon = /* @__PURE__ */ createIcon(group, "GroupIcon");
export const MasterIcon = /* @__PURE__ */ createIcon(master, "MasterIcon");
export const PhaseIcon = /* @__PURE__ */ createIcon(phase, "PhaseIcon");
export const WidthIcon = /* @__PURE__ */ createIcon(width, "WidthIcon");
export const UtilityIcon = /* @__PURE__ */ createIcon(utility, "UtilityIcon");
export const MidSideIcon = /* @__PURE__ */ createIcon(midSide, "MidSideIcon");
export const FreezeIcon = /* @__PURE__ */ createIcon(freeze, "FreezeIcon");
export const BounceIcon = /* @__PURE__ */ createIcon(bounce, "BounceIcon");
export const MuteIcon = /* @__PURE__ */ createIcon(mute, "MuteIcon");
export const VolumeIcon = /* @__PURE__ */ createIcon(volume, "VolumeIcon");
export const MidiIcon = /* @__PURE__ */ createIcon(midi, "MidiIcon");
export const VelocityIcon = /* @__PURE__ */ createIcon(
  velocity,
  "VelocityIcon"
);
export const QuantizeIcon = /* @__PURE__ */ createIcon(
  quantize,
  "QuantizeIcon"
);
export const LegatoIcon = /* @__PURE__ */ createIcon(legato, "LegatoIcon");
export const InvertIcon = /* @__PURE__ */ createIcon(invert, "InvertIcon");
export const ChanceIcon = /* @__PURE__ */ createIcon(chance, "ChanceIcon");
export const ChordIcon = /* @__PURE__ */ createIcon(chord, "ChordIcon");
export const ScaleIcon = /* @__PURE__ */ createIcon(scale, "ScaleIcon");
export const ArpeggiatorIcon = /* @__PURE__ */ createIcon(
  arpeggiator,
  "ArpeggiatorIcon"
);
export const PitchBendIcon = /* @__PURE__ */ createIcon(
  pitchBend,
  "PitchBendIcon"
);
export const ModWheelIcon = /* @__PURE__ */ createIcon(
  modWheel,
  "ModWheelIcon"
);
export const SustainIcon = /* @__PURE__ */ createIcon(sustain, "SustainIcon");
export const NoteIcon = /* @__PURE__ */ createIcon(note, "NoteIcon");

/** Every icon, by the name its catalog entry carries. */
export const icons = {
  "a-weighting": AWeightingIcon,
  "add-audio-track": AddAudioTrackIcon,
  "add-automation": AddAutomationIcon,
  "add-lane": AddLaneIcon,
  "add-midi-track": AddMidiTrackIcon,
  "add-rack": AddRackIcon,
  amp: AmpIcon,
  arm: ArmIcon,
  arpeggiator: ArpeggiatorIcon,
  "arrow-down": ArrowDownIcon,
  "arrow-left": ArrowLeftIcon,
  "arrow-right": ArrowRightIcon,
  "arrow-up": ArrowUpIcon,
  assert: AssertIcon,
  "audio-buffer": AudioBufferIcon,
  "audio-graph": AudioGraphIcon,
  "audio-to-midi": AudioToMidiIcon,
  "audio-type": AudioTypeIcon,
  auditory: AuditoryIcon,
  "auto-pan": AutoPanIcon,
  automation: AutomationIcon,
  "automation-arm": AutomationArmIcon,
  bandpass: BandpassIcon,
  "bass-enhancer": BassEnhancerIcon,
  beat: BeatIcon,
  bitcrusher: BitcrusherIcon,
  "book-open": BookOpenIcon,
  bot: BotIcon,
  bounce: BounceIcon,
  bpm: BpmIcon,
  braces: BracesIcon,
  bus: BusIcon,
  "cassette-tape": CassetteTapeIcon,
  chain: ChainIcon,
  chance: ChanceIcon,
  "channel-eq": ChannelEqIcon,
  check: CheckIcon,
  "chevron-down": ChevronDownIcon,
  "chevron-left": ChevronLeftIcon,
  "chevron-right": ChevronRightIcon,
  "chevron-up": ChevronUpIcon,
  "chevrons-up-down": ChevronsUpDownIcon,
  chord: ChordIcon,
  chorus: ChorusIcon,
  clip: ClipIcon,
  clipboard: ClipboardIcon,
  clock: ClockIcon,
  code: CodeIcon,
  compander: CompanderIcon,
  compare: CompareIcon,
  component: ComponentIcon,
  compressor: CompressorIcon,
  contrast: ContrastIcon,
  convert: ConvertIcon,
  copy: CopyIcon,
  "copy-to-track": CopyToTrackIcon,
  "corner-down-left": CornerDownLeftIcon,
  "count-in": CountInIcon,
  cpu: CpuIcon,
  crate: CrateIcon,
  crop: CropIcon,
  "de-esser": DeEsserIcon,
  decode: DecodeIcon,
  defeedback: DefeedbackIcon,
  delay: DelayIcon,
  denoise: DenoiseIcon,
  desilence: DesilenceIcon,
  dewow: DewowIcon,
  dial: DialIcon,
  "digital-filter": DigitalFilterIcon,
  distortion: DistortionIcon,
  download: DownloadIcon,
  droplet: DropletIcon,
  "drum-machine": DrumMachineIcon,
  duplicate: DuplicateIcon,
  effect: EffectIcon,
  "electric-piano": ElectricPianoIcon,
  ellipsis: EllipsisIcon,
  encode: EncodeIcon,
  envelope: EnvelopeIcon,
  eq: EqIcon,
  exciter: ExciterIcon,
  expander: ExpanderIcon,
  "export-audio": ExportAudioIcon,
  "external-link": ExternalLinkIcon,
  "extract-audio": ExtractAudioIcon,
  fade: FadeIcon,
  fader: FaderIcon,
  faders: FadersIcon,
  "fast-forward": FastForwardIcon,
  "file-plus": FilePlusIcon,
  "file-text": FileTextIcon,
  filter: FilterIcon,
  "finer-grid": FinerGridIcon,
  fit: FitIcon,
  flanger: FlangerIcon,
  "flask-conical": FlaskConicalIcon,
  "fm-synth": FmSynthIcon,
  fold: FoldIcon,
  "folder-open": FolderOpenIcon,
  "fourier-transform": FourierTransformIcon,
  freeze: FreezeIcon,
  gate: GateIcon,
  gauge: GaugeIcon,
  "graphic-eq": GraphicEqIcon,
  group: GroupIcon,
  guitar: GuitarIcon,
  headphones: HeadphonesIcon,
  highpass: HighpassIcon,
  highshelf: HighshelfIcon,
  "import-audio": ImportAudioIcon,
  info: InfoIcon,
  insert: InsertIcon,
  "insert-time": InsertTimeIcon,
  invert: InvertIcon,
  jack: JackIcon,
  join: JoinIcon,
  keyboard: KeyboardIcon,
  knob: KnobIcon,
  latency: LatencyIcon,
  "layout-grid": LayoutGridIcon,
  legato: LegatoIcon,
  lfo: LfoIcon,
  limiter: LimiterIcon,
  linefont: LinefontIcon,
  locator: LocatorIcon,
  link: LinkIcon,
  lock: LockIcon,
  "lock-open": LockOpenIcon,
  loop: LoopIcon,
  "lossless-check": LosslessCheckIcon,
  loudness: LoudnessIcon,
  lowpass: LowpassIcon,
  lowshelf: LowshelfIcon,
  magnet: MagnetIcon,
  master: MasterIcon,
  maximize: MaximizeIcon,
  measure: MeasureIcon,
  menu: MenuIcon,
  meter: MeterIcon,
  metronome: MetronomeIcon,
  mic: MicIcon,
  "mic-off": MicOffIcon,
  "mic-on": MicOnIcon,
  "mid-side": MidSideIcon,
  midi: MidiIcon,
  "midi-notes": MidiNotesIcon,
  "midi-to-audio": MidiToAudioIcon,
  minimize: MinimizeIcon,
  minus: MinusIcon,
  mir: MirIcon,
  "mod-wheel": ModWheelIcon,
  monitor: MonitorIcon,
  mono: MonoIcon,
  "mono-synth": MonoSynthIcon,
  moon: MoonIcon,
  multiband: MultibandIcon,
  "musical-key": MusicalKeyIcon,
  mute: MuteIcon,
  neural: NeuralIcon,
  "next-marker": NextMarkerIcon,
  "no-fades": NoFadesIcon,
  normalize: NormalizeIcon,
  notch: NotchIcon,
  note: NoteIcon,
  "note-keys": NoteKeysIcon,
  organ: OrganIcon,
  package: PackageIcon,
  pad: PadIcon,
  pan: PanIcon,
  "panel-left": PanelLeftIcon,
  patchbay: PatchbayIcon,
  pause: PauseIcon,
  "pcm-convert": PcmConvertIcon,
  peaking: PeakingIcon,
  pencil: PencilIcon,
  "periodic-function": PeriodicFunctionIcon,
  phase: PhaseIcon,
  phaser: PhaserIcon,
  piano: PianoIcon,
  "piano-roll": PianoRollIcon,
  pin: PinIcon,
  pitch: PitchIcon,
  "pitch-bend": PitchBendIcon,
  "pitch-tempo": PitchTempoIcon,
  play: PlayIcon,
  playhead: PlayheadIcon,
  plot: PlotIcon,
  plugin: PluginIcon,
  plus: PlusIcon,
  power: PowerIcon,
  "previous-marker": PreviousMarkerIcon,
  process: ProcessIcon,
  prosody: ProsodyIcon,
  "punch-in": PunchInIcon,
  "punch-out": PunchOutIcon,
  quantize: QuantizeIcon,
  rack: RackIcon,
  record: RecordIcon,
  redo: RedoIcon,
  resample: ResampleIcon,
  reverb: ReverbIcon,
  reverse: ReverseIcon,
  "room-measure": RoomMeasureIcon,
  rotary: RotaryIcon,
  "rotate-ccw": RotateCcwIcon,
  rss: RssIcon,
  sampler: SamplerIcon,
  saturate: SaturateIcon,
  save: SaveIcon,
  "save-as": SaveAsIcon,
  scale: ScaleIcon,
  scissors: ScissorsIcon,
  scope: ScopeIcon,
  scrub: ScrubIcon,
  search: SearchIcon,
  select: SelectIcon,
  send: SendIcon,
  sequencer: SequencerIcon,
  shapes: ShapesIcon,
  shift: ShiftIcon,
  sidechain: SidechainIcon,
  simplify: SimplifyIcon,
  sinusoidal: SinusoidalIcon,
  "skip-back": SkipBackIcon,
  "skip-forward": SkipForwardIcon,
  "sliders-horizontal": SlidersHorizontalIcon,
  solo: SoloIcon,
  sparkles: SparklesIcon,
  spatial: SpatialIcon,
  speaker: SpeakerIcon,
  spectral: SpectralIcon,
  spectrogram: SpectrogramIcon,
  spectrum: SpectrumIcon,
  split: SplitIcon,
  stems: StemsIcon,
  stereo: StereoIcon,
  stft: StftIcon,
  stop: StopIcon,
  stretch: StretchIcon,
  "string-machine": StringMachineIcon,
  stutter: StutterIcon,
  sun: SunIcon,
  sustain: SustainIcon,
  synth: SynthIcon,
  takes: TakesIcon,
  test: TestIcon,
  "tilt-eq": TiltEqIcon,
  "time-signature": TimeSignatureIcon,
  tone: ToneIcon,
  tracks: TracksIcon,
  transcribe: TranscribeIcon,
  transient: TransientIcon,
  trash: TrashIcon,
  tremolo: TremoloIcon,
  "triangle-alert": TriangleAlertIcon,
  triplets: TripletsIcon,
  tune: TuneIcon,
  tuner: TunerIcon,
  "tuning-fork": TuningForkIcon,
  undo: UndoIcon,
  unlimiter: UnlimiterIcon,
  upload: UploadIcon,
  utility: UtilityIcon,
  velocity: VelocityIcon,
  vibe: VibeIcon,
  "video-audio": VideoAudioIcon,
  "vinyl-record": VinylRecordIcon,
  "vocal-remover": VocalRemoverIcon,
  vocals: VocalsIcon,
  vocoder: VocoderIcon,
  voice: VoiceIcon,
  volume: VolumeIcon,
  wah: WahIcon,
  waterfall: WaterfallIcon,
  "wave-sawtooth": WaveSawtoothIcon,
  "wave-shaper": WaveShaperIcon,
  "wave-sine": WaveSineIcon,
  "wave-square": WaveSquareIcon,
  "wave-triangle": WaveTriangleIcon,
  wavearea: WaveareaIcon,
  wavefont: WavefontIcon,
  waveform: WaveformIcon,
  weighting: WeightingIcon,
  "wider-grid": WiderGridIcon,
  width: WidthIcon,
  window: WindowIcon,
  "window-function": WindowFunctionIcon,
  x: XIcon,
  "xy-pad": XyPadIcon,
  "zoom-in": ZoomInIcon,
  "zoom-out": ZoomOutIcon,
};
