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

export const BotIcon = createIcon(glyphs.bot, "BotIcon");
export const RackIcon = createIcon(glyphs.rack, "RackIcon");
export const KnobIcon = createIcon(glyphs.knob, "KnobIcon");
export const WaveformIcon = createIcon(glyphs.waveform, "WaveformIcon");
export const BracesIcon = createIcon(glyphs.braces, "BracesIcon");
export const JackIcon = createIcon(glyphs.jack, "JackIcon");
export const TuningForkIcon = createIcon(glyphs.tuningfork, "TuningForkIcon");
export const ShapesIcon = createIcon(glyphs.shapes, "ShapesIcon");
export const PatchbayIcon = createIcon(glyphs.patchbay, "PatchbayIcon");
export const PlayheadIcon = createIcon(glyphs.playhead, "PlayheadIcon");
export const SparkleIcon = createIcon(glyphs.sparkle, "SparkleIcon");
export const MetronomeIcon = createIcon(glyphs.metronome, "MetronomeIcon");
export const FaderIcon = createIcon(glyphs.fader, "FaderIcon");
export const TracksIcon = createIcon(glyphs.tracks, "TracksIcon");
export const SineIcon = createIcon(glyphs.sine, "SineIcon");
export const SquareIcon = createIcon(glyphs.square, "SquareIcon");
export const SawtoothIcon = createIcon(glyphs.sawtooth, "SawtoothIcon");
export const TriangleIcon = createIcon(glyphs.triangle, "TriangleIcon");
export const LowpassIcon = createIcon(glyphs.lowpass, "LowpassIcon");
export const HighpassIcon = createIcon(glyphs.highpass, "HighpassIcon");
export const BandpassIcon = createIcon(glyphs.bandpass, "BandpassIcon");
export const NotchIcon = createIcon(glyphs.notch, "NotchIcon");
export const LowshelfIcon = createIcon(glyphs.lowshelf, "LowshelfIcon");
export const HighshelfIcon = createIcon(glyphs.highshelf, "HighshelfIcon");
export const PeakIcon = createIcon(glyphs.peak, "PeakIcon");
export const EnvelopeIcon = createIcon(glyphs.envelope, "EnvelopeIcon");
export const GridIcon = createIcon(glyphs.grid, "GridIcon");
export const FadersIcon = createIcon(glyphs.faders, "FadersIcon");
export const XYPadIcon = createIcon(glyphs.xypad, "XYPadIcon");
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
export const MidiIcon = createIcon(glyphs.midi, "MidiIcon");
export const SequencerIcon = createIcon(glyphs.sequencer, "SequencerIcon");
export const PianoRollIcon = createIcon(glyphs.pianoroll, "PianoRollIcon");
export const CompressorIcon = createIcon(glyphs.compressor, "CompressorIcon");
export const DelayIcon = createIcon(glyphs.delay, "DelayIcon");
export const ReverbIcon = createIcon(glyphs.reverb, "ReverbIcon");
export const DistortionIcon = createIcon(glyphs.distortion, "DistortionIcon");
export const StereoIcon = createIcon(glyphs.stereo, "StereoIcon");
export const TapeIcon = createIcon(glyphs.tape, "TapeIcon");
export const VinylIcon = createIcon(glyphs.vinyl, "VinylIcon");
export const ClipIcon = createIcon(glyphs.clip, "ClipIcon");
export const AutomationIcon = createIcon(glyphs.automation, "AutomationIcon");
export const MagnetIcon = createIcon(glyphs.magnet, "MagnetIcon");
export const MonoIcon = createIcon(glyphs.mono, "MonoIcon");
export const NoteIcon = createIcon(glyphs.note, "NoteIcon");
export const InsertIcon = createIcon(glyphs.insert, "InsertIcon");
export const CrateIcon = createIcon(glyphs.crate, "CrateIcon");
export const DialIcon = createIcon(glyphs.dial, "DialIcon");
export const ContrastIcon = createIcon(glyphs.contrast, "ContrastIcon");
export const RewindIcon = createIcon(glyphs.rewind, "RewindIcon");
export const PunchInIcon = createIcon(glyphs.punchin, "PunchInIcon");
export const PunchOutIcon = createIcon(glyphs.punchout, "PunchOutIcon");
export const CountInIcon = createIcon(glyphs.countin, "CountInIcon");
export const AutomationArmIcon = createIcon(
  glyphs.automationarm,
  "AutomationArmIcon"
);
export const MuteIcon = createIcon(glyphs.mute, "MuteIcon");
export const SplitIcon = createIcon(glyphs.split, "SplitIcon");
export const JoinIcon = createIcon(glyphs.join, "JoinIcon");
export const FadeIcon = createIcon(glyphs.fade, "FadeIcon");
export const NoFadesIcon = createIcon(glyphs.nofades, "NoFadesIcon");
export const InsertTimeIcon = createIcon(glyphs.inserttime, "InsertTimeIcon");
export const TakesIcon = createIcon(glyphs.takes, "TakesIcon");
export const AddLaneIcon = createIcon(glyphs.addlane, "AddLaneIcon");
export const AddAutomationIcon = createIcon(
  glyphs.addautomation,
  "AddAutomationIcon"
);
export const AddAudioTrackIcon = createIcon(
  glyphs.addaudiotrack,
  "AddAudioTrackIcon"
);
export const AddMidiTrackIcon = createIcon(
  glyphs.addmiditrack,
  "AddMidiTrackIcon"
);
export const CopyToTrackIcon = createIcon(
  glyphs.copytotrack,
  "CopyToTrackIcon"
);
export const TripletsIcon = createIcon(glyphs.triplets, "TripletsIcon");
export const FinerGridIcon = createIcon(glyphs.finergrid, "FinerGridIcon");
export const WiderGridIcon = createIcon(glyphs.widergrid, "WiderGridIcon");
export const FitIcon = createIcon(glyphs.fit, "FitIcon");
export const CheckIcon = createIcon(glyphs.check, "CheckIcon");
export const CutIcon = createIcon(glyphs.cut, "CutIcon");
export const CopyIcon = createIcon(glyphs.copy, "CopyIcon");
export const NewFileIcon = createIcon(glyphs.newfile, "NewFileIcon");
export const FolderIcon = createIcon(glyphs.folder, "FolderIcon");
export const SaveIcon = createIcon(glyphs.save, "SaveIcon");
export const SaveAsIcon = createIcon(glyphs.saveas, "SaveAsIcon");
export const DownloadIcon = createIcon(glyphs.download, "DownloadIcon");
export const UploadIcon = createIcon(glyphs.upload, "UploadIcon");
export const SettingsIcon = createIcon(glyphs.settings, "SettingsIcon");
export const UndoIcon = createIcon(glyphs.undo, "UndoIcon");
export const RedoIcon = createIcon(glyphs.redo, "RedoIcon");
export const KeyboardIcon = createIcon(glyphs.keyboard, "KeyboardIcon");
export const SidebarIcon = createIcon(glyphs.sidebar, "SidebarIcon");
export const CloseIcon = createIcon(glyphs.close, "CloseIcon");
export const SearchIcon = createIcon(glyphs.search, "SearchIcon");
export const CropIcon = createIcon(glyphs.crop, "CropIcon");
export const CodeIcon = createIcon(glyphs.code, "CodeIcon");
export const PasteIcon = createIcon(glyphs.paste, "PasteIcon");
export const DuplicateIcon = createIcon(glyphs.duplicate, "DuplicateIcon");
export const TrashIcon = createIcon(glyphs.trash, "TrashIcon");
export const DropIcon = createIcon(glyphs.drop, "DropIcon");
export const PencilIcon = createIcon(glyphs.pencil, "PencilIcon");
export const LockIcon = createIcon(glyphs.lock, "LockIcon");
export const UnlockIcon = createIcon(glyphs.unlock, "UnlockIcon");
export const PowerIcon = createIcon(glyphs.power, "PowerIcon");
export const ClockIcon = createIcon(glyphs.clock, "ClockIcon");
export const PlusIcon = createIcon(glyphs.plus, "PlusIcon");
export const MinusIcon = createIcon(glyphs.minus, "MinusIcon");
export const MoreIcon = createIcon(glyphs.more, "MoreIcon");
export const ArrowUpIcon = createIcon(glyphs.arrowup, "ArrowUpIcon");
export const ArrowDownIcon = createIcon(glyphs.arrowdown, "ArrowDownIcon");
export const ReverseIcon = createIcon(glyphs.reverse, "ReverseIcon");
export const ChevronIcon = createIcon(glyphs.chevron, "ChevronIcon");
export const RestoreIcon = createIcon(glyphs.restore, "RestoreIcon");
export const DecodeIcon = createIcon(glyphs.decode, "DecodeIcon");
export const EncodeIcon = createIcon(glyphs.encode, "EncodeIcon");
export const MidiNotesIcon = createIcon(glyphs.midinotes, "MidiNotesIcon");
export const AudioTypeIcon = createIcon(glyphs.audiotype, "AudioTypeIcon");
export const PcmConvertIcon = createIcon(glyphs.pcmconvert, "PcmConvertIcon");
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
export const WaveAreaIcon = createIcon(glyphs.wavearea, "WaveAreaIcon");
export const WaterfallIcon = createIcon(glyphs.waterfall, "WaterfallIcon");
export const WavefontIcon = createIcon(glyphs.wavefont, "WavefontIcon");
export const LinefontIcon = createIcon(glyphs.linefont, "LinefontIcon");
export const AudioGraphIcon = createIcon(glyphs.audiograph, "AudioGraphIcon");
export const AudioBufferIcon = createIcon(
  glyphs.audiobuffer,
  "AudioBufferIcon"
);
export const MicOnIcon = createIcon(glyphs.micon, "MicOnIcon");
export const MicSlashIcon = createIcon(glyphs.micslash, "MicSlashIcon");
export const VolumeIcon = createIcon(glyphs.volume, "VolumeIcon");
export const PluginIcon = createIcon(glyphs.plugin, "PluginIcon");
export const AssertIcon = createIcon(glyphs.assert, "AssertIcon");
export const TestIcon = createIcon(glyphs.test, "TestIcon");
export const DigitalFilterIcon = createIcon(
  glyphs.digitalfilter,
  "DigitalFilterIcon"
);
export const FourierIcon = createIcon(glyphs.fourier, "FourierIcon");
export const WindowFunctionIcon = createIcon(
  glyphs.windowfunction,
  "WindowFunctionIcon"
);
export const PeriodicIcon = createIcon(glyphs.periodic, "PeriodicIcon");
export const AWeightingIcon = createIcon(glyphs.aweighting, "AWeightingIcon");
export const StftIcon = createIcon(glyphs.stft, "StftIcon");
export const OverlapIcon = createIcon(glyphs.overlap, "OverlapIcon");
export const ResampleIcon = createIcon(glyphs.resample, "ResampleIcon");
export const NoteKeysIcon = createIcon(glyphs.notekeys, "NoteKeysIcon");
export const ExtractAudioIcon = createIcon(
  glyphs.extractaudio,
  "ExtractAudioIcon"
);
export const VideoAudioIcon = createIcon(glyphs.videoaudio, "VideoAudioIcon");
export const ConvertIcon = createIcon(glyphs.convert, "ConvertIcon");
export const NormalizeIcon = createIcon(glyphs.normalize, "NormalizeIcon");
export const MusicalKeyIcon = createIcon(glyphs.musicalkey, "MusicalKeyIcon");
export const BpmIcon = createIcon(glyphs.bpm, "BpmIcon");
export const VocalRemoverIcon = createIcon(
  glyphs.vocalremover,
  "VocalRemoverIcon"
);
export const PitchTempoIcon = createIcon(glyphs.pitchtempo, "PitchTempoIcon");
export const TunerIcon = createIcon(glyphs.tuner, "TunerIcon");
export const SpectrogramIcon = createIcon(
  glyphs.spectrogram,
  "SpectrogramIcon"
);
export const RoomMeasureIcon = createIcon(
  glyphs.roommeasure,
  "RoomMeasureIcon"
);
export const AudioToMidiIcon = createIcon(
  glyphs.audiotomidi,
  "AudioToMidiIcon"
);
export const DesilenceIcon = createIcon(glyphs.desilence, "DesilenceIcon");
export const DewowIcon = createIcon(glyphs.dewow, "DewowIcon");
export const LatencyIcon = createIcon(glyphs.latency, "LatencyIcon");
export const LosslessCheckIcon = createIcon(
  glyphs.losslesscheck,
  "LosslessCheckIcon"
);
export const ProsodyIcon = createIcon(glyphs.prosody, "ProsodyIcon");
export const StemsIcon = createIcon(glyphs.stems, "StemsIcon");
export const ToneIcon = createIcon(glyphs.tone, "ToneIcon");
export const TranscribeIcon = createIcon(glyphs.transcribe, "TranscribeIcon");
export const LocatorIcon = createIcon(glyphs.locator, "LocatorIcon");
export const SignatureIcon = createIcon(glyphs.signature, "SignatureIcon");
export const CompareIcon = createIcon(glyphs.compare, "CompareIcon");
export const AddRackIcon = createIcon(glyphs.addrack, "AddRackIcon");
export const ProcessIcon = createIcon(glyphs.process, "ProcessIcon");
export const ZoomInIcon = createIcon(glyphs.zoomin, "ZoomInIcon");
export const ZoomOutIcon = createIcon(glyphs.zoomout, "ZoomOutIcon");
export const ImportAudioIcon = createIcon(
  glyphs.importaudio,
  "ImportAudioIcon"
);
export const ExportAudioIcon = createIcon(
  glyphs.exportaudio,
  "ExportAudioIcon"
);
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
export const FreezeIcon = createIcon(glyphs.freeze, "FreezeIcon");
export const BounceIcon = createIcon(glyphs.bounce, "BounceIcon");
export const FastForwardIcon = createIcon(
  glyphs.fastforward,
  "FastForwardIcon"
);
export const EndIcon = createIcon(glyphs.end, "EndIcon");
export const PreviousMarkerIcon = createIcon(
  glyphs.previousmarker,
  "PreviousMarkerIcon"
);
export const NextMarkerIcon = createIcon(glyphs.nextmarker, "NextMarkerIcon");
export const VelocityIcon = createIcon(glyphs.velocity, "VelocityIcon");
export const QuantizeIcon = createIcon(glyphs.quantize, "QuantizeIcon");
export const ChordIcon = createIcon(glyphs.chord, "ChordIcon");
export const ScaleIcon = createIcon(glyphs.scale, "ScaleIcon");
export const ArpeggiatorIcon = createIcon(
  glyphs.arpeggiator,
  "ArpeggiatorIcon"
);
export const PitchBendIcon = createIcon(glyphs.pitchbend, "PitchBendIcon");
export const ModWheelIcon = createIcon(glyphs.modwheel, "ModWheelIcon");
export const SustainIcon = createIcon(glyphs.sustain, "SustainIcon");
export const SamplerIcon = createIcon(glyphs.sampler, "SamplerIcon");
export const DrumMachineIcon = createIcon(
  glyphs.drummachine,
  "DrumMachineIcon"
);
export const LimiterIcon = createIcon(glyphs.limiter, "LimiterIcon");
export const GateIcon = createIcon(glyphs.gate, "GateIcon");
export const DeEsserIcon = createIcon(glyphs.deesser, "DeEsserIcon");
export const ChorusIcon = createIcon(glyphs.chorus, "ChorusIcon");
export const FlangerIcon = createIcon(glyphs.flanger, "FlangerIcon");
export const PhaserIcon = createIcon(glyphs.phaser, "PhaserIcon");
export const TremoloIcon = createIcon(glyphs.tremolo, "TremoloIcon");
export const BitcrusherIcon = createIcon(glyphs.bitcrusher, "BitcrusherIcon");
export const VocoderIcon = createIcon(glyphs.vocoder, "VocoderIcon");
export const LfoIcon = createIcon(glyphs.lfo, "LfoIcon");
export const SidechainIcon = createIcon(glyphs.sidechain, "SidechainIcon");
export const MidiToAudioIcon = createIcon(
  glyphs.miditoaudio,
  "MidiToAudioIcon"
);

