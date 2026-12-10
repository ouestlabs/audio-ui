import {
  createElement,
  type ReactNode,
  type SVGProps,
  useId,
  useMemo,
} from "react";
import { type DrawnNode, draw } from "../../core/draw.ts";
import { type CurveOptions, curveGlyph, type Glyph } from "../../core/glyph.ts";
import * as glyphs from "../../core/glyphs.ts";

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

export const KnobIcon = createIcon(glyphs.knob, "KnobIcon");
export const TracksIcon = createIcon(glyphs.tracks, "TracksIcon");
export const RackIcon = createIcon(glyphs.rack, "RackIcon");
export const FadersIcon = createIcon(glyphs.faders, "FadersIcon");
export const WaveformIcon = createIcon(glyphs.waveform, "WaveformIcon");
export const EnvelopeIcon = createIcon(glyphs.envelope, "EnvelopeIcon");
export const XyPadIcon = createIcon(glyphs.xyPad, "XyPadIcon");
export const PadIcon = createIcon(glyphs.pad, "PadIcon");
export const PianoIcon = createIcon(glyphs.piano, "PianoIcon");
export const MeterIcon = createIcon(glyphs.meter, "MeterIcon");
export const GaugeIcon = createIcon(glyphs.gauge, "GaugeIcon");
export const SpectrumIcon = createIcon(glyphs.spectrum, "SpectrumIcon");
export const ScopeIcon = createIcon(glyphs.scope, "ScopeIcon");
export const PlotIcon = createIcon(glyphs.plot, "PlotIcon");
export const PlayIcon = createIcon(glyphs.play, "PlayIcon");
export const PauseIcon = createIcon(glyphs.pause, "PauseIcon");
export const StopIcon = createIcon(glyphs.stop, "StopIcon");
export const RecordIcon = createIcon(glyphs.record, "RecordIcon");
export const LoopIcon = createIcon(glyphs.loop, "LoopIcon");
export const MicIcon = createIcon(glyphs.mic, "MicIcon");
export const SpeakerIcon = createIcon(glyphs.speaker, "SpeakerIcon");
export const HeadphonesIcon = createIcon(glyphs.headphones, "HeadphonesIcon");
export const SequencerIcon = createIcon(glyphs.sequencer, "SequencerIcon");
export const PianoRollIcon = createIcon(glyphs.pianoRoll, "PianoRollIcon");
export const CompressorIcon = createIcon(glyphs.compressor, "CompressorIcon");
export const DelayIcon = createIcon(glyphs.delay, "DelayIcon");
export const ReverbIcon = createIcon(glyphs.reverb, "ReverbIcon");
export const DistortionIcon = createIcon(glyphs.distortion, "DistortionIcon");
export const StereoIcon = createIcon(glyphs.stereo, "StereoIcon");
export const MonoIcon = createIcon(glyphs.mono, "MonoIcon");
export const CassetteTapeIcon = createIcon(
  glyphs.cassetteTape,
  "CassetteTapeIcon"
);
export const VinylRecordIcon = createIcon(
  glyphs.vinylRecord,
  "VinylRecordIcon"
);
export const ClipIcon = createIcon(glyphs.clip, "ClipIcon");
export const AutomationIcon = createIcon(glyphs.automation, "AutomationIcon");
export const MagnetIcon = createIcon(glyphs.magnet, "MagnetIcon");
export const WaveSineIcon = createIcon(glyphs.waveSine, "WaveSineIcon");
export const WaveSquareIcon = createIcon(glyphs.waveSquare, "WaveSquareIcon");
export const WaveSawtoothIcon = createIcon(
  glyphs.waveSawtooth,
  "WaveSawtoothIcon"
);
export const WaveTriangleIcon = createIcon(
  glyphs.waveTriangle,
  "WaveTriangleIcon"
);
export const LowpassIcon = createIcon(glyphs.lowpass, "LowpassIcon");
export const HighpassIcon = createIcon(glyphs.highpass, "HighpassIcon");
export const BandpassIcon = createIcon(glyphs.bandpass, "BandpassIcon");
export const NotchIcon = createIcon(glyphs.notch, "NotchIcon");
export const LowshelfIcon = createIcon(glyphs.lowshelf, "LowshelfIcon");
export const HighshelfIcon = createIcon(glyphs.highshelf, "HighshelfIcon");
export const PeakingIcon = createIcon(glyphs.peaking, "PeakingIcon");
export const ChannelEqIcon = createIcon(glyphs.channelEq, "ChannelEqIcon");
export const GraphicEqIcon = createIcon(glyphs.graphicEq, "GraphicEqIcon");
export const TiltEqIcon = createIcon(glyphs.tiltEq, "TiltEqIcon");
export const MetronomeIcon = createIcon(glyphs.metronome, "MetronomeIcon");
export const JackIcon = createIcon(glyphs.jack, "JackIcon");
export const PatchbayIcon = createIcon(glyphs.patchbay, "PatchbayIcon");
export const FaderIcon = createIcon(glyphs.fader, "FaderIcon");
export const PlayheadIcon = createIcon(glyphs.playhead, "PlayheadIcon");
export const SparklesIcon = createIcon(glyphs.sparkles, "SparklesIcon");
export const BotIcon = createIcon(glyphs.bot, "BotIcon");
export const SkipBackIcon = createIcon(glyphs.skipBack, "SkipBackIcon");
export const PunchInIcon = createIcon(glyphs.punchIn, "PunchInIcon");
export const PunchOutIcon = createIcon(glyphs.punchOut, "PunchOutIcon");
export const CountInIcon = createIcon(glyphs.countIn, "CountInIcon");
export const AutomationArmIcon = createIcon(
  glyphs.automationArm,
  "AutomationArmIcon"
);
export const FastForwardIcon = createIcon(
  glyphs.fastForward,
  "FastForwardIcon"
);
export const SkipForwardIcon = createIcon(
  glyphs.skipForward,
  "SkipForwardIcon"
);
export const PreviousMarkerIcon = createIcon(
  glyphs.previousMarker,
  "PreviousMarkerIcon"
);
export const NextMarkerIcon = createIcon(glyphs.nextMarker, "NextMarkerIcon");
export const DialIcon = createIcon(glyphs.dial, "DialIcon");
export const SplitIcon = createIcon(glyphs.split, "SplitIcon");
export const JoinIcon = createIcon(glyphs.join, "JoinIcon");
export const FadeIcon = createIcon(glyphs.fade, "FadeIcon");
export const NoFadesIcon = createIcon(glyphs.noFades, "NoFadesIcon");
export const InsertTimeIcon = createIcon(glyphs.insertTime, "InsertTimeIcon");
export const TakesIcon = createIcon(glyphs.takes, "TakesIcon");
export const AddLaneIcon = createIcon(glyphs.addLane, "AddLaneIcon");
export const AddAutomationIcon = createIcon(
  glyphs.addAutomation,
  "AddAutomationIcon"
);
export const AddAudioTrackIcon = createIcon(
  glyphs.addAudioTrack,
  "AddAudioTrackIcon"
);
export const AddMidiTrackIcon = createIcon(
  glyphs.addMidiTrack,
  "AddMidiTrackIcon"
);
export const CopyToTrackIcon = createIcon(
  glyphs.copyToTrack,
  "CopyToTrackIcon"
);
export const TripletsIcon = createIcon(glyphs.triplets, "TripletsIcon");
export const FinerGridIcon = createIcon(glyphs.finerGrid, "FinerGridIcon");
export const WiderGridIcon = createIcon(glyphs.widerGrid, "WiderGridIcon");
export const FitIcon = createIcon(glyphs.fit, "FitIcon");
export const CheckIcon = createIcon(glyphs.check, "CheckIcon");
export const ScissorsIcon = createIcon(glyphs.scissors, "ScissorsIcon");
export const CopyIcon = createIcon(glyphs.copy, "CopyIcon");
export const ClipboardIcon = createIcon(glyphs.clipboard, "ClipboardIcon");
export const DuplicateIcon = createIcon(glyphs.duplicate, "DuplicateIcon");
export const TrashIcon = createIcon(glyphs.trash, "TrashIcon");
export const DropletIcon = createIcon(glyphs.droplet, "DropletIcon");
export const PencilIcon = createIcon(glyphs.pencil, "PencilIcon");
export const LockIcon = createIcon(glyphs.lock, "LockIcon");
export const LockOpenIcon = createIcon(glyphs.lockOpen, "LockOpenIcon");
export const PowerIcon = createIcon(glyphs.power, "PowerIcon");
export const ClockIcon = createIcon(glyphs.clock, "ClockIcon");
export const PlusIcon = createIcon(glyphs.plus, "PlusIcon");
export const MinusIcon = createIcon(glyphs.minus, "MinusIcon");
export const EllipsisIcon = createIcon(glyphs.ellipsis, "EllipsisIcon");
export const MenuIcon = createIcon(glyphs.menu, "MenuIcon");
export const FilePlusIcon = createIcon(glyphs.filePlus, "FilePlusIcon");
export const FolderOpenIcon = createIcon(glyphs.folderOpen, "FolderOpenIcon");
export const FileTextIcon = createIcon(glyphs.fileText, "FileTextIcon");
export const PackageIcon = createIcon(glyphs.package, "PackageIcon");
export const SaveIcon = createIcon(glyphs.save, "SaveIcon");
export const SaveAsIcon = createIcon(glyphs.saveAs, "SaveAsIcon");
export const DownloadIcon = createIcon(glyphs.download, "DownloadIcon");
export const UploadIcon = createIcon(glyphs.upload, "UploadIcon");
export const SlidersHorizontalIcon = createIcon(
  glyphs.slidersHorizontal,
  "SlidersHorizontalIcon"
);
export const UndoIcon = createIcon(glyphs.undo, "UndoIcon");
export const RedoIcon = createIcon(glyphs.redo, "RedoIcon");
export const KeyboardIcon = createIcon(glyphs.keyboard, "KeyboardIcon");
export const PanelLeftIcon = createIcon(glyphs.panelLeft, "PanelLeftIcon");
export const MaximizeIcon = createIcon(glyphs.maximize, "MaximizeIcon");
export const MinimizeIcon = createIcon(glyphs.minimize, "MinimizeIcon");
export const PinIcon = createIcon(glyphs.pin, "PinIcon");
export const XIcon = createIcon(glyphs.x, "XIcon");
export const SearchIcon = createIcon(glyphs.search, "SearchIcon");
export const CropIcon = createIcon(glyphs.crop, "CropIcon");
export const CodeIcon = createIcon(glyphs.code, "CodeIcon");
export const InfoIcon = createIcon(glyphs.info, "InfoIcon");
export const TriangleAlertIcon = createIcon(
  glyphs.triangleAlert,
  "TriangleAlertIcon"
);
export const ExternalLinkIcon = createIcon(
  glyphs.externalLink,
  "ExternalLinkIcon"
);
export const CornerDownLeftIcon = createIcon(
  glyphs.cornerDownLeft,
  "CornerDownLeftIcon"
);
export const BookOpenIcon = createIcon(glyphs.bookOpen, "BookOpenIcon");
export const RssIcon = createIcon(glyphs.rss, "RssIcon");
export const ArrowUpIcon = createIcon(glyphs.arrowUp, "ArrowUpIcon");
export const ArrowDownIcon = createIcon(glyphs.arrowDown, "ArrowDownIcon");
export const ArrowLeftIcon = createIcon(glyphs.arrowLeft, "ArrowLeftIcon");
export const ArrowRightIcon = createIcon(glyphs.arrowRight, "ArrowRightIcon");
export const ChevronRightIcon = createIcon(
  glyphs.chevronRight,
  "ChevronRightIcon"
);
export const ChevronLeftIcon = createIcon(
  glyphs.chevronLeft,
  "ChevronLeftIcon"
);
export const ChevronUpIcon = createIcon(glyphs.chevronUp, "ChevronUpIcon");
export const ChevronDownIcon = createIcon(
  glyphs.chevronDown,
  "ChevronDownIcon"
);
export const ChevronsUpDownIcon = createIcon(
  glyphs.chevronsUpDown,
  "ChevronsUpDownIcon"
);
export const RotateCcwIcon = createIcon(glyphs.rotateCcw, "RotateCcwIcon");
export const ShapesIcon = createIcon(glyphs.shapes, "ShapesIcon");
export const ComponentIcon = createIcon(glyphs.component, "ComponentIcon");
export const BracesIcon = createIcon(glyphs.braces, "BracesIcon");
export const LayoutGridIcon = createIcon(glyphs.layoutGrid, "LayoutGridIcon");
export const ContrastIcon = createIcon(glyphs.contrast, "ContrastIcon");
export const SunIcon = createIcon(glyphs.sun, "SunIcon");
export const MoonIcon = createIcon(glyphs.moon, "MoonIcon");
export const CpuIcon = createIcon(glyphs.cpu, "CpuIcon");
export const FlaskConicalIcon = createIcon(
  glyphs.flaskConical,
  "FlaskConicalIcon"
);
export const DecodeIcon = createIcon(glyphs.decode, "DecodeIcon");
export const EncodeIcon = createIcon(glyphs.encode, "EncodeIcon");
export const MidiNotesIcon = createIcon(glyphs.midiNotes, "MidiNotesIcon");
export const AudioTypeIcon = createIcon(glyphs.audioType, "AudioTypeIcon");
export const PcmConvertIcon = createIcon(glyphs.pcmConvert, "PcmConvertIcon");
export const LoudnessIcon = createIcon(glyphs.loudness, "LoudnessIcon");
export const MeasureIcon = createIcon(glyphs.measure, "MeasureIcon");
export const SpectralIcon = createIcon(glyphs.spectral, "SpectralIcon");
export const PitchIcon = createIcon(glyphs.pitch, "PitchIcon");
export const BeatIcon = createIcon(glyphs.beat, "BeatIcon");
export const MirIcon = createIcon(glyphs.mir, "MirIcon");
export const AuditoryIcon = createIcon(glyphs.auditory, "AuditoryIcon");
export const WeightingIcon = createIcon(glyphs.weighting, "WeightingIcon");
export const FilterIcon = createIcon(glyphs.filter, "FilterIcon");
export const EqIcon = createIcon(glyphs.eq, "EqIcon");
export const EffectIcon = createIcon(glyphs.effect, "EffectIcon");
export const SaturateIcon = createIcon(glyphs.saturate, "SaturateIcon");
export const AmpIcon = createIcon(glyphs.amp, "AmpIcon");
export const SpatialIcon = createIcon(glyphs.spatial, "SpatialIcon");
export const DenoiseIcon = createIcon(glyphs.denoise, "DenoiseIcon");
export const DefeedbackIcon = createIcon(glyphs.defeedback, "DefeedbackIcon");
export const VocalsIcon = createIcon(glyphs.vocals, "VocalsIcon");
export const ChainIcon = createIcon(glyphs.chain, "ChainIcon");
export const StretchIcon = createIcon(glyphs.stretch, "StretchIcon");
export const ShiftIcon = createIcon(glyphs.shift, "ShiftIcon");
export const TuneIcon = createIcon(glyphs.tune, "TuneIcon");
export const ScrubIcon = createIcon(glyphs.scrub, "ScrubIcon");
export const SinusoidalIcon = createIcon(glyphs.sinusoidal, "SinusoidalIcon");
export const SynthIcon = createIcon(glyphs.synth, "SynthIcon");
export const VoiceIcon = createIcon(glyphs.voice, "VoiceIcon");
export const NeuralIcon = createIcon(glyphs.neural, "NeuralIcon");
export const WaveareaIcon = createIcon(glyphs.wavearea, "WaveareaIcon");
export const LocatorIcon = createIcon(glyphs.locator, "LocatorIcon");
export const TimeSignatureIcon = createIcon(
  glyphs.timeSignature,
  "TimeSignatureIcon"
);
export const CompareIcon = createIcon(glyphs.compare, "CompareIcon");
export const ProcessIcon = createIcon(glyphs.process, "ProcessIcon");
export const ZoomInIcon = createIcon(glyphs.zoomIn, "ZoomInIcon");
export const ZoomOutIcon = createIcon(glyphs.zoomOut, "ZoomOutIcon");
export const ReverseIcon = createIcon(glyphs.reverse, "ReverseIcon");
export const SimplifyIcon = createIcon(glyphs.simplify, "SimplifyIcon");
export const FoldIcon = createIcon(glyphs.fold, "FoldIcon");
export const SelectIcon = createIcon(glyphs.select, "SelectIcon");
export const WaterfallIcon = createIcon(glyphs.waterfall, "WaterfallIcon");
export const WavefontIcon = createIcon(glyphs.wavefont, "WavefontIcon");
export const LinefontIcon = createIcon(glyphs.linefont, "LinefontIcon");
export const AudioGraphIcon = createIcon(glyphs.audioGraph, "AudioGraphIcon");
export const AudioBufferIcon = createIcon(
  glyphs.audioBuffer,
  "AudioBufferIcon"
);
export const MicOnIcon = createIcon(glyphs.micOn, "MicOnIcon");
export const MicOffIcon = createIcon(glyphs.micOff, "MicOffIcon");
export const PluginIcon = createIcon(glyphs.plugin, "PluginIcon");
export const DigitalFilterIcon = createIcon(
  glyphs.digitalFilter,
  "DigitalFilterIcon"
);
export const FourierTransformIcon = createIcon(
  glyphs.fourierTransform,
  "FourierTransformIcon"
);
export const WindowFunctionIcon = createIcon(
  glyphs.windowFunction,
  "WindowFunctionIcon"
);
export const PeriodicFunctionIcon = createIcon(
  glyphs.periodicFunction,
  "PeriodicFunctionIcon"
);
export const AWeightingIcon = createIcon(glyphs.aWeighting, "AWeightingIcon");
export const StftIcon = createIcon(glyphs.stft, "StftIcon");
export const WindowIcon = createIcon(glyphs.window, "WindowIcon");
export const ResampleIcon = createIcon(glyphs.resample, "ResampleIcon");
export const NoteKeysIcon = createIcon(glyphs.noteKeys, "NoteKeysIcon");
export const ExtractAudioIcon = createIcon(
  glyphs.extractAudio,
  "ExtractAudioIcon"
);
export const VideoAudioIcon = createIcon(glyphs.videoAudio, "VideoAudioIcon");
export const ConvertIcon = createIcon(glyphs.convert, "ConvertIcon");
export const NormalizeIcon = createIcon(glyphs.normalize, "NormalizeIcon");
export const MusicalKeyIcon = createIcon(glyphs.musicalKey, "MusicalKeyIcon");
export const BpmIcon = createIcon(glyphs.bpm, "BpmIcon");
export const VocalRemoverIcon = createIcon(
  glyphs.vocalRemover,
  "VocalRemoverIcon"
);
export const PitchTempoIcon = createIcon(glyphs.pitchTempo, "PitchTempoIcon");
export const AddRackIcon = createIcon(glyphs.addRack, "AddRackIcon");
export const LimiterIcon = createIcon(glyphs.limiter, "LimiterIcon");
export const GateIcon = createIcon(glyphs.gate, "GateIcon");
export const DeEsserIcon = createIcon(glyphs.deEsser, "DeEsserIcon");
export const ChorusIcon = createIcon(glyphs.chorus, "ChorusIcon");
export const FlangerIcon = createIcon(glyphs.flanger, "FlangerIcon");
export const PhaserIcon = createIcon(glyphs.phaser, "PhaserIcon");
export const TremoloIcon = createIcon(glyphs.tremolo, "TremoloIcon");
export const BitcrusherIcon = createIcon(glyphs.bitcrusher, "BitcrusherIcon");
export const VocoderIcon = createIcon(glyphs.vocoder, "VocoderIcon");
export const LfoIcon = createIcon(glyphs.lfo, "LfoIcon");
export const SidechainIcon = createIcon(glyphs.sidechain, "SidechainIcon");
export const ExpanderIcon = createIcon(glyphs.expander, "ExpanderIcon");
export const CompanderIcon = createIcon(glyphs.compander, "CompanderIcon");
export const UnlimiterIcon = createIcon(glyphs.unlimiter, "UnlimiterIcon");
export const MultibandIcon = createIcon(glyphs.multiband, "MultibandIcon");
export const TransientIcon = createIcon(glyphs.transient, "TransientIcon");
export const ExciterIcon = createIcon(glyphs.exciter, "ExciterIcon");
export const BassEnhancerIcon = createIcon(
  glyphs.bassEnhancer,
  "BassEnhancerIcon"
);
export const AutoPanIcon = createIcon(glyphs.autoPan, "AutoPanIcon");
export const VibeIcon = createIcon(glyphs.vibe, "VibeIcon");
export const WahIcon = createIcon(glyphs.wah, "WahIcon");
export const RotaryIcon = createIcon(glyphs.rotary, "RotaryIcon");
export const StutterIcon = createIcon(glyphs.stutter, "StutterIcon");
export const InsertIcon = createIcon(glyphs.insert, "InsertIcon");
export const TunerIcon = createIcon(glyphs.tuner, "TunerIcon");
export const SpectrogramIcon = createIcon(
  glyphs.spectrogram,
  "SpectrogramIcon"
);
export const RoomMeasureIcon = createIcon(
  glyphs.roomMeasure,
  "RoomMeasureIcon"
);
export const AudioToMidiIcon = createIcon(
  glyphs.audioToMidi,
  "AudioToMidiIcon"
);
export const MidiToAudioIcon = createIcon(
  glyphs.midiToAudio,
  "MidiToAudioIcon"
);
export const ImportAudioIcon = createIcon(
  glyphs.importAudio,
  "ImportAudioIcon"
);
export const ExportAudioIcon = createIcon(
  glyphs.exportAudio,
  "ExportAudioIcon"
);
export const CrateIcon = createIcon(glyphs.crate, "CrateIcon");
export const DesilenceIcon = createIcon(glyphs.desilence, "DesilenceIcon");
export const DewowIcon = createIcon(glyphs.dewow, "DewowIcon");
export const LatencyIcon = createIcon(glyphs.latency, "LatencyIcon");
export const LosslessCheckIcon = createIcon(
  glyphs.losslessCheck,
  "LosslessCheckIcon"
);
export const ProsodyIcon = createIcon(glyphs.prosody, "ProsodyIcon");
export const StemsIcon = createIcon(glyphs.stems, "StemsIcon");
export const ToneIcon = createIcon(glyphs.tone, "ToneIcon");
export const SamplerIcon = createIcon(glyphs.sampler, "SamplerIcon");
export const DrumMachineIcon = createIcon(
  glyphs.drumMachine,
  "DrumMachineIcon"
);
export const MonoSynthIcon = createIcon(glyphs.monoSynth, "MonoSynthIcon");
export const ElectricPianoIcon = createIcon(
  glyphs.electricPiano,
  "ElectricPianoIcon"
);
export const OrganIcon = createIcon(glyphs.organ, "OrganIcon");
export const StringMachineIcon = createIcon(
  glyphs.stringMachine,
  "StringMachineIcon"
);
export const GuitarIcon = createIcon(glyphs.guitar, "GuitarIcon");
export const FmSynthIcon = createIcon(glyphs.fmSynth, "FmSynthIcon");
export const WaveShaperIcon = createIcon(glyphs.waveShaper, "WaveShaperIcon");
export const TranscribeIcon = createIcon(glyphs.transcribe, "TranscribeIcon");
export const TuningForkIcon = createIcon(glyphs.tuningFork, "TuningForkIcon");
export const AssertIcon = createIcon(glyphs.assert, "AssertIcon");
export const TestIcon = createIcon(glyphs.test, "TestIcon");
export const SoloIcon = createIcon(glyphs.solo, "SoloIcon");
export const ArmIcon = createIcon(glyphs.arm, "ArmIcon");
export const MonitorIcon = createIcon(glyphs.monitor, "MonitorIcon");
export const PanIcon = createIcon(glyphs.pan, "PanIcon");
export const SendIcon = createIcon(glyphs.send, "SendIcon");
export const BusIcon = createIcon(glyphs.bus, "BusIcon");
export const GroupIcon = createIcon(glyphs.group, "GroupIcon");
export const MasterIcon = createIcon(glyphs.master, "MasterIcon");
export const PhaseIcon = createIcon(glyphs.phase, "PhaseIcon");
export const WidthIcon = createIcon(glyphs.width, "WidthIcon");
export const UtilityIcon = createIcon(glyphs.utility, "UtilityIcon");
export const MidSideIcon = createIcon(glyphs.midSide, "MidSideIcon");
export const FreezeIcon = createIcon(glyphs.freeze, "FreezeIcon");
export const BounceIcon = createIcon(glyphs.bounce, "BounceIcon");
export const MuteIcon = createIcon(glyphs.mute, "MuteIcon");
export const VolumeIcon = createIcon(glyphs.volume, "VolumeIcon");
export const MidiIcon = createIcon(glyphs.midi, "MidiIcon");
export const VelocityIcon = createIcon(glyphs.velocity, "VelocityIcon");
export const QuantizeIcon = createIcon(glyphs.quantize, "QuantizeIcon");
export const LegatoIcon = createIcon(glyphs.legato, "LegatoIcon");
export const InvertIcon = createIcon(glyphs.invert, "InvertIcon");
export const ChanceIcon = createIcon(glyphs.chance, "ChanceIcon");
export const ChordIcon = createIcon(glyphs.chord, "ChordIcon");
export const ScaleIcon = createIcon(glyphs.scale, "ScaleIcon");
export const ArpeggiatorIcon = createIcon(
  glyphs.arpeggiator,
  "ArpeggiatorIcon"
);
export const PitchBendIcon = createIcon(glyphs.pitchBend, "PitchBendIcon");
export const ModWheelIcon = createIcon(glyphs.modWheel, "ModWheelIcon");
export const SustainIcon = createIcon(glyphs.sustain, "SustainIcon");
export const NoteIcon = createIcon(glyphs.note, "NoteIcon");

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