/** Every icon, by the name its catalog entry carries. */
export const icons = {
  AddAudioTrack: AddAudioTrackIcon,
  AddAutomation: AddAutomationIcon,
  AddLane: AddLaneIcon,
  AddMidiTrack: AddMidiTrackIcon,
  AddRack: AddRackIcon,
  Amp: AmpIcon,
  Arm: ArmIcon,
  Arpeggiator: ArpeggiatorIcon,
  ArrowDown: ArrowDownIcon,
  ArrowUp: ArrowUpIcon,
  Assert: AssertIcon,
  AudioBuffer: AudioBufferIcon,
  AudioGraph: AudioGraphIcon,
  AudioToMidi: AudioToMidiIcon,
  AudioType: AudioTypeIcon,
  Auditory: AuditoryIcon,
  Automation: AutomationIcon,
  AutomationArm: AutomationArmIcon,
  AWeighting: AWeightingIcon,
  Bandpass: BandpassIcon,
  Beat: BeatIcon,
  Bitcrusher: BitcrusherIcon,
  Bot: BotIcon,
  Bounce: BounceIcon,
  Bpm: BpmIcon,
  Braces: BracesIcon,
  Bus: BusIcon,
  Chain: ChainIcon,
  Check: CheckIcon,
  Chevron: ChevronIcon,
  Chord: ChordIcon,
  Chorus: ChorusIcon,
  Clip: ClipIcon,
  Clock: ClockIcon,
  Compare: CompareIcon,
  Compressor: CompressorIcon,
  Contrast: ContrastIcon,
  Convert: ConvertIcon,
  Copy: CopyIcon,
  NewFile: NewFileIcon,
  Folder: FolderIcon,
  Save: SaveIcon,
  SaveAs: SaveAsIcon,
  Download: DownloadIcon,
  Upload: UploadIcon,
  Settings: SettingsIcon,
  Undo: UndoIcon,
  Redo: RedoIcon,
  Keyboard: KeyboardIcon,
  Sidebar: SidebarIcon,
  Close: CloseIcon,
  Search: SearchIcon,
  Crop: CropIcon,
  Code: CodeIcon,
  CopyToTrack: CopyToTrackIcon,
  CountIn: CountInIcon,
  Crate: CrateIcon,
  Cut: CutIcon,
  Decode: DecodeIcon,
  DeEsser: DeEsserIcon,
  Defeedback: DefeedbackIcon,
  Delay: DelayIcon,
  Denoise: DenoiseIcon,
  Desilence: DesilenceIcon,
  Dewow: DewowIcon,
  Dial: DialIcon,
  DigitalFilter: DigitalFilterIcon,
  Distortion: DistortionIcon,
  Drop: DropIcon,
  DrumMachine: DrumMachineIcon,
  Duplicate: DuplicateIcon,
  Effect: EffectIcon,
  Encode: EncodeIcon,
  End: EndIcon,
  Envelope: EnvelopeIcon,
  Eq: EqIcon,
  ExportAudio: ExportAudioIcon,
  ExtractAudio: ExtractAudioIcon,
  Fade: FadeIcon,
  Fader: FaderIcon,
  Faders: FadersIcon,
  FastForward: FastForwardIcon,
  Filter: FilterIcon,
  FinerGrid: FinerGridIcon,
  Fit: FitIcon,
  Flanger: FlangerIcon,
  Fourier: FourierIcon,
  Freeze: FreezeIcon,
  Gate: GateIcon,
  Gauge: GaugeIcon,
  Grid: GridIcon,
  Group: GroupIcon,
  Headphones: HeadphonesIcon,
  Highpass: HighpassIcon,
  Highshelf: HighshelfIcon,
  ImportAudio: ImportAudioIcon,
  Insert: InsertIcon,
  InsertTime: InsertTimeIcon,
  Jack: JackIcon,
  Join: JoinIcon,
  Knob: KnobIcon,
  Latency: LatencyIcon,
  Lfo: LfoIcon,
  Limiter: LimiterIcon,
  Linefont: LinefontIcon,
  Locator: LocatorIcon,
  Lock: LockIcon,
  Loop: LoopIcon,
  LosslessCheck: LosslessCheckIcon,
  Loudness: LoudnessIcon,
  Lowpass: LowpassIcon,
  Lowshelf: LowshelfIcon,
  Magnet: MagnetIcon,
  Master: MasterIcon,
  Measure: MeasureIcon,
  Meter: MeterIcon,
  Metronome: MetronomeIcon,
  Mic: MicIcon,
  MicOn: MicOnIcon,
  MicSlash: MicSlashIcon,
  Midi: MidiIcon,
  MidiNotes: MidiNotesIcon,
  MidiToAudio: MidiToAudioIcon,
  Minus: MinusIcon,
  Mir: MirIcon,
  ModWheel: ModWheelIcon,
  Monitor: MonitorIcon,
  Mono: MonoIcon,
  More: MoreIcon,
  MusicalKey: MusicalKeyIcon,
  Mute: MuteIcon,
  Neural: NeuralIcon,
  NextMarker: NextMarkerIcon,
  NoFades: NoFadesIcon,
  Normalize: NormalizeIcon,
  Notch: NotchIcon,
  Note: NoteIcon,
  NoteKeys: NoteKeysIcon,
  Overlap: OverlapIcon,
  Pad: PadIcon,
  Pan: PanIcon,
  Paste: PasteIcon,
  Patchbay: PatchbayIcon,
  Pause: PauseIcon,
  PcmConvert: PcmConvertIcon,
  Peak: PeakIcon,
  Pencil: PencilIcon,
  Periodic: PeriodicIcon,
  Phase: PhaseIcon,
  Phaser: PhaserIcon,
  Piano: PianoIcon,
  PianoRoll: PianoRollIcon,
  Pitch: PitchIcon,
  PitchBend: PitchBendIcon,
  PitchTempo: PitchTempoIcon,
  Play: PlayIcon,
  Playhead: PlayheadIcon,
  Plot: PlotIcon,
  Plugin: PluginIcon,
  Plus: PlusIcon,
  Power: PowerIcon,
  PreviousMarker: PreviousMarkerIcon,
  Process: ProcessIcon,
  Prosody: ProsodyIcon,
  PunchIn: PunchInIcon,
  PunchOut: PunchOutIcon,
  Quantize: QuantizeIcon,
  Rack: RackIcon,
  Record: RecordIcon,
  Resample: ResampleIcon,
  Restore: RestoreIcon,
  Reverb: ReverbIcon,
  Reverse: ReverseIcon,
  Rewind: RewindIcon,
  RoomMeasure: RoomMeasureIcon,
  Sampler: SamplerIcon,
  Saturate: SaturateIcon,
  Sawtooth: SawtoothIcon,
  Scale: ScaleIcon,
  Scope: ScopeIcon,
  Scrub: ScrubIcon,
  Send: SendIcon,
  Sequencer: SequencerIcon,
  Shapes: ShapesIcon,
  Shift: ShiftIcon,
  Sidechain: SidechainIcon,
  Signature: SignatureIcon,
  Sine: SineIcon,
  Sinusoidal: SinusoidalIcon,
  Solo: SoloIcon,
  Sparkle: SparkleIcon,
  Spatial: SpatialIcon,
  Speaker: SpeakerIcon,
  Spectral: SpectralIcon,
  Spectrogram: SpectrogramIcon,
  Spectrum: SpectrumIcon,
  Split: SplitIcon,
  Square: SquareIcon,
  Stems: StemsIcon,
  Stereo: StereoIcon,
  Stft: StftIcon,
  Stop: StopIcon,
  Stretch: StretchIcon,
  Sustain: SustainIcon,
  Synth: SynthIcon,
  Takes: TakesIcon,
  Tape: TapeIcon,
  Test: TestIcon,
  Tone: ToneIcon,
  Tracks: TracksIcon,
  Transcribe: TranscribeIcon,
  Trash: TrashIcon,
  Tremolo: TremoloIcon,
  Triangle: TriangleIcon,
  Triplets: TripletsIcon,
  Tune: TuneIcon,
  Tuner: TunerIcon,
  TuningFork: TuningForkIcon,
  Unlock: UnlockIcon,
  Velocity: VelocityIcon,
  VideoAudio: VideoAudioIcon,
  Vinyl: VinylIcon,
  VocalRemover: VocalRemoverIcon,
  Vocals: VocalsIcon,
  Vocoder: VocoderIcon,
  Voice: VoiceIcon,
  Volume: VolumeIcon,
  Waterfall: WaterfallIcon,
  WaveArea: WaveAreaIcon,
  Wavefont: WavefontIcon,
  Waveform: WaveformIcon,
  Weighting: WeightingIcon,
  WiderGrid: WiderGridIcon,
  Width: WidthIcon,
  WindowFunction: WindowFunctionIcon,
  XYPad: XYPadIcon,
  ZoomIn: ZoomInIcon,
  ZoomOut: ZoomOutIcon,
};
