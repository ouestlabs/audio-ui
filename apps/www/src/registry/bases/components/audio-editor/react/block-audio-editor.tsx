import {
  chevronLeft,
  chevronRight,
  x as closeGlyph,
  code as codeGlyph,
  crop,
  rotateCcw,
  save as saveGlyph,
  upload as shareGlyph,
} from "@audio-ui/icons/glyphs";
import {
  AmpIcon,
  AutomationIcon,
  BandpassIcon,
  BeatIcon,
  BitcrusherIcon,
  BotIcon,
  BusIcon,
  CassetteTapeIcon,
  ChainIcon,
  ChorusIcon,
  ClipboardIcon,
  ClipIcon,
  CompareIcon,
  CompressorIcon,
  CopyIcon,
  DeEsserIcon,
  DefeedbackIcon,
  DelayIcon,
  DenoiseIcon,
  DesilenceIcon,
  DewowIcon,
  DistortionIcon,
  EffectIcon,
  EncodeIcon,
  EqIcon,
  FadeIcon,
  FilterIcon,
  FlangerIcon,
  GateIcon,
  GlyphIcon,
  HeadphonesIcon,
  HighpassIcon,
  HighshelfIcon,
  type IconProps,
  ImportAudioIcon,
  InsertTimeIcon,
  LfoIcon,
  LimiterIcon,
  LocatorIcon,
  LoopIcon,
  LoudnessIcon,
  LowpassIcon,
  LowshelfIcon,
  MasterIcon,
  MetronomeIcon,
  MicIcon,
  MonoIcon,
  MuteIcon,
  NormalizeIcon,
  NotchIcon,
  NoteIcon,
  PadIcon,
  PanIcon,
  PcmConvertIcon,
  PeakingIcon,
  PhaseIcon,
  PhaserIcon,
  PianoRollIcon,
  PitchIcon,
  PitchTempoIcon,
  PlusIcon,
  ProcessIcon,
  ResampleIcon,
  ReverbIcon,
  ReverseIcon,
  RotateCcwIcon,
  SaturateIcon,
  ScissorsIcon,
  SparklesIcon,
  SpatialIcon,
  SpeakerIcon,
  SpectrogramIcon,
  StemsIcon,
  StereoIcon,
  StretchIcon,
  SynthIcon,
  ToneIcon,
  TrashIcon,
  TremoloIcon,
  TuneIcon,
  TunerIcon,
  TuningForkIcon,
  VinylRecordIcon,
  VocalRemoverIcon,
  VocalsIcon,
  VoiceIcon,
  VolumeIcon,
  WaveareaIcon,
  WaveSineIcon,
  WidthIcon,
} from "@audio-ui/icons/react";
import { createController, formatShortcut } from "@ui-sdk/core";
import type { SliderValueChangeDetails } from "@ui-sdk/core/slider";
import {
  createTooltipController,
  type TooltipContentState,
  type TooltipController,
} from "@ui-sdk/core/tooltip";
import {
  type ChangeEvent,
  type ComponentProps,
  type ComponentType,
  type DragEvent,
  type FocusEvent,
  type FormEvent,
  Fragment,
  type KeyboardEvent as KeyEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { Button, buttonVariants } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@/components/ui/code-block";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { measureTruePeak } from "@/engine/analysis/loudness";
import {
  type AudioFileFormat,
  decodeAudioChannels,
  downloadFile,
} from "@/engine/files";
import { soundCalls } from "@/engine/sound";
import { pageAgent } from "@/models/agent";
import type { Parameter } from "@/models/parameter";
import { positionOf } from "@/models/player";
import { useChoice, useHold } from "@/models/react";
import { bindPageKeys, transportShortcuts } from "@/models/transport/keys";
import { ChoiceField } from "@/registry/bases/audio-ui/elements/choice-field";
import { SelectField } from "@/registry/bases/audio-ui/elements/select-field";
import { SliderField } from "@/registry/bases/audio-ui/elements/slider-field";
import { SwitchField } from "@/registry/bases/audio-ui/elements/switch-field";
import {
  Transport,
  useFolded,
} from "@/registry/bases/audio-ui/elements/transport";
import {
  Waveform,
  WaveformRegion,
  WaveformRegionHandle,
} from "@/registry/bases/audio-ui/elements/waveform";
import { MenuCaret } from "@/registry/bases/audio-ui/panels/choice-menu";
import {
  HistoryButtons,
  HistoryMenuItems,
} from "@/registry/bases/audio-ui/panels/history-buttons";
import { useTanStackHighlightedCode } from "@/registry/bases/hooks/use-tanstack-highlighted-code";
import {
  DEMO_SAMPLE_FILES,
  demoSample,
} from "@/registry/lib/demo/demo-samples";
import {
  type AskedEdit,
  AUTO_EDIT,
  type Audio,
  autoEditOf,
  beatsOf,
  createAudioEditorSettings,
  createEditListModel,
  createLoopStore,
  dragsValue,
  dropOf,
  EDIT_KINDS,
  EDIT_RECIPES,
  type EditedSound,
  type EditKind,
  type EditSetting,
  flippedIn,
  formatValue,
  type Guided,
  LISTED_EDITS,
  type ListedEdit,
  type LoopStore,
  listedEdit,
  listedEditOf,
  parseValue,
  pillsOf,
  placeOf,
  pressedValues,
  readListedCall,
  recipeCalls,
  recipeEditOf,
  recipeFits,
  type SoundChange,
  type SoundProcess,
  type StepFace,
  scriptCalls,
  scrubMethodOf,
  secondsOf,
  settingsChange,
  silenceAt,
  TEMPO,
  type TransportLoop,
  takeAt,
  valueAt,
  valueBeside,
  valuesText,
  withCues,
  withoutLine,
} from "@/registry/lib/editing/audio-editor";
import {
  createSound,
  createSoundClipboard,
  type Hearing,
  type HearingAsked,
  notesIn,
  type OpenedSound,
  readingsFromLevels,
  readingsOf,
  type Sound,
  type SoundReadings,
} from "@/registry/lib/editing/audio-editor-sound";
import {
  createSoundTabs,
  type SoundTab,
  type SoundTabs,
  type TabOpening,
  type TabSounding,
} from "@/registry/lib/editing/audio-editor-tabs";
import {
  DEFAULT_EXPORT_SETTINGS,
  exportSound,
} from "@/registry/lib/editing/audio-export";
import {
  problemsOf,
  type ScriptStep,
} from "@/registry/lib/editing/script-document";
import type { ScriptEditor } from "@/registry/lib/editing/script-editor";
import { startSortableDrag } from "@/registry/lib/sortable-drag";
import { cn } from "@/registry/lib/utils";
import { webAudio } from "@/registry/lib/web-audio";
import {
  formatTime,
  type WaveformApi,
  type WaveformClip,
  type WaveformViewKind,
  type WaveformWaveLook,
  type WaveformWindow,
  waveformShortcuts,
} from "@/registry/primitives/waveform/core";

/** The sound there is before one of the person's own is opened: audio.js's chime. */
const DEMO = `audio('${DEMO_SAMPLE_FILES.chime}')`;

/** The files the scripts open, by name: audio.js's chime. */
const sourcesOf = () => ({ [DEMO_SAMPLE_FILES.chime]: demoSample("chime") });

const EXTENSION = /\.[^.]*$/;

/** The sound the editor opens first: audio.js's chime. */
const DEMO_OPENED: OpenedSound = {
  name: DEMO_SAMPLE_FILES.chime,
  script: DEMO,
};

/** Nothing to listen to, for a sound not made yet. */
const NO_CHANGE = () => () => undefined;

/** The sound opened: its name and the script it was opened from, the demo's till the sound is made. */
function useOpened(sound: Sound | null) {
  return useSyncExternalStore(
    sound?.opened.subscribe ?? NO_CHANGE,
    () => sound?.opened.get() ?? DEMO_OPENED,
    () => DEMO_OPENED
  );
}

/** An empty sound, for New. */
const EMPTY = "audio(0)";

/** audio.js's generators as Generate offers them, each a script on seconds of silence, with its glyph. */
const GENERATORS: readonly {
  Icon: ComponentType<IconProps>;
  hint: string;
  label: string;
  script: string;
}[] = [
  {
    Icon: WaveSineIcon,
    hint: "440 Hz",
    label: "Tone",
    script: "audio(2).osc({ freq: 440 })",
  },
  {
    Icon: WaveareaIcon,
    hint: "Pink",
    label: "Noise",
    script: "audio(3).noise({ color: 'pink' })",
  },
  {
    Icon: ToneIcon,
    hint: "20 Hz to 20 kHz",
    label: "Sweep",
    script: "audio(5).chirp()",
  },
  {
    Icon: NoteIcon,
    hint: "A plucked string",
    label: "Pluck",
    script: "audio(2).pluck({ freq: 220 })",
  },
  {
    Icon: TuningForkIcon,
    hint: "A struck bar",
    label: "Bell",
    script: "audio(3).modal({ freq: 440 })",
  },
  {
    Icon: BeatIcon,
    hint: "A kick drum",
    label: "Kick",
    script: "audio(0.6).kick()",
  },
  {
    Icon: PadIcon,
    hint: "A coin",
    label: "Game sound",
    script: "audio(0.6).sfx({ preset: 'coin' })",
  },
  {
    Icon: MetronomeIcon,
    hint: "120 beats a minute",
    label: "Click track",
    script: "audio(4).rhythm({ bpm: 120 })",
  },
  {
    Icon: MuteIcon,
    hint: "Three seconds",
    label: "Silence",
    script: "audio(3)",
  },
];

/** A recording audio.js serves with its samples, fetched from its site when chosen: its name, the file it opens as, who made it and under what licence. */
interface Recording {
  /** Who made it, as the item's hint says it. */
  by: string;
  /** Who made it, where, and its licence, in full. */
  credit: string;
  file: string;
  name: string;
  url: string;
}

/** The recordings the sound's menu offers beside audio.js's chime. */
const RECORDINGS: readonly Recording[] = [
  {
    by: "Kevin MacLeod",
    credit: "Kevin MacLeod (incompetech.com), CC BY 4.0",
    file: "local-forecast.mp3",
    name: "Local Forecast",
    url: "https://audio.js.org/samples/music/modern/local-forecast.mp3",
  },
];

/** What a menu item says at its end, after its name. */
function Hint({ children }: { children: string }) {
  return (
    <span className="ms-auto ps-4 text-muted-foreground text-xs">
      {children}
    </span>
  );
}

/** A generator, as an item of Generate. */
function GeneratorItem({
  generator,
  onOpen,
}: {
  generator: (typeof GENERATORS)[number];
  onOpen: (opened: OpenedSound) => void;
}) {
  const { Icon, hint, label, script } = generator;
  const open = useCallback(
    () => onOpen({ name: label, script }),
    [label, onOpen, script]
  );
  return (
    <DropdownMenuItem onSelect={open}>
      <Icon className="size-4" />
      {label}
      <Hint>{hint}</Hint>
    </DropdownMenuItem>
  );
}

/** A recording, as an item of the sound's menu: its name, who made it and its licence. */
function RecordingItem({
  onFetch,
  recording,
}: {
  onFetch: (recording: Recording) => void;
  recording: Recording;
}) {
  const fetchIt = useCallback(() => onFetch(recording), [onFetch, recording]);
  return (
    <DropdownMenuItem onSelect={fetchIt} title={recording.credit}>
      <NoteIcon className="size-4" />
      {recording.name}
      <Hint>{recording.by}</Hint>
    </DropdownMenuItem>
  );
}

/** A tab: its speaker while it sounds, pressed to mute it or hear it again; its sound's name, pressed to show it; its × to close it, as Delete or Backspace on it does. */
function SoundTabItem({
  sounding,
  tab,
  tabs,
}: {
  /** How it sounds, playing or muted; `undefined` while it is silent. */
  sounding: TabSounding | undefined;
  tab: SoundTab;
  tabs: SoundTabs;
}) {
  const close = useCallback(() => {
    tabs.close(tab.id);
  }, [tab.id, tabs]);
  const mute = useCallback(() => {
    tabs.mute(tab.id, sounding !== "muted");
  }, [sounding, tab.id, tabs]);
  const onKey = useCallback(
    (event: KeyEvent<HTMLButtonElement>) => {
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        tabs.close(tab.id);
      }
    },
    [tab.id, tabs]
  );
  return (
    <div className="flex shrink-0 items-center">
      {sounding ? (
        <Button
          aria-label={`${sounding === "muted" ? "Unmute" : "Mute"} ${tab.name}`}
          aria-pressed={sounding === "muted"}
          onClick={mute}
          size="icon-xs"
          tabIndex={-1}
          variant="ghost"
        >
          {sounding === "muted" ? (
            <MuteIcon aria-hidden="true" className="size-3" />
          ) : (
            <SpeakerIcon aria-hidden="true" className="size-3" />
          )}
        </Button>
      ) : null}
      <TabsTrigger
        className="max-w-48 font-mono text-xs"
        onKeyDown={onKey}
        value={tab.id}
      >
        <span className="truncate">{tab.name}</span>
      </TabsTrigger>
      <Button
        aria-label={`Close ${tab.name}`}
        onClick={close}
        size="icon-xs"
        tabIndex={-1}
        variant="ghost"
      >
        <GlyphIcon aria-hidden="true" className="size-3" glyph={closeGlyph} />
      </Button>
    </div>
  );
}

/**
 * The sounds open in the editor, a tab each, as a code editor holds files:
 * pressed, a tab's sound is shown, its script, history and files its own;
 * its ×, or Delete on it, closes it, and Reopen brings back the last closed
 * where it was; + opens an empty sound in a new tab.
 */
function SoundTabsStrip({ tabs }: { tabs: SoundTabs }) {
  const list = useSyncExternalStore(tabs.subscribe, tabs.tabs, tabs.tabs);
  const sounding = useSyncExternalStore(
    tabs.subscribe,
    tabs.sounding,
    tabs.sounding
  );
  const shown = useSyncExternalStore(tabs.subscribe, tabs.shown, tabs.shown);
  const closed = useSyncExternalStore(tabs.subscribe, tabs.closed, tabs.closed);
  const show = useCallback(
    (value: unknown) => {
      tabs.show(String(value));
    },
    [tabs]
  );
  const add = useCallback(() => {
    tabs.open();
  }, [tabs]);
  const reopen = useCallback(() => {
    tabs.reopen();
  }, [tabs]);
  return (
    <div className="flex shrink-0 items-center gap-1 border-b px-1.5">
      <Tabs className="min-w-0 flex-1" onValueChange={show} value={shown}>
        <TabsList
          aria-label="Sounds"
          className="w-full justify-start overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          variant="line"
        >
          {list.map((tab) => (
            <SoundTabItem
              key={tab.id}
              sounding={sounding[tab.id]}
              tab={tab}
              tabs={tabs}
            />
          ))}
        </TabsList>
      </Tabs>
      {closed > 0 ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                aria-label="Reopen the tab closed"
                onClick={reopen}
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <GlyphIcon
              aria-hidden="true"
              className="size-4"
              glyph={rotateCcw}
            />
          </TooltipTrigger>
          <TooltipContent>Reopen the tab closed</TooltipContent>
        </Tooltip>
      ) : null}
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              aria-label="New tab"
              onClick={add}
              size="icon-sm"
              variant="ghost"
            />
          }
        >
          <PlusIcon className="size-4" />
        </TooltipTrigger>
        <TooltipContent>An empty sound in a new tab</TooltipContent>
      </Tooltip>
    </div>
  );
}

/** Where a file dropped on the picture opens: in the tab shown, or in a new one, by the half of the picture it is let go over. */
const DROP_PLACES = [
  { label: "Open here", where: "here" },
  { label: "Open in a new tab", where: "new" },
] as const;

/**
 * Open: what the editor can open in place of the sound shown: a file, an
 * empty sound, audio.js's chime, a recording audio.js serves, or one of
 * audio.js's generators. Its name is its tab's. The transport records.
 */
function SoundMenu({
  onChoose,
  onFetch,
  onOpen,
}: {
  /** File… is pressed: a file is chosen. */
  onChoose: () => void;
  /** A recording is chosen, to fetch and open. */
  onFetch: (recording: Recording) => void;
  onOpen: (opened: OpenedSound) => void;
}) {
  const empty = useCallback(
    () => onOpen({ name: "Untitled", script: EMPTY }),
    [onOpen]
  );
  const demo = useCallback(() => onOpen(DEMO_OPENED), [onOpen]);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Open a sound"
        data-agent-hidden=""
        render={<Button className="shrink-0" size="sm" variant="ghost" />}
      >
        <ImportAudioIcon className="size-4" />
        <span className="@max-2xl/bar:sr-only">Open</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        aria-label="Sound"
        className="w-72"
        data-agent-hidden=""
      >
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={onChoose}>
            <ImportAudioIcon className="size-4" />
            File…
            <Hint>WAV, MP3, FLAC and more</Hint>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={empty}>
            <PlusIcon className="size-4" />
            New
            <Hint>An empty sound</Hint>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={demo}>
            <VinylRecordIcon className="size-4" />
            Chime
            <Hint>audio.js's sample</Hint>
          </DropdownMenuItem>
          {RECORDINGS.map((recording) => (
            <RecordingItem
              key={recording.file}
              onFetch={onFetch}
              recording={recording}
            />
          ))}
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <SynthIcon className="size-4" />
              Generate
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-64">
              {GENERATORS.map((generator) => (
                <GeneratorItem
                  generator={generator}
                  key={generator.label}
                  onOpen={onOpen}
                />
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A setting's value, as a view follows it. */
function useValue(parameter: Parameter) {
  return useSyncExternalStore(
    parameter.subscribe,
    parameter.get,
    parameter.get
  );
}

/** What the transport's hints say beside the record button and the loop: the keys the editor answers. */
const SHORTCUTS = {
  loop: transportShortcuts.loop,
  record: transportShortcuts.record,
};

/** The transport over the sound's player: back, play, record (a take at the playhead, from the microphone), the loop and the position, then the sound's name. */
function Bar({
  children,
  folded,
  loop,
  menu,
  onRecord,
  sound,
}: {
  /** The sound's name, after the position and before the ⋯. */
  children: ReactNode;
  /** Whether the bar has folded what is at its end: the name then gives way too. */
  folded: boolean;
  loop: LoopStore;
  /** What the editor folds into the transport's ⋯ where the bar has no room for it. */
  menu?: ReactNode;
  /** Record is pressed, to start a take or stop it. */
  onRecord: () => void;
  sound: Sound;
}) {
  const held = useSyncExternalStore(loop.subscribe, loop.get, loop.get);
  const change = useCallback(
    (next: TransportLoop | null) => {
      if (next) {
        loop.set(next);
      }
    },
    [loop]
  );
  const { recorder } = sound;
  const phase = useSyncExternalStore(
    recorder.subscribe,
    recorder.phase,
    recorder.phase
  );
  // The transport takes what the bar leaves it, which it folds into its ⋯ when there is too little, never less than folded: back, play, record, the position, the sound's name and the ⋯. Once the bar has folded too, the name gives way, down to a few letters.
  return (
    <div className={cn("flex-1", folded ? "min-w-66" : "min-w-84")}>
      <Transport
        aria-label="Transport"
        loop={held}
        menu={menu}
        onLoopChange={change}
        onRecordingChange={onRecord}
        player={sound.player}
        recordable
        recording={phase !== "idle"}
        recordWaiting={phase === "starting"}
        shortcuts={SHORTCUTS}
        tempo={TEMPO}
      >
        {children}
      </Transport>
    </div>
  );
}

/** Where a step's slider runs along its range: a thousand places, a frequency's by ratio. */
const PLACES = 1000;

/** Whether a key moves a slider by one step: an arrow, without the Shift that takes a large one. */
const isArrow = (event: Event | undefined) =>
  event instanceof KeyboardEvent &&
  event.key.startsWith("Arrow") &&
  !event.shiftKey;

/** A setting of a step: a slider field along its range, or its name and its choices, one pressed. */
function SettingControl({
  index,
  onSet,
  setting,
  value,
}: {
  index: number;
  /** The setting takes a value: each one, as its slider is dragged. */
  onSet: (index: number, value: number | string) => void;
  setting: EditSetting;
  value: number | string;
}) {
  const { choices, max, min, name } = setting;
  // The field writes a choice as the setting reads it, a string the field hands back.
  const options = useMemo(
    () =>
      choices?.map((choice) => ({
        label: formatValue(choice, setting),
        value: String(choice),
      })),
    [choices, setting]
  );
  // A choice reads as the field writes it: the setting takes the value it stands for.
  const choose = useCallback(
    (picked: string) => {
      const choice = choices?.find((each) => String(each) === picked);
      if (choice !== undefined) {
        onSet(index, choice);
      }
    },
    [choices, index, onSet]
  );
  // Where the value stands, not rounded to a place: a setting may have values finer than one.
  const now = typeof value === "number" ? placeOf(setting, value) * PLACES : 0;
  // The value last typed in, exact, where a place may hold only one near it.
  const typed = useRef<number | null>(null);
  const parse = useCallback(
    (text: string) => {
      const read = parseValue(setting, text);
      if (read === undefined || typeof value !== "number") {
        return;
      }
      typed.current = read;
      const place = Math.round(placeOf(setting, read) * PLACES);
      // The slider tells a change of place alone: one typed at the place it stands at goes to the next.
      return place === now ? place + Math.sign(read - value) : place;
    },
    [now, setting, value]
  );
  const slide = useCallback(
    (place: number, { event, reason }: SliderValueChangeDetails) => {
      let next = valueAt(setting, place / PLACES);
      if (reason === "imperative" && typed.current !== null) {
        next = typed.current;
      } else if (
        typeof value === "number" &&
        (reason === "accessibility-adjust"
          ? Math.abs(place - now) <= 1
          : reason === "step-key" && isArrow(event))
      ) {
        // An arrow, or a screen reader's own gesture, goes to the next value: a place may be worth less than one.
        next = valueBeside(setting, value, place > now ? 1 : -1);
      }
      // A drag tells each place it goes over, of the value it is at too.
      if (next !== value) {
        onSet(index, next);
      }
    },
    [index, now, onSet, setting, value]
  );
  // What the field says, as the setting's value reads: its place along it is no value.
  const readout = useCallback(
    (place: number) => formatValue(valueAt(setting, place / PLACES), setting),
    [setting]
  );
  if (
    !choices &&
    typeof value === "number" &&
    min !== undefined &&
    max !== undefined
  ) {
    return (
      <SliderField
        format={readout}
        label={name}
        largeStep={PLACES / 10}
        max={PLACES}
        min={0}
        onValueChange={slide}
        // A range across 0, a gain's or a shift's, fills from 0 either way.
        origin={
          min < 0 && max > 0
            ? Math.round(placeOf(setting, 0) * PLACES)
            : undefined
        }
        parse={parse}
        step={1}
        value={now}
      />
    );
  }
  if (options) {
    // Past four values a field no longer holds them all: a menu does.
    return options.length > 4 ? (
      <SelectField
        label={name}
        onValueChange={choose}
        options={options}
        value={String(value)}
      />
    ) : (
      <ChoiceField
        label={name}
        onValueChange={choose}
        options={options}
        value={String(value)}
      />
    );
  }
  return (
    <div className="flex min-h-8 items-center justify-between gap-2 text-xs">
      <span className="text-muted-foreground">{name}</span>
      <span className="font-mono tabular-nums">
        {formatValue(value, setting)}
      </span>
    </div>
  );
}

/** What a step is set to, its settings each to set, then Bypass and Remove: what its pill opens. */
function StepSettings({
  differenceOn,
  face,
  group,
  heardTo,
  onBypass,
  onDifference,
  onHear,
  onRemove,
  onSet,
  step,
  text,
}: {
  /** Whether what it changes plays alone, in place of the sound. */
  differenceOn: boolean;
  face: StepFace;
  /** The name of the group it is in, said over its own. */
  group: string | null;
  /** Whether the sound is heard up to it, the marker of the steps heard right after it; `null` for the last step, which all of it is heard up to. */
  heardTo: boolean | null;
  onBypass: () => void;
  /** Plays what it changes alone, or the sound again: why it could not, or `""`. */
  onDifference: (on: boolean) => Promise<string>;
  /** Hears the sound up to it, or all of it again where it is. */
  onHear: () => void;
  onRemove: () => void;
  /** Its settings take these values. */
  onSet: (values: readonly (number | string)[]) => void;
  step: ScriptStep;
  /** The script, whose text the step's call is read from. */
  text: string;
}) {
  const { edit, values } = face;
  const settings = edit?.settings;
  const set = useCallback(
    (index: number, value: number | string) =>
      onSet(
        (settings ?? []).map((setting, at) =>
          at === index ? value : (values[at] ?? setting.default)
        )
      ),
    [onSet, settings, values]
  );
  // Why what it changes could not play alone, the last time it was asked while its settings are open.
  const [refused, setRefused] = useState("");
  const difference = useCallback(
    (on: boolean) => {
      onDifference(on)
        .then(setRefused)
        .catch(() => undefined);
    },
    [onDifference]
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        {group ? (
          <span className="truncate text-muted-foreground text-xs">
            {group}
          </span>
        ) : null}
        <span className="font-medium text-sm">{face.label}</span>
        {edit ? (
          <span className="text-muted-foreground text-xs">{edit.about}</span>
        ) : null}
        <code className="truncate font-mono text-muted-foreground text-xs">
          .{text.slice(step.place.from + 1, step.place.to)}
        </code>
      </div>
      {settings?.map((setting, index) => (
        <SettingControl
          index={index}
          key={setting.name}
          onSet={set}
          setting={setting}
          value={values[index] ?? setting.default}
        />
      ))}
      {heardTo === null ? null : (
        <SwitchField
          checked={heardTo}
          label="Heard up to here"
          onCheckedChange={onHear}
        />
      )}
      <SwitchField
        checked={differenceOn}
        label="Difference alone"
        onCheckedChange={difference}
      />
      {refused ? (
        <p className="text-muted-foreground text-xs" role="status">
          {refused}
        </p>
      ) : null}
      <div className="flex items-center justify-between gap-2">
        <Toggle
          onPressedChange={onBypass}
          pressed={!step.on}
          size="sm"
          variant="outline"
        >
          {face.take ? "Not heard" : "Bypass"}
        </Toggle>
        <Button onClick={onRemove} size="sm" variant="outline">
          Remove
        </Button>
      </div>
    </div>
  );
}

/** A step of the chain as its pill shows it. */
interface Pill {
  face: StepFace;
  group: string | null;
  /** Its place among the chain's steps, the script's. */
  index: number;
  step: ScriptStep;
}

/** What a pill's row does with a pill, by its place along the row. */
interface PillActions {
  bypass: (place: number) => void;
  /** Plays what the pill's step changes alone, or the sound again: why it could not, or `""`. */
  difference: (place: number, on: boolean) => Promise<string>;
  drag: (place: number, event: PointerEvent<HTMLButtonElement>) => void;
  /** Hears the sound up to the pill, or all of it again where it is heard up to it. */
  hear: (place: number) => void;
  key: (place: number, event: KeyEvent<HTMLButtonElement>) => void;
  openAt: (index: number | null) => void;
  point: (index: number | null, place?: number) => void;
  remove: (place: number, keyed: boolean) => void;
  set: (place: number, values: readonly (number | string)[]) => void;
}

/** A step's pill: its name and what it is set to, dimmed while it is turned off; pressed, its settings. */
function StepPill({
  actions,
  differenceOn,
  focusable,
  heard,
  heardTo,
  open,
  pill,
  place,
  text,
}: {
  actions: PillActions;
  /** Whether what it changes plays alone. */
  differenceOn: boolean;
  /** Whether the keys reach the row by it. */
  focusable: boolean;
  /** Whether it is heard: before the marker of the steps heard. */
  heard: boolean;
  /** Whether the sound is heard up to it, the marker right after it; `null` for the last. */
  heardTo: boolean | null;
  open: boolean;
  pill: Pill;
  place: number;
  text: string;
}) {
  const { face, index, step } = pill;
  const Icon = stepGlyph(pill);
  const { bypass, difference, drag, hear, key, openAt, point, remove, set } =
    actions;
  const onKey = useCallback(
    (event: KeyEvent<HTMLButtonElement>) => key(place, event),
    [key, place]
  );
  const onPress = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => drag(place, event),
    [drag, place]
  );
  const onFocus = useCallback(() => point(index, place), [index, place, point]);
  const onNear = useCallback(() => point(index), [index, point]);
  const onAway = useCallback(() => point(null), [point]);
  const onOpen = useCallback(
    (next: boolean) => openAt(next ? index : null),
    [index, openAt]
  );
  const onBypass = useCallback(() => bypass(place), [bypass, place]);
  const onHear = useCallback(() => hear(place), [hear, place]);
  const onDifference = useCallback(
    (on: boolean) => difference(place, on),
    [difference, place]
  );
  const onRemove = useCallback(() => remove(place, false), [place, remove]);
  const onSet = useCallback(
    (values: readonly (number | string)[]) => set(place, values),
    [place, set]
  );
  return (
    <Popover onOpenChange={onOpen} open={open}>
      <PopoverTrigger
        aria-label={`${face.label} ${face.said}${step.on ? "" : ", bypassed"}${heard ? "" : ", not heard"}`}
        data-part="chain-step"
        onBlur={onAway}
        onFocus={onFocus}
        onKeyDown={onKey}
        onPointerDown={onPress}
        onPointerEnter={onNear}
        onPointerLeave={onAway}
        render={
          <Button
            className={cn(
              "shrink-0 gap-1.5 font-normal text-xs",
              !(step.on && heard) && "opacity-50"
            )}
            size="sm"
            tabIndex={focusable ? 0 : -1}
            variant="outline"
          />
        }
      >
        <Icon aria-hidden="true" data-icon="inline-start" />
        <span>{face.label}</span>
        {face.said ? (
          <span className="font-mono text-muted-foreground tabular-nums">
            {face.said}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={face.label}
        className="w-72"
        data-agent-hidden=""
      >
        <StepSettings
          differenceOn={differenceOn}
          face={face}
          group={pill.group}
          heardTo={heardTo}
          onBypass={onBypass}
          onDifference={onDifference}
          onHear={onHear}
          onRemove={onRemove}
          onSet={onSet}
          step={step}
          text={text}
        />
      </PopoverContent>
    </Popover>
  );
}

/** What a key on a pill does: moves it a place, goes to another, takes it away or turns it off and on; `null` for a key it leaves. */
function pillKey(event: KeyEvent<HTMLButtonElement>) {
  const bare = !(
    event.altKey ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey
  );
  const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (by !== undefined && event.altKey && !(event.metaKey || event.ctrlKey)) {
    return { by, does: "move" as const };
  }
  if (!bare) {
    return null;
  }
  if (by !== undefined) {
    return { by, does: "go" as const };
  }
  if (event.key === "Home" || event.key === "End") {
    return {
      by:
        event.key === "Home"
          ? Number.NEGATIVE_INFINITY
          : Number.POSITIVE_INFINITY,
      does: "go" as const,
    };
  }
  if (event.key === "Delete" || event.key === "Backspace") {
    return { by: 0, does: "remove" as const };
  }
  return event.key === "b" || event.key === "B"
    ? { by: 0, does: "bypass" as const }
    : null;
}

/** Whether `a` and `b` are the same take's place. */
const samePlace = (a: number | null, b: number | null) =>
  a !== null && b !== null && Math.abs(a - b) < 1e-6;

/** Where the marker of the steps heard stands along the pills: 0 before the first, `k` after the k-th, the number of pills after the last, all of them heard. */
const gapOf = (pills: readonly Pill[], shown: number | null) =>
  shown === null
    ? pills.length
    : pills.findLastIndex((pill) => pill.index <= shown) + 1;

/** The step the sound is heard up to with the marker at `gap`: -1 before the first pill, the step of the pill before it, `null` after the last. */
const shownAtGap = (pills: readonly Pill[], gap: number) => {
  if (gap >= pills.length) {
    return null;
  }
  return gap <= 0 ? -1 : (pills[gap - 1]?.index ?? null);
};

/** What the marker at `gap` says is heard. */
const heardText = (pills: readonly Pill[], gap: number) => {
  if (gap >= pills.length) {
    return "All of it";
  }
  return gap <= 0
    ? "The sound alone"
    : `Up to ${pills[gap - 1]?.face.label ?? ""}`;
};

/** The keys that move the marker of the steps heard, by what they do to its place. */
const HEARD_KEYS: Readonly<
  Record<string, (gap: number, last: number) => number>
> = {
  ArrowDown: (gap) => gap - 1,
  ArrowLeft: (gap) => gap - 1,
  ArrowRight: (gap) => gap + 1,
  ArrowUp: (gap) => gap + 1,
  End: (_, last) => last,
  Escape: (_, last) => last,
  Home: () => 0,
};

/** Where the marker at `gap` stands along the row's content: before the first pill, or in the middle of the space after the pill it follows. */
function gapLeft(row: HTMLElement, gap: number) {
  const pills = row.querySelectorAll<HTMLElement>('[data-part="chain-step"]');
  const space = Number.parseFloat(getComputedStyle(row).columnGap) || 0;
  const after = pills[gap - 1];
  const next = pills[Math.max(0, gap)];
  if (!after) {
    return next ? next.offsetLeft - space / 2 : 0;
  }
  const end = after.offsetLeft + after.offsetWidth;
  // Between it and the next pill: the joint of two pills of a group.
  return next ? (end + next.offsetLeft) / 2 : end + space / 2;
}

/** Fades the edges a row of steps runs past, as it is scrolled: an edge with more beyond it. */
function fadeEdges(row: HTMLElement) {
  const start = row.scrollLeft > 1;
  const end = row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
  row.style.setProperty("--fade-start", start ? "1.5rem" : "0px");
  row.style.setProperty("--fade-end", end ? "1.5rem" : "0px");
}

/** The pills of a row as runs: the steps of a group together, each other step alone. */
function runsOf(pills: readonly Pill[]) {
  const runs: { group: string | null; places: number[] }[] = [];
  for (const [place, pill] of pills.entries()) {
    const last = runs.at(-1);
    if (pill.group !== null && last?.group === pill.group) {
      last.places.push(place);
    } else {
      runs.push({ group: pill.group, places: [place] });
    }
  }
  return runs;
}

/**
 * The marker of the steps heard, over the row in the space between two
 * pills: the sound is drawn, its levels read and it plays up to it, the
 * steps after it dimmed, and an edit made is written at it. Dragged, it
 * follows the pointer, the pills it passes dimmed or not as it goes, and the
 * sound is made where it is let go, where it settles; nothing moves as it
 * does. Given up, with Escape or taken by the browser, it goes back to where
 * it was. The arrows, Home and End move it a place; Escape takes it back after
 * the last, all of the sound heard.
 */
function HeardMarker({
  gap,
  onGap,
  onPreview,
  pills,
  row,
}: {
  /** Its place along the pills: 0 before the first, the number of pills after the last. */
  gap: number;
  onGap: (gap: number, source: "keyboard" | "pointer") => void;
  /** The place it is dragged over, for the pills to show heard or not: `null` once it is let go. */
  onPreview: (gap: number | null) => void;
  pills: readonly Pill[];
  row: RefObject<HTMLDivElement | null>;
}) {
  const box = useRef<HTMLDivElement>(null);
  /** What the last drag listens with, dropped with the marker. */
  const dragged = useRef<AbortController | null>(null);
  useEffect(() => () => dragged.current?.abort(), []);
  const all = gap >= pills.length;
  /** Puts it where it stands, as the row is laid out: not while it is dragged, as it follows the pointer. */
  const place = useCallback(() => {
    const parent = row.current;
    const element = box.current;
    if (parent && element && !element.hasAttribute("data-dragging")) {
      const left = gapLeft(parent, gap);
      element.style.left = `${left}px`;
      // Moved by its keys, it stays in sight: the row scrolls to where it goes, clear of the fades.
      if (element.contains(globalThis.document.activeElement)) {
        const clear = 24;
        const { clientWidth, scrollLeft } = parent;
        if (left < scrollLeft + clear) {
          parent.scrollLeft = left - clear;
        } else if (left > scrollLeft + clientWidth - clear) {
          parent.scrollLeft = left - clientWidth + clear;
        }
      }
    }
  }, [gap, row]);
  // After each render of the row, its pills as they are laid out now.
  useLayoutEffect(place);
  // And again as the row changes size.
  useEffect(() => {
    const parent = row.current;
    if (!parent) {
      return;
    }
    const observer = new ResizeObserver(place);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [place, row]);
  const onKey = useCallback(
    (event: KeyEvent<HTMLDivElement>) => {
      const to = HEARD_KEYS[event.key]?.(gap, pills.length);
      // Escape with all of it heard is left to what holds the row.
      if (to === undefined || (event.key === "Escape" && all)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onGap(Math.max(0, Math.min(to, pills.length)), "keyboard");
    },
    [all, gap, onGap, pills.length]
  );
  const onPress = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const parent = row.current;
      const element = box.current;
      if (event.button !== 0 || !event.isPrimary || !parent || !element) {
        return;
      }
      const target = event.currentTarget;
      target.setPointerCapture(event.pointerId);
      // Measured once: nothing in the row moves as the marker does.
      const middles = [
        ...parent.querySelectorAll<HTMLElement>('[data-part="chain-step"]'),
      ].map((each) => each.offsetLeft + each.offsetWidth / 2);
      const from = gapLeft(parent, gap);
      const least = gapLeft(parent, 0);
      const most = gapLeft(parent, middles.length);
      const start = event.clientX;
      let to = gap;
      element.setAttribute("data-dragging", "");
      const drag = new AbortController();
      dragged.current = drag;
      const follow = (moved: globalThis.PointerEvent) => {
        const at = Math.min(
          most,
          Math.max(least, from + moved.clientX - start)
        );
        element.style.left = `${at}px`;
        const next = middles.filter((middle) => middle < at).length;
        if (next !== to) {
          to = next;
          onPreview(next);
        }
      };
      const end = (at: number) => {
        drag.abort();
        // It settles there, gliding.
        element.removeAttribute("data-dragging");
        element.style.left = `${gapLeft(parent, at)}px`;
      };
      const letGo = () => {
        end(to);
        // The sound is made once.
        onGap(to, "pointer");
        onPreview(null);
      };
      const giveUp = () => {
        end(gap);
        onPreview(null);
      };
      const onEscape = (key: KeyboardEvent) => {
        if (key.key === "Escape") {
          key.preventDefault();
          key.stopImmediatePropagation();
          giveUp();
        }
      };
      const { signal } = drag;
      target.addEventListener("pointermove", follow, { signal });
      target.addEventListener("pointerup", letGo, { signal });
      target.addEventListener("pointercancel", giveUp, { signal });
      addEventListener("keydown", onEscape, { capture: true, signal });
    },
    [gap, onGap, onPreview, row]
  );
  return (
    <div
      className="absolute top-1/2 z-10 h-7 w-2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-150 ease-out data-dragging:transition-none motion-reduce:transition-none"
      ref={box}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <div
              aria-label="Heard up to"
              aria-orientation="horizontal"
              aria-valuemax={pills.length}
              aria-valuemin={0}
              aria-valuenow={gap}
              aria-valuetext={heardText(pills, gap)}
              className="flex size-full cursor-ew-resize touch-none items-center justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              data-part="chain-heard"
              onKeyDown={onKey}
              onPointerDown={onPress}
              role="slider"
              tabIndex={0}
            />
          }
        >
          <span
            aria-hidden="true"
            className={cn(
              "h-full w-0.5 rounded-full",
              all ? "bg-muted-foreground/40" : "bg-primary"
            )}
          />
        </TooltipTrigger>
        <TooltipContent>
          Heard up to here: drag it, or the arrows; Esc for all of it
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

/**
 * The steps of the sound's chain, under the bar, as audio.js's chain shows
 * them, after the row's name: a pill a step, by its glyph, its name and what
 * it is set to, a step turned off dimmed, a group's steps joined.
 * Pointed at, what a step sets shows over the sound; pressed, its settings.
 * Dragged along the row, or Alt and an arrow, a step moves; B turns it off
 * and on, Delete takes it away; the arrows go from one to the next. Each is
 * one step of undo, as every edit is.
 */
function ChainRow({
  difference: playing,
  onDifference,
  sound,
}: {
  /** The step whose difference plays alone, by its place among the steps; `null` for none. */
  difference: number | null;
  /** Plays the difference of the step at `index` alone, `null` the sound again: why it could not, or `""`. */
  onDifference: (index: number | null) => Promise<string>;
  sound: Sound;
}) {
  const { document: script } = sound;
  const steps = useSyncExternalStore(
    script.subscribe,
    script.steps,
    script.steps
  );
  const text = useSyncExternalStore(script.subscribe, script.text, script.text);
  const shown = useSyncExternalStore(
    script.subscribe,
    script.shown,
    script.shown
  );
  const pills = useMemo(() => {
    const reading = script.read();
    const chain = reading.ok
      ? reading.script.sounds[script.edited()]?.chain
      : undefined;
    return pillsOf({ groups: chain?.groups ?? [], steps });
  }, [script, steps]);
  const row = useRef<HTMLDivElement>(null);
  const label = useId();
  const ghost = useRef<HTMLDivElement>(null);
  // The step whose settings are open is the one the sound inspects: the sound before it drawn, its marks over it, followed as the script changes.
  const { inspect, inspection } = sound;
  const open = useSyncExternalStore(
    inspection.subscribe,
    inspection.step,
    inspection.step
  );
  const [active, setActive] = useState(0);
  const [said, setSaid] = useState("");
  const [lifted, setLifted] = useState<{
    Icon: ComponentType<IconProps>;
    label: string;
    left: number;
    top: number;
  } | null>(null);
  const pillsHere = useCallback(
    () => [
      ...(row.current?.querySelectorAll<HTMLElement>(
        '[data-part="chain-step"]'
      ) ?? []),
    ],
    []
  );
  const focusAt = useCallback(
    (place: number) => {
      requestAnimationFrame(() => {
        const all = pillsHere();
        all[Math.max(0, Math.min(place, all.length - 1))]?.focus();
      });
    },
    [pillsHere]
  );
  const remove = useCallback(
    (place: number, keyed: boolean) => {
      const pill = pills[place];
      if (!pill) {
        return;
      }
      inspect(null);
      script.remove(pill.index, {
        name: `Remove ${pill.face.label}`,
        source: keyed ? "keyboard" : "pointer",
      });
      setSaid(`${pill.face.label} removed.`);
      if (keyed) {
        focusAt(place - 1);
      }
    },
    [focusAt, inspect, pills, script]
  );
  const bypass = useCallback(
    (place: number) => {
      const pill = pills[place];
      if (!pill) {
        return;
      }
      const off = pill.step.on;
      const origin = {
        name: `${off ? "Bypass" : "Hear"} ${pill.face.label}`,
        source: "pointer",
      };
      script.history.batch(() => {
        if (off) {
          return script.turnOff(pill.index, origin);
        }
        // A take heard is the one of its place: the others there are turned off.
        const at = takeAt(pill.step);
        for (const [index, other] of script.steps().entries()) {
          if (
            index !== pill.index &&
            other.on &&
            samePlace(takeAt(other), at)
          ) {
            script.turnOff(index, origin);
          }
        }
        return script.turnOn(pill.index, origin);
      });
      setSaid(`${pill.face.label} ${off ? "bypassed" : "heard again"}.`);
    },
    [pills, script]
  );
  const move = useCallback(
    (place: number, to: number, keyed: boolean, among = pills) => {
      const pill = among[place];
      const target = among[to];
      if (!(pill && target) || place === to) {
        return;
      }
      inspect(null);
      script.move(pill.index, target.index, {
        name: `Move ${pill.face.label}`,
        source: keyed ? "keyboard" : "pointer",
      });
      setSaid(`${pill.face.label} moved to ${to + 1} of ${among.length}.`);
      // The keys go with it: the next one is for the step moved.
      setActive(to);
      focusAt(to);
    },
    [focusAt, inspect, pills, script]
  );
  const oneStep = useHold(script);
  const set = useCallback(
    (place: number, values: readonly (number | string)[]) => {
      const pill = pills[place];
      const now = pill && script.steps()[pill.index];
      if (!(pill && now)) {
        return;
      }
      oneStep(() =>
        script.change([settingsChange(now, script.text(), values)], {
          name: `Set ${pill.face.label}`,
          source: "pointer",
        })
      );
    },
    [oneStep, pills, script]
  );
  /** Where the marker is dragged over, the pills heard or not as it goes: `null` at rest. */
  const [preview, setPreview] = useState<number | null>(null);
  /** Hears the sound up to the marker at `gap`: one place along the row. */
  const hearTo = useCallback(
    (to: number, by: "keyboard" | "pointer") => {
      const at = shownAtGap(pills, to);
      if (at !== script.shown()) {
        script.show(at, { source: by });
      }
    },
    [pills, script]
  );
  const key = useCallback(
    (place: number, event: KeyEvent<HTMLButtonElement>) => {
      // Escape on a pill hears all of the sound again.
      if (event.key === "Escape") {
        if (script.shown() !== null) {
          event.preventDefault();
          event.stopPropagation();
          script.show(null, { source: "keyboard" });
        }
        return;
      }
      const asked = pillKey(event);
      if (!asked) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (asked.does === "move") {
        move(place, place + asked.by, true);
      } else if (asked.does === "go") {
        const to = Math.max(0, Math.min(place + asked.by, pills.length - 1));
        setActive(to);
        focusAt(to);
      } else if (asked.does === "remove") {
        remove(place, true);
      } else {
        bypass(place);
      }
    },
    [bypass, focusAt, move, pills.length, remove, script]
  );
  const drag = useCallback(
    (place: number, event: PointerEvent<HTMLButtonElement>) => {
      const pill = pills[place];
      const items = pillsHere();
      if (event.button !== 0 || !event.isPrimary || !pill || items.length < 2) {
        return;
      }
      const { clientX, clientY } = event;
      startSortableDrag({
        axis: "x",
        event: event.nativeEvent,
        free: true,
        from: place,
        ghost: () => ghost.current,
        items,
        // In the frame the pills settle, the new order is there: one without it would jump.
        onEnd: (landed) =>
          flushSync(() => {
            setLifted(null);
            // The script may have changed since the press, by an undo or an agent.
            const now = pillsOf({ groups: [], steps: script.steps() });
            const drop =
              landed === null
                ? null
                : dropOf({ from: place, landed }, pills, now);
            if (drop) {
              move(drop.place, drop.to, false, now);
            }
          }),
        onLift: () => {
          inspect(null);
          setLifted({
            Icon: stepGlyph(pill),
            label: pill.face.label,
            left: clientX - 12,
            top: clientY - 12,
          });
        },
        scroller: row.current,
      });
    },
    [inspect, move, pills, pillsHere, script]
  );
  useEffect(() => () => inspect(null), [inspect]);
  const point = useCallback(
    (index: number | null, place?: number) => {
      if (place !== undefined) {
        setActive(place);
      }
      sound.point(index);
    },
    [sound]
  );
  const hear = useCallback(
    (place: number) => {
      const pill = pills[place];
      if (pill) {
        script.show(pill.index === script.shown() ? null : pill.index, {
          source: "pointer",
        });
      }
    },
    [pills, script]
  );
  const difference = useCallback(
    (place: number, on: boolean) =>
      onDifference(on ? (pills[place]?.index ?? null) : null),
    [onDifference, pills]
  );
  const actions = useMemo<PillActions>(
    () => ({
      bypass,
      difference,
      drag,
      hear,
      key,
      openAt: inspect,
      point,
      remove,
      set,
    }),
    [bypass, difference, drag, hear, inspect, key, point, remove, set]
  );
  // The row scrolls across with no bar: a wheel turned up or down scrolls it too, and an edge it runs past fades.
  const some = pills.length > 0;
  useEffect(() => {
    const element = row.current;
    if (!(some && element)) {
      return;
    }
    const edges = () => fadeEdges(element);
    const wheel = (event: WheelEvent) => {
      if (
        Math.abs(event.deltaY) <= Math.abs(event.deltaX) ||
        element.scrollWidth <= element.clientWidth
      ) {
        return;
      }
      const was = element.scrollLeft;
      element.scrollLeft += event.deltaY;
      // Past its end, the page scrolls on.
      if (element.scrollLeft !== was) {
        event.preventDefault();
      }
    };
    element.addEventListener("scroll", edges, { passive: true });
    element.addEventListener("wheel", wheel, { passive: false });
    const observer = new ResizeObserver(edges);
    observer.observe(element);
    return () => {
      element.removeEventListener("scroll", edges);
      element.removeEventListener("wheel", wheel);
      observer.disconnect();
    };
  }, [some]);
  // Its edges again as its steps change.
  useLayoutEffect(() => {
    if (row.current) {
      fadeEdges(row.current);
    }
  });
  if (pills.length === 0) {
    return null;
  }
  const reached = Math.min(active, pills.length - 1);
  const gap = gapOf(pills, shown);
  const seen = preview ?? gap;
  return (
    <div className="flex shrink-0 border-b">
      {/* The row's name, where it starts whatever is scrolled, a line after it: its icon under the transport's first. */}
      <span
        className="flex shrink-0 items-center gap-1.5 border-e ps-5 pe-3 text-muted-foreground text-xs"
        id={label}
      >
        <ChainIcon aria-hidden="true" className="size-4" />
        Chain
      </span>
      {/* The steps as far from each edge as from each other, so their corners and the row's are concentric. */}
      <div
        aria-labelledby={label}
        className="relative flex min-w-0 flex-1 items-center gap-2 overflow-x-auto p-2 [mask-image:linear-gradient(to_right,transparent,black_var(--fade-start,0px),black_calc(100%_-_var(--fade-end,0px)),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        ref={row}
        role="toolbar"
      >
        {runsOf(pills).flatMap(({ group, places }) => {
          const items = places.map((place) => {
            const pill = pills[place] as Pill;
            return (
              <StepPill
                actions={actions}
                differenceOn={playing === pill.index}
                focusable={place === reached}
                heard={place < seen}
                heardTo={place === pills.length - 1 ? null : gap === place + 1}
                key={pill.step.id}
                open={open === pill.index}
                pill={pill}
                place={place}
                text={text}
              />
            );
          });
          // A group's steps joined, its name theirs; the name is said in their settings.
          return group === null ? (
            items
          ) : (
            <ButtonGroup
              aria-label={group}
              className="shrink-0"
              key={`group ${pills[places[0] ?? 0]?.step.id}`}
            >
              {items}
            </ButtonGroup>
          );
        })}
        <HeardMarker
          gap={gap}
          onGap={hearTo}
          onPreview={setPreview}
          pills={pills}
          row={row}
        />
        <span className="sr-only" role="status">
          {said}
        </span>
        {lifted
          ? createPortal(
              <div
                aria-hidden="true"
                className={cn(
                  buttonVariants({ size: "sm", variant: "outline" }),
                  // The pointer's, as it moves: none of the button's transition, which would trail it.
                  "pointer-events-none fixed z-50 max-w-48 font-normal text-xs shadow-lg transition-none will-change-transform"
                )}
                ref={ghost}
                style={{ left: lifted.left, top: lifted.top }}
              >
                <lifted.Icon aria-hidden="true" data-icon="inline-start" />
                <span className="truncate">{lifted.label}</span>
              </div>,
              globalThis.document.body
            )
          : null}
      </div>
    </div>
  );
}

/** The key that hears the sound before its edits, and after them again. */
const BEFORE_KEY = "B";

/** As wide as it is tall while its glyph is alone, where the bar is narrow: as the history's buttons. */
const SQUARE_CLASS = "@max-2xl/bar:size-8 @max-2xl/bar:px-0";

/** A gain in dB as a level says it, with its sign. */
const dbOf = (gain: number) => `${gain > 0 ? "+" : ""}${gain.toFixed(1)} dB`;

/** What the status bar says of a step's difference while it plays alone: how loud it is, and what it is raised by to be heard. */
function differenceSaid(hearing: Hearing) {
  if (hearing.kind !== "difference") {
    return null;
  }
  const { gain, level } = hearing;
  return `Its difference alone: ${dbOf(level)} at its peak${gain ? `, heard ${dbOf(gain)}` : ""}`;
}

/** Whether the script is another than the one the sound was opened from: whether there is a sound before its edits to hear. */
function useEdited({ document, opened }: Sound) {
  const subscribe = useCallback(
    (listener: () => void) => {
      const stops = [document.subscribe(listener), opened.subscribe(listener)];
      return () => {
        for (const stop of stops) {
          stop();
        }
      };
    },
    [document, opened]
  );
  return useSyncExternalStore<boolean>(
    subscribe,
    () => document.text() !== opened.get().script,
    () => false
  );
}

/** The sound before the step inspected, while one is: what the picture draws and the status bar reads in place of the sound. */
function useInspection(sound: Sound | null) {
  const subscribe = useCallback(
    (listener: () => void) =>
      sound?.inspection.subscribe(listener) ?? (() => undefined),
    [sound]
  );
  return useSyncExternalStore(
    subscribe,
    () => sound?.inspection.get() ?? null,
    () => null
  );
}

/** What the script makes, for an editor with no sound yet. */
const SCRIPT_HEARD: Hearing = { kind: "script" };

/** What the sound plays and shows, what was asked last to, and what its script made: each tab's sound its own. */
function useHearing(sound: Sound | null) {
  const subscribe = sound?.hearing.subscribe ?? NO_CHANGE;
  const hearing = useSyncExternalStore<Hearing>(
    subscribe,
    () => sound?.hearing.get() ?? SCRIPT_HEARD,
    () => SCRIPT_HEARD
  );
  const asked = useSyncExternalStore<HearingAsked>(
    subscribe,
    () => sound?.hearing.asked() ?? "script",
    () => "script"
  );
  const made = useSyncExternalStore(
    subscribe,
    () => sound?.hearing.made() ?? null,
    () => null
  );
  return { asked, hearing, made };
}

/** What the editor plays and draws of its sound: what the script made last, or what is heard in its place. */
function useHeard(sound: Sound | null) {
  const { asked, hearing, made } = useHearing(sound);
  const inspection = useInspection(sound);
  const scripted = hearing.kind === "script";
  return {
    before: asked === "before",
    /** The step whose difference is asked for, by its place among the steps; `null` for none. */
    difference: typeof asked === "number" ? asked : null,
    heard: scripted ? made : hearing.audio,
    /** While a step's settings are open, the sound before it, drawn and read in place of the sound; not while Before or a difference plays. */
    inspecting: scripted ? inspection : null,
    made,
    /** What the status bar says of it, where nothing else is said. */
    status: differenceSaid(hearing),
  };
}

/**
 * Before, as audio.js's: pressed, the sound before its edits, heard and
 * drawn at their loudness, the gain that took said by its hint; again, or
 * at the next edit, after them. There once an edit is.
 */
function BeforeToggle({
  onToggle,
  sound,
}: {
  onToggle: () => void;
  sound: Sound;
}) {
  const some = useEdited(sound);
  const { asked, hearing } = useHearing(sound);
  const on = asked === "before";
  // Pressed at once; its gain is known once it is made.
  const gain = on && hearing.kind === "before" ? dbOf(hearing.gain) : "";
  if (!(some || on)) {
    return null;
  }
  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Toggle
              className={SQUARE_CLASS}
              onPressedChange={onToggle}
              pressed={on}
              variant="outline"
            />
          }
        >
          <CompareIcon className="size-4" />
          <span className="@max-2xl/bar:sr-only">Before</span>
        </TooltipTrigger>
        <TooltipContent>
          {on
            ? `Back to the edits${gain && `. Before them, level-matched: ${gain}`}`
            : "Hear it before the edits, level-matched"}
          <Kbd>{BEFORE_KEY}</Kbd>
        </TooltipContent>
      </Tooltip>
      <span className="sr-only" role="status">
        {gain ? `Hearing before the edits, level-matched, ${gain}` : ""}
      </span>
    </>
  );
}

/** The code's button: pressed, the script shows beside the sound. */
function CodeToggle({
  onToggle,
  shown,
}: {
  onToggle: () => void;
  shown: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            aria-label="Code"
            className="aspect-square px-0"
            data-agent-hidden=""
            onPressedChange={onToggle}
            pressed={shown}
            variant="outline"
          />
        }
      >
        <GlyphIcon aria-hidden="true" className="size-4" glyph={codeGlyph} />
      </TooltipTrigger>
      <TooltipContent>
        {shown ? "Hide the code" : "The code of this sound"}
      </TooltipContent>
    </Tooltip>
  );
}

/** How long a run takes before its progress shows, in milliseconds: a quick one shows none. */
const MAKING_SHOWN = 150;

/** How much of the sound is made, a line over the top of the picture, while a run takes a moment: what plays goes on as the script makes it meanwhile. */
function MakingLine({ sound }: { sound: Sound }) {
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = line.current;
    if (!element) {
      return;
    }
    const { making } = sound;
    let showing: ReturnType<typeof setTimeout> | undefined;
    const draw = () => {
      const part = making.get();
      if (part === null) {
        clearTimeout(showing);
        showing = undefined;
        element.hidden = true;
        return;
      }
      if (element.hidden) {
        showing ??= setTimeout(() => {
          showing = undefined;
          element.hidden = making.get() === null;
        }, MAKING_SHOWN);
      }
      element.style.transform = `scaleX(${part})`;
      element.setAttribute("aria-valuenow", String(Math.round(part * 100)));
    };
    draw();
    const stop = making.subscribe(draw);
    return () => {
      clearTimeout(showing);
      stop();
    };
  }, [sound]);
  return (
    <div
      aria-label="Making the sound"
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={0}
      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 origin-left bg-primary transition-transform duration-100 ease-linear rtl:origin-right"
      hidden
      ref={line}
      role="progressbar"
    />
  );
}

/** How long a run takes before the status bar says how much of it is made, in milliseconds. */
const MAKING_SAID = 1000;

/** Whether the sound has been in the making for a while: a long repair, made as the page goes on. */
function useLongMaking(sound: Sound | null) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!sound) {
      return;
    }
    const { making } = sound;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      if (making.get() === null) {
        clearTimeout(waiting);
        waiting = undefined;
        setLong(false);
      } else {
        waiting ??= setTimeout(() => setLong(true), MAKING_SAID);
      }
    };
    look();
    const stop = making.subscribe(look);
    return () => {
      clearTimeout(waiting);
      stop();
      setLong(false);
    };
  }, [sound]);
  return long;
}

/** How much of the sound is made where it is known, how long that has taken, since a step that reads the whole sound says nothing till it gives some, and the way out of a long run: the last change undone, what plays left as it was. */
function MakingFact({ sound }: { sound: Sound }) {
  const said = useRef<HTMLSpanElement>(null);
  const { history } = sound.document;
  const undoable = useSyncExternalStore(
    history.subscribe,
    history.canUndo,
    history.canUndo
  );
  const cancel = useCallback(() => {
    history.undo("programmatic");
  }, [history]);
  useEffect(() => {
    const { making } = sound;
    const text = said.current?.firstChild as Text;
    const began = performance.now() - MAKING_SAID;
    const draw = () => {
      const percent = Math.round((making.get() ?? 0) * 100);
      const seconds = Math.round((performance.now() - began) / 1000);
      text.data = percent ? `${percent}%, ${seconds} s` : `${seconds} s`;
    };
    draw();
    const ticking = setInterval(draw, 1000);
    const stop = making.subscribe(draw);
    return () => {
      clearInterval(ticking);
      stop();
    };
  }, [sound]);
  return (
    <>
      <span aria-hidden="true" className="font-mono tabular-nums" ref={said}>
        1 s
      </span>
      {undoable ? (
        <Button
          className="ml-1"
          data-agent-hidden=""
          onClick={cancel}
          size="xs"
          variant="outline"
        >
          Cancel
        </Button>
      ) : null}
    </>
  );
}

/** How long typing pauses before the sound follows it, in milliseconds. */
const TYPING_RUN = 300;

/** What the status bar says when an edit cannot be made. */
const UNMADE = "audio.js could not make the last edit: undo it";

/** What the status bar says where the page froze at the last visit as it made the sound. */
const FROZEN =
  "The last change froze the page and was undone: redo to try it again";

/** What the status bar says of a link that opens files the page has not. */
const lackingFrom = (files: readonly string[]) =>
  `This link opens ${files.join(", ")}, which this page does not have`;

/** Where a press off the code's lines goes, as CodeMirror puts it: the start or the end of the line level with it, the end of the last line under them all. */
function besideLines(content: HTMLElement, x: number, y: number) {
  let at = 0;
  for (const line of content.querySelectorAll<HTMLElement>("[data-from]")) {
    const from = Number(line.dataset.from);
    const { bottom, left } = line.getBoundingClientRect();
    at = from + (line.textContent?.length ?? 0);
    if (y < bottom) {
      return x < left ? from : at;
    }
  }
  return at;
}

/** Where a press on the highlighted code lands in its text: in the line pressed, which says where it starts (`data-from`); off the lines, beside them or under them. */
function offsetAt({
  clientX,
  clientY,
  currentTarget,
}: MouseEvent<HTMLElement>) {
  const page = currentTarget.ownerDocument;
  const caret = page.caretPositionFromPoint?.(clientX, clientY);
  const range = caret ? null : page.caretRangeFromPoint?.(clientX, clientY);
  const node = caret?.offsetNode ?? range?.startContainer;
  const line = (
    node instanceof Element ? node : node?.parentElement
  )?.closest<HTMLElement>("[data-from]");
  if (!(node && line)) {
    return besideLines(currentTarget, clientX, clientY);
  }
  let at = Number(line.dataset.from);
  if (node.nodeType !== Node.TEXT_NODE) {
    return at;
  }
  const texts = page.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  for (
    let text = texts.nextNode();
    text && text !== node;
    text = texts.nextNode()
  ) {
    at += text.textContent?.length ?? 0;
  }
  return at + (caret?.offset ?? range?.startOffset ?? 0);
}

/**
 * What holds the script of the code panel: its text, until CodeMirror has
 * loaded and takes its place. `caret` is where a press or a key asked for the
 * caret, the keys being the panel's till CodeMirror takes them: `null` where
 * nothing did, or where they went elsewhere since.
 */
type CodeHolder =
  | { readonly kind: "text" }
  | { readonly caret: number | null; readonly kind: "loading" }
  | { readonly editor: ScriptEditor; readonly kind: "editor" };

/**
 * The script beside the sound, under it where the editor is narrow: its code
 * highlighted, which CodeMirror takes the place of once it is reached for
 * (the pointer over it, a press, the keys), drawn alike so nothing moves,
 * the caret where it was pressed. What is wrong is marked where it stands
 * and said under the code; the sound follows a moment after typing stops,
 * the last one that was made heard meanwhile.
 */
function CodePanel({
  onEscape,
  onNotice,
  problem,
  runs,
  sound,
}: {
  /** Escape was pressed in the code: the keys go back to the sound. */
  onEscape: () => void;
  /** Something to say in the status bar: a link copied, and the files it leaves out. */
  onNotice: (notice: string) => void;
  /** What was wrong the last time the script was made, in words: `""` for nothing. */
  problem: string;
  /** How many times the script was made: what is wrong is marked again after each. */
  runs: number;
  sound: Sound;
}) {
  const { document } = sound;
  const code = useSyncExternalStore(
    document.subscribe,
    document.text,
    document.text
  );
  const host = useRef<HTMLDivElement>(null);
  const holder = useRef<CodeHolder>({ kind: "text" });
  // Whether CodeMirror holds the code, in place of the highlighted text: what is drawn of `holder`.
  const [typing, setTyping] = useState(false);
  const highlighted = useTanStackHighlightedCode(typing ? "" : code, "js");
  const shown = useSyncExternalStore(
    document.subscribe,
    document.shown,
    document.shown
  );
  // The steps not heard, after the step shown: their lines dimmed, as the editor dims them.
  const unheard = useMemo(
    () => (shown === null || !code ? null : document.unheard()),
    [code, document, shown]
  );
  // Each line by where it starts in the code, and whether it is a step not heard.
  const rows = useMemo(() => {
    let from = 0;
    return code.split("\n").map((line, index) => {
      const row = {
        dimmed: unheard !== null && from > unheard.from && from < unheard.to,
        from,
        line: highlighted[index] ?? line,
      };
      from += line.length + 1;
      return row;
    });
  }, [code, highlighted, unheard]);
  /** Has CodeMirror take the place of the text, and the keys where a `caret` is asked for. */
  const reach = useCallback(
    (caret: number | null) => {
      const was = holder.current;
      if (was.kind === "editor") {
        return;
      }
      const asked = was.kind === "loading" ? was.caret : null;
      holder.current = { caret: caret ?? asked, kind: "loading" };
      if (was.kind === "loading") {
        return;
      }
      Promise.all([
        import("@/registry/lib/editing/script-editor"),
        soundCalls(),
      ])
        .then(([{ createScriptEditor }, calls]) => {
          const parent = host.current;
          if (!(parent && holder.current.kind === "loading")) {
            return;
          }
          const { caret: at } = holder.current;
          const listed = scriptCalls(calls);
          const editor = createScriptEditor({
            at: at ?? undefined,
            calls: () => listed,
            document,
            files: sound.files,
            onEscape,
            parent,
            problems: () => problemsOf(document, sound.error()),
          });
          holder.current = { editor, kind: "editor" };
          // Shown first: what is hidden takes no keys.
          flushSync(() => setTyping(true));
          // In a window left meanwhile, on the way back to it.
          if (at !== null && parent.ownerDocument.hasFocus()) {
            editor.focus(at);
          }
        })
        .catch(() => {
          // Its file did not load: the code reached for again asks for it again.
          holder.current = { kind: "text" };
        });
    },
    [document, onEscape, sound]
  );
  useEffect(
    () => () => {
      if (holder.current.kind === "editor") {
        holder.current.editor.destroy();
      }
      holder.current = { kind: "text" };
    },
    []
  );
  useEffect(() => {
    if (runs && holder.current.kind === "editor") {
      holder.current.editor.refresh();
    }
  }, [runs]);
  const near = useCallback(() => reach(null), [reach]);
  /** Gives the code the keys, the caret where it is pressed. */
  const take = useCallback(
    (event: MouseEvent<HTMLPreElement>) => {
      if (holder.current.kind === "editor") {
        const { editor } = holder.current;
        const { view } = editor;
        // CodeMirror takes a press on its lines; one anywhere else in the box puts the caret at the nearest place, as CodeMirror would.
        if (
          !(event.target instanceof Node && view.dom.contains(event.target))
        ) {
          event.preventDefault();
          editor.focus(
            view.posAtCoords({ x: event.clientX, y: event.clientY }, false)
          );
        }
        return;
      }
      event.preventDefault();
      reach(offsetAt(event));
      // Its own while it loads, so that keys gone elsewhere meanwhile are left there.
      event.currentTarget.focus({ preventScroll: true });
    },
    [reach]
  );
  const press = useCallback(
    (event: PointerEvent<HTMLPreElement>) => {
      // A finger may be about to scroll the page: its tap takes the keys, by the mouse press the browser sends after it.
      if (event.pointerType !== "touch") {
        take(event);
      }
    },
    [take]
  );
  const keys = useCallback(
    (event: FocusEvent<HTMLPreElement>) => {
      const { current } = holder;
      if (event.target !== event.currentTarget) {
        return;
      }
      if (current.kind === "editor") {
        // Back in a window left while CodeMirror loaded.
        current.editor.focus();
        return;
      }
      // A press has asked for its own place.
      if (current.kind === "text" || current.caret === null) {
        reach(0);
      }
    },
    [reach]
  );
  const leave = useCallback((event: FocusEvent<HTMLPreElement>) => {
    const { currentTarget, target } = event;
    // A window left keeps its keys where they are, for when it is back.
    const away = currentTarget.ownerDocument.activeElement === currentTarget;
    if (
      target === currentTarget &&
      holder.current.kind === "loading" &&
      !away
    ) {
      holder.current = { caret: null, kind: "loading" };
    }
  }, []);
  // A link to the page that opens the script as it is: a file of one's own stays here, and is said.
  const share = useCallback(() => {
    sound
      .link()
      .then(async ({ hash, leftOut }) => {
        const { origin, pathname, search } = window.location;
        await navigator.clipboard.writeText(
          `${origin}${pathname}${search}${hash}`
        );
        onNotice(
          leftOut.length > 0
            ? `Link copied, without ${leftOut.join(", ")}: a file of your own stays here`
            : "Link copied: it opens this script"
        );
      })
      .catch(() => {
        onNotice("The link could not be copied");
      });
  }, [onNotice, sound]);
  return (
    <CodeBlock
      className="h-48 shrink-0 rounded-none border-0 border-t @3xl/editor:h-auto @3xl/editor:w-96 @3xl/editor:border-t-0 @3xl/editor:border-l dark:bg-transparent"
      data-agent-hidden=""
      data-part="code-panel"
    >
      <CodeBlockHeader>
        <CodeBlockTitle>audio.js</CodeBlockTitle>
        <CodeBlockActions>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  aria-label="Copy a link to this script"
                  onClick={share}
                  size="icon-xs"
                  variant="ghost"
                />
              }
            >
              <GlyphIcon aria-hidden="true" glyph={shareGlyph} />
            </TooltipTrigger>
            <TooltipContent>A link that opens this script</TooltipContent>
          </Tooltip>
          <CodeBlockCopyButton value={code} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent
        aria-label={typing ? undefined : "Script"}
        className="flex-1 cursor-text"
        onBlur={leave}
        onFocus={keys}
        onMouseDown={take}
        onPointerDown={press}
        onPointerEnter={near}
        tabIndex={typing ? -1 : 0}
      >
        <div className={typing ? undefined : "hidden"} ref={host} />
        {typing
          ? null
          : rows.map(({ dimmed, from, line }) => (
              <CodeBlockLine
                className={dimmed ? "opacity-45" : undefined}
                data-from={from}
                data-unheard={dimmed ? "" : undefined}
                key={from}
              >
                {line}
              </CodeBlockLine>
            ))}
      </CodeBlockContent>
      <p
        className="min-h-lh shrink-0 truncate px-3 pb-2 font-mono text-destructive text-xs"
        role="status"
      >
        {problem}
      </p>
    </CodeBlock>
  );
}

/** The formats Save writes, as audio.js offers them, each with what it is. */
const SAVE_FORMATS: readonly { format: AudioFileFormat; hint: string }[] = [
  { format: "wav", hint: "Uncompressed" },
  { format: "flac", hint: "Lossless, smaller" },
  { format: "mp3", hint: "Compressed" },
  { format: "ogg", hint: "Compressed, Vorbis" },
  { format: "aiff", hint: "Uncompressed, Apple" },
];

/** A format of Save's menu, checked while it is the one saved in last: pressed, by the pointer or the keys, the sound is saved in it at once. */
function SaveItem({
  checked,
  format,
  hint,
  onSave,
}: (typeof SAVE_FORMATS)[number] & {
  checked: boolean;
  onSave: (format: AudioFileFormat) => void;
}) {
  const save = useCallback(() => onSave(format), [format, onSave]);
  return (
    <DropdownMenuCheckboxItem
      checked={checked}
      closeOnSelect
      onCheckedChange={save}
      value={format}
    >
      {format.toUpperCase()}
      <Hint>{hint}</Hint>
    </DropdownMenuCheckboxItem>
  );
}

/** Save, as audio.js's: the formats, the one saved in last checked; one picked saves the sound in it, under its name. */
function SaveMenu({
  disabled,
  format,
  onSave,
}: {
  disabled: boolean;
  /** The format saved in last. */
  format: AudioFileFormat;
  onSave: (format: AudioFileFormat) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-agent-hidden=""
        disabled={disabled}
        render={<Button className={SQUARE_CLASS} variant="outline" />}
      >
        <GlyphIcon
          aria-hidden="true"
          className="size-4"
          data-icon="inline-start"
          glyph={saveGlyph}
        />
        <span className="@max-2xl/bar:sr-only">Save</span>
        <span className="contents @max-2xl/bar:hidden">
          <MenuCaret />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        aria-label="Save as"
        className="w-60"
        data-agent-hidden=""
      >
        <DropdownMenuGroup>
          {SAVE_FORMATS.map((item) => (
            <SaveItem
              checked={item.format === format}
              key={item.format}
              onSave={onSave}
              {...item}
            />
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The buttons at the end of the bar as items of the transport's ⋯, where the
 * bar has no room for them: Undo and Redo, Before, Save and its formats, the
 * code. Each does what its button does.
 */
function FoldedItems({
  before,
  code,
  format,
  onBefore,
  onCode,
  onSave,
  saveable,
  sound,
}: {
  /** Whether Before is pressed. */
  before: boolean;
  /** Whether the code shows beside the sound. */
  code: boolean;
  format: AudioFileFormat;
  onBefore: () => void;
  onCode: () => void;
  onSave: (format: AudioFileFormat) => void;
  saveable: boolean;
  sound: Sound;
}) {
  const some = useEdited(sound);
  return (
    <>
      <HistoryMenuItems history={sound.document.history} revertable={false} />
      <DropdownMenuGroup>
        <DropdownMenuCheckboxItem
          checked={before}
          closeOnSelect
          disabled={!(some || before)}
          onCheckedChange={onBefore}
        >
          <CompareIcon className="size-4" />
          Before
          <DropdownMenuShortcut>{BEFORE_KEY}</DropdownMenuShortcut>
        </DropdownMenuCheckboxItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger disabled={!saveable}>
            <GlyphIcon
              aria-hidden="true"
              className="size-4"
              glyph={saveGlyph}
            />
            Save
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent aria-label="Save as" className="w-60">
            <DropdownMenuGroup>
              {SAVE_FORMATS.map((item) => (
                <SaveItem
                  checked={item.format === format}
                  key={item.format}
                  onSave={onSave}
                  {...item}
                />
              ))}
            </DropdownMenuGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuCheckboxItem
          checked={code}
          closeOnSelect
          onCheckedChange={onCode}
        >
          <GlyphIcon aria-hidden="true" className="size-4" glyph={codeGlyph} />
          Code
        </DropdownMenuCheckboxItem>
      </DropdownMenuGroup>
    </>
  );
}

/** Each kind's glyph, beside its row in the list of edits. */
const KIND_GLYPHS: Record<EditKind, ComponentType<IconProps>> = {
  Color: SaturateIcon,
  Dynamics: CompressorIcon,
  Effect: EffectIcon,
  Filter: FilterIcon,
  Level: VolumeIcon,
  Repair: RotateCcwIcon,
  Reverb: ReverbIcon,
  Silence: DesilenceIcon,
  Space: SpatialIcon,
  "Time & pitch": PitchTempoIcon,
};

/** An edit's own glyph, where the set has one: the others take their kind's. */
const EDIT_GLYPHS: Readonly<Record<string, ComponentType<IconProps>>> = {
  allpass: PhaseIcon,
  amp: AmpIcon,
  autopan: PanIcon,
  azimuth: PhaseIcon,
  bandpass: BandpassIcon,
  bitcrusher: BitcrusherIcon,
  center: TunerIcon,
  chorus: ChorusIcon,
  codec: EncodeIcon,
  crossfeed: HeadphonesIcon,
  deconstruct: StemsIcon,
  deesser: DeEsserIcon,
  defeedback: DefeedbackIcon,
  delay: DelayIcon,
  denoise: DenoiseIcon,
  deslop: BotIcon,
  dewow: DewowIcon,
  distortion: DistortionIcon,
  dither: PcmConvertIcon,
  dyneq: EqIcon,
  enhance: SparklesIcon,
  eq: PeakingIcon,
  expander: GateIcon,
  fade: FadeIcon,
  flanger: FlangerIcon,
  formant: VoiceIcon,
  gate: GateIcon,
  geq: EqIcon,
  haas: WidthIcon,
  highpass: HighpassIcon,
  highshelf: HighshelfIcon,
  isolate: VocalsIcon,
  leveler: LoudnessIcon,
  limiter: LimiterIcon,
  lofi: CassetteTapeIcon,
  lowpass: LowpassIcon,
  lowshelf: LowshelfIcon,
  microshift: WidthIcon,
  midside: WidthIcon,
  multitap: DelayIcon,
  normalize: NormalizeIcon,
  notch: NotchIcon,
  omlsa: DenoiseIcon,
  pad: InsertTimeIcon,
  pan: PanIcon,
  panner: PanIcon,
  phase: PhaseIcon,
  phaser: PhaserIcon,
  pingpong: DelayIcon,
  pitch: PitchIcon,
  remix: StereoIcon,
  repeat: LoopIcon,
  resample: ResampleIcon,
  reverse: ReverseIcon,
  specsub: DenoiseIcon,
  stretch: StretchIcon,
  tape: CassetteTapeIcon,
  tremolo: TremoloIcon,
  tune: TuneIcon,
  vibrato: LfoIcon,
  vocals: VocalRemoverIcon,
  widener: WidthIcon,
  wiener: DenoiseIcon,
};

/** Each recipe's glyph, none an edit's own. */
const RECIPE_GLYPHS: Readonly<Record<string, ComponentType<IconProps>>> = {
  "AI track, settled": BotIcon,
  "Audiobook chapter": MicIcon,
  "Breaths, clicks, pops": VoiceIcon,
  "De-ess a voice": DeEsserIcon,
  Loop: LoopIcon,
  "Master a song for streaming": LoudnessIcon,
  "Master a song, warm": CassetteTapeIcon,
  "Mastering chain, dither last": MasterIcon,
  "Mix-bus glue": BusIcon,
  "Mono bass": MonoIcon,
  "Pultec low end": LowshelfIcon,
  "Repair a damaged recording": RotateCcwIcon,
  "Restore a vinyl record": VinylRecordIcon,
  Telephone: BandpassIcon,
  "Vocal, 1176 into LA-2A": CompressorIcon,
  "Warm a vocal": SaturateIcon,
};

/** The glyph of a call no list has, by its name: each of the waveform's edits as its menu has it, a gain line drawn. */
const CALL_GLYPHS: Readonly<Record<string, ComponentType<IconProps>>> = {
  copy: CopyIcon,
  crop: CropGlyph,
  crossfade: FadeIcon,
  cut: ScissorsIcon,
  gain: AutomationIcon,
  insert: ClipboardIcon,
  move: ClipIcon,
  paste: ClipboardIcon,
  remove: TrashIcon,
  repair: ProcessIcon,
  spectral: SpectrogramIcon,
  write: ClipboardIcon,
};

/** A step's glyph, before its name in its pill: its edit's, or its kind's, as the list of edits has it; a take's; else its call's, audio.js's process for one of its own. */
function stepGlyph({ face, step }: Pill) {
  if (face.take) {
    return MicIcon;
  }
  if (face.edit) {
    return EDIT_GLYPHS[face.edit.name] ?? KIND_GLYPHS[face.edit.kind];
  }
  return CALL_GLYPHS[step.call.name] ?? ProcessIcon;
}

/** Crop's glyph, as the right-click's menu has it. */
function CropGlyph({ className }: IconProps) {
  return <GlyphIcon aria-hidden="true" className={className} glyph={crop} />;
}

/** What Suggested offers, as audio.js's own editor suggests them for its sound: the silence at its ends cut, its peak at −1 dB, faded in and out, a little longer. */
const SUGGESTED = ["trim(-40)", "normalize(-1)", "fade(1, 1)", "stretch(1.25)"];

/** How many recipes the list shows before More recipes. */
const RECIPES_SHOWN = 3;

/** The key that opens the list of edits. */
const EDIT_KEY = "E";

/** What is selected as the list acts on it: a stretch, not a caret, nor all of the sound. */
const partOf = (
  selection: readonly [number, number] | null,
  duration: number
) =>
  selection &&
  selection[1] - selection[0] > 0.005 &&
  !(selection[0] <= 0.005 && selection[1] >= duration - 0.005)
    ? selection
    : null;

const WORDS = /\s+/;

/** The page's groups, narrowed to the rows holding every word typed in their name, call or values. */
function groupsOf(
  page: string | null,
  typed: string,
  context: ListContext
): ListGroup[] {
  const words = typed.toLowerCase().split(WORDS).filter(Boolean);
  const groups = listedGroups(page, words.length > 0, context);
  if (words.length === 0) {
    return groups;
  }
  return groups
    .map((group) => ({
      ...group,
      rows: group.rows.filter((row) => {
        const text = `${row.label} ${row.id} ${row.values}`.toLowerCase();
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter(({ rows }) => rows.length > 0);
}

/** The list narrows itself as the words are typed: the search field's own filter keeps every row. */
const keepEvery = () => 1;

/** What a row of the list is: an edit, a recipe, or a page of them. */
interface ListRow {
  /** What it does, said under the list while it is lit. */
  about: string;
  /** The values its edit is made with, each a drag's to set where it is a number of a range. */
  args?: readonly (number | string)[];
  disabled?: boolean;
  /** The listed edit it makes. */
  edit?: ListedEdit;
  Icon: ComponentType<IconProps>;
  id: string;
  label: string;
  /** The page a press opens: a kind's edits, or the rest of the recipes. */
  opens?: string;
  /** What a press does to the sound as it is. */
  run?: (now: EditedSound) => void;
  values: string;
}

/** A group of rows, under its head where it has one. */
interface ListGroup {
  head?: string;
  rows: readonly ListRow[];
}

/** What the rows need: the sound as it is, where the caret is, what an edit asks of it, and the waveform's commands over what is selected. */
interface ListContext {
  ask: (edit: AskedEdit) => void;
  /** Where the caret is now: the playhead. */
  caret: () => number;
  commands: WaveformApi;
  now: EditedSound;
  pauses: Audio["pauses"];
}

/** A row of an edit the list offers, at `values`: one that learns says whether there is a selection to learn from. */
function listedRow(
  edit: ListedEdit,
  { ask, now }: ListContext,
  values: readonly (number | string)[] = pressedValues(edit)
): ListRow {
  const learning = Boolean(edit.learns);
  let said = valuesText(edit, values);
  if (learning) {
    said = now.selection ? "from the selection" : `select ${edit.learns} first`;
  }
  return {
    ...(learning ? {} : { args: values, edit }),
    about: edit.about,
    disabled: learning && !now.selection,
    Icon: EDIT_GLYPHS[edit.name] ?? KIND_GLYPHS[edit.kind],
    id: `edit-${edit.name}`,
    label: edit.label,
    run: (sound) => ask(listedEditOf(edit, values, sound)),
    values: said,
  };
}

/** The rows Suggested holds: the edits suggested, at their values. */
function suggestedRows(context: ListContext) {
  return SUGGESTED.flatMap((call) => {
    const asked = readListedCall(call);
    return asked ? [listedRow(asked.edit, context, asked.values)] : [];
  });
}

/** Silence's row of insert: a second of it at the caret. */
const silenceRow = ({ ask }: ListContext): ListRow => ({
  about: "A second of silence at the caret",
  Icon: InsertTimeIcon,
  id: "edit-insert",
  label: "Insert silence",
  run: (now) => ask(silenceAt(1, now)),
  values: "1s",
});

/** A kind's rows: its edits, Silence's insert among them. */
function kindRows(kind: EditKind, context: ListContext) {
  const rows = LISTED_EDITS.filter((edit) => edit.kind === kind).map((edit) =>
    listedRow(edit, context)
  );
  return kind === "Silence" ? [...rows, silenceRow(context)] : rows;
}

/** The recipes for a sound of the channels it has, each its whole chain, its edits counted. */
function recipeRows({ ask, now }: ListContext) {
  return EDIT_RECIPES.filter((recipe) => recipeFits(recipe, now.channels)).map(
    (recipe): ListRow => ({
      about: recipe.about,
      Icon: RECIPE_GLYPHS[recipe.name] ?? ChainIcon,
      id: `recipe-${EDIT_RECIPES.indexOf(recipe)}`,
      label: recipe.name,
      run: (sound) => ask(recipeEditOf(recipe, sound)),
      values: `${recipeCalls(recipe, now.channels).length} edits`,
    })
  );
}

/** The one automatic edit, first of the recipes. */
const autoRow = ({ ask }: ListContext): ListRow => ({
  about: AUTO_EDIT.about,
  Icon: SparklesIcon,
  id: "enhance",
  label: AUTO_EDIT.label,
  run: (now) => ask(autoEditOf(now)),
  values: AUTO_EDIT.values,
});

/**
 * What one does to the stretch selected, Suggested while there is one, as
 * audio.js's list has it: crossfaded across, deleted, silenced, cropped to,
 * faded in or out over its length, reversed; in a pause, its noise learned
 * and taken out everywhere.
 */
function selectionRows(
  range: readonly [number, number],
  context: ListContext
): ListRow[] {
  const { ask, commands, pauses } = context;
  const length = range[1] - range[0];
  const long = formatValue(length, { step: 0.01, unit: "s" });
  const span = `{ at: ${Number(range[0].toFixed(6))}, d: ${Number(length.toFixed(6))} }`;
  const said = formatTime(length, 0.01);
  const pause = pauses.some(
    ([from, to]) => range[0] >= from - 0.03 && range[1] <= to + 0.03
  );
  const denoise = listedEdit("denoise");
  return [
    {
      about:
        "What is before it fades into what is after it, over its length: it goes, no seam",
      Icon: FadeIcon,
      id: "selection-crossfade",
      label: "Crossfade across it",
      run: () => {
        ask({ edge: "in", range, track: null, type: "crossfade" });
        commands.clearSelection();
      },
      values: long,
    },
    {
      about: "Take it out, the gap closed",
      Icon: TrashIcon,
      id: "selection-delete",
      label: "Delete",
      run: () => commands.removeSelection(),
      values: long,
    },
    {
      about: "Mute it, its time kept",
      Icon: MuteIcon,
      id: "selection-silence",
      label: "Silence it",
      run: () =>
        ask({
          calls: [`gain(-Infinity, ${span})`],
          label: `Silenced ${said}`,
          range,
          track: null,
          type: "calls",
        }),
      values: "−∞dB",
    },
    {
      about: "Keep it, drop the rest",
      Icon: CropGlyph,
      id: "selection-crop",
      label: "Crop to it",
      run: () => commands.cropSelection(),
      values: long,
    },
    {
      about: "From silence up to its level, over its length",
      Icon: FadeIcon,
      id: "selection-fade-in",
      label: "Fade in",
      run: () => commands.fade("in", length, "linear"),
      values: long,
    },
    {
      about: "From its level down to silence, over its length",
      Icon: FadeIcon,
      id: "selection-fade-out",
      label: "Fade out",
      run: () => commands.fade("out", length, "linear"),
      values: long,
    },
    {
      about: "Play it backwards",
      Icon: ReverseIcon,
      id: "selection-reverse",
      label: "Reverse",
      run: () =>
        ask({
          calls: [`reverse(${span})`],
          label: `Reversed ${said}`,
          range,
          track: null,
          type: "calls",
        }),
      values: long,
    },
    ...(pause && denoise
      ? [
          {
            ...listedRow(denoise, context),
            about:
              "The noise that plays alone here, learned, taken 12 dB down everywhere",
            id: "selection-denoise",
            label: "Take this noise out everywhere",
            values: "learned here",
          },
        ]
      : []),
  ];
}

/**
 * The groups of a page of the list: with nothing typed, the first page holds
 * Suggested (what one does to the selection, while there is one), Recipes
 * (the automatic edit, three recipes and More recipes), then a row a kind;
 * a kind's page, its edits; More recipes, the rest. Something typed, every
 * edit and every recipe, for the search to find among.
 */
function listedGroups(
  page: string | null,
  typed: boolean,
  context: ListContext
): ListGroup[] {
  const { now } = context;
  const recipes = recipeRows(context);
  if (page === "Recipes") {
    return [{ head: "More recipes", rows: recipes.slice(RECIPES_SHOWN) }];
  }
  const kind = EDIT_KINDS.find((each) => each === page);
  if (kind) {
    return [{ head: kind, rows: kindRows(kind, context) }];
  }
  const suggested = suggestedRows(context);
  if (typed) {
    const named = new Set(suggested.map(({ id }) => id));
    const every = EDIT_KINDS.flatMap((each) => kindRows(each, context));
    return [
      {
        rows: [
          ...(now.selection ? selectionRows(now.selection, context) : []),
          ...suggested,
          ...every.filter(({ id }) => !named.has(id)),
          autoRow(context),
          ...recipes,
        ],
      },
    ];
  }
  return [
    now.selection
      ? {
          head: "For the selection",
          rows: selectionRows(now.selection, context),
        }
      : { head: "Suggested", rows: suggested },
    {
      head: "Recipes",
      rows: [
        autoRow(context),
        ...recipes.slice(0, RECIPES_SHOWN),
        ...(recipes.length > RECIPES_SHOWN
          ? [
              {
                about: `${recipes.length - RECIPES_SHOWN} more, a whole chain each`,
                Icon: ChainIcon,
                id: "recipes",
                label: "More recipes",
                opens: "Recipes",
                values: "",
              },
            ]
          : []),
      ],
    },
    {
      rows: EDIT_KINDS.map((each, index) => ({
        about: `${kindRows(each, context).length} edits`,
        Icon: KIND_GLYPHS[each],
        id: `kind-${index}`,
        label: each,
        opens: each,
        values: "",
      })),
    },
  ];
}

/** A row of the list, its glyph, its name and its values; a page's, a chevron. */
function EditRow({
  along,
  onHold,
  onPress,
  row,
}: {
  /** How far along its range the value held is, 0 to 1, while one is dragged. */
  along?: number;
  onHold: (
    row: ListRow,
    index: number,
    event: PointerEvent<HTMLSpanElement>
  ) => void;
  onPress: (row: ListRow) => void;
  row: ListRow;
}) {
  const { about, args, disabled, edit, Icon, id, label, opens, values } = row;
  const press = useCallback(() => onPress(row), [onPress, row]);
  // Each value apart, a number of a range dragged across to set it.
  const parts =
    edit && args
      ? args.map((value, index) => {
          const setting = edit.settings[index];
          return {
            drags: dragsValue(setting, value),
            hold: (event: PointerEvent<HTMLSpanElement>) =>
              onHold(row, index, event),
            key: setting?.name ?? String(index),
            text: `${formatValue(value, setting)}${index < args.length - 1 ? ", " : ""}`,
          };
        })
      : null;
  return (
    <CommandItem
      className="[&>svg:last-child]:hidden"
      disabled={disabled}
      keywords={[label, values, about]}
      onSelect={press}
      value={id}
    >
      <Icon className="size-4 text-muted-foreground" />
      <span className="truncate">{label}</span>
      <span className="ms-auto flex shrink-0 items-center gap-1 ps-3 text-muted-foreground text-xs tabular-nums">
        {parts ? (
          <span className="whitespace-pre">
            {parts.map((part) => (
              <span
                className={cn(
                  part.drags &&
                    "cursor-ew-resize touch-pan-y hover:text-foreground"
                )}
                data-drags={part.drags ? "" : undefined}
                key={part.key}
                onPointerDown={part.drags ? part.hold : undefined}
              >
                {part.text}
              </span>
            ))}
          </span>
        ) : (
          values
        )}
        {opens ? (
          <GlyphIcon
            aria-hidden="true"
            className="size-3.5"
            glyph={chevronRight}
          />
        ) : null}
      </span>
      {along === undefined ? null : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute start-0 bottom-0 h-0.5 bg-primary"
          style={{ width: `${along * 100}%` }}
        />
      )}
    </CommandItem>
  );
}

/**
 * Edit…, as audio.js's list of edits: pressed (or E), a search over every
 * edit audio.js makes of the sound as it is. With nothing typed, Suggested
 * (or what one does to the selection), then Recipes, each a goal's whole
 * chain, the automatic edit first and More recipes last, then a row a kind
 * (Silence, Level, Filter, Dynamics, Repair, Time & pitch, Effect, Color,
 * Reverb, Space), each opening its edits in the list's place, ← or
 * Backspace back. Typed in, every edit and recipe that holds the words. A
 * row says its values at its end and, lit, what it does under the list;
 * pressed, it is made over what is selected, or all of the sound, one step
 * of undo.
 */
function EditList({
  context,
  onOpenChange,
  open,
}: {
  /** The sound as it is and what acts on it; `null` while there is none. */
  context: ListContext | null;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const [page, setPage] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [lit, setLit] = useState<string | null>(null);
  // The values a drag set, by the edit's name, made by a press on its row; and the row whose value is held, as far along as it is.
  const [set, setSet] = useState<
    Readonly<Record<string, readonly (number | string)[]>>
  >({});
  const [held, setHeld] = useState<{ along: number; row: ListRow } | null>(
    null
  );
  // A page opened or left, its search empty.
  const go = useCallback((next: string | null) => {
    setPage(next);
    setTyped("");
    setLit(null);
  }, []);
  const turn = useCallback(
    (next: boolean) => {
      onOpenChange(next);
      if (!next) {
        go(null);
        setSet({});
        setHeld(null);
      }
    },
    [go, onOpenChange]
  );
  const groups = useMemo(() => {
    if (!context) {
      return [];
    }
    return groupsOf(page, typed, context).map((group) => ({
      ...group,
      rows: group.rows.map((row) => {
        const values = row.edit && set[row.edit.name];
        return row.edit && values ? listedRow(row.edit, context, values) : row;
      }),
    }));
  }, [context, page, set, typed]);
  // The row lit, or the first, which the list lights on its own.
  const litRow = useMemo(() => {
    const shown = groups.flatMap(({ rows }) => rows);
    return shown.find(({ id }) => id === lit) ?? shown[0];
  }, [groups, lit]);
  const press = useCallback(
    (row: ListRow) => {
      if (row.opens) {
        go(row.opens);
        return;
      }
      if (context && row.run) {
        row.run({ ...context.now, caret: context.caret() });
        turn(false);
      }
    },
    [context, go, turn]
  );
  /**
   * A value of a row dragged across, as audio.js's list has it: past 3 px it
   * follows the pointer over its setting's range, 320 px the whole of it, a
   * line at the row's foot as far along. Let go, it stays, nothing made: a
   * press on the row makes the edit with it. Escape puts it back, its
   * release making nothing; the list shut, every value goes back to its own. A press that does not move is
   * the row's.
   */
  const hold = useCallback(
    (row: ListRow, index: number, event: PointerEvent<HTMLSpanElement>) => {
      const { args, edit } = row;
      const param = edit?.settings[index];
      const from = args?.[index];
      if (
        !(context && edit && args && param && typeof from === "number") ||
        event.button !== 0 ||
        !event.isPrimary
      ) {
        return;
      }
      const value = event.currentTarget;
      const { clientX: x0, pointerId: id } = event;
      const start = placeOf(param, from);
      let moved = false;
      // Escape puts the value back, and the release after it makes nothing.
      let cancelled = false;
      let last: readonly (number | string)[] | null = null;
      const listeners: [string, (each: Event) => void][] = [];
      const end = (keep: boolean) => {
        for (const [type, listener] of listeners) {
          removeEventListener(type, listener, true);
        }
        setHeld(null);
        if (!moved) {
          return;
        }
        // The click the drag ends with is the drag's: it makes nothing.
        const stop = (click: Event) => {
          click.preventDefault();
          click.stopImmediatePropagation();
        };
        addEventListener("click", stop, { capture: true, once: true });
        setTimeout(() => removeEventListener("click", stop, true));
        const kept = last;
        if (keep && kept) {
          setSet((all) => ({ ...all, [edit.name]: kept }));
        }
      };
      const ours = (each: Event) =>
        (each as globalThis.PointerEvent).pointerId === id;
      listeners.push(
        [
          "pointermove",
          (each) => {
            const dx = (each as globalThis.PointerEvent).clientX - x0;
            if (!ours(each) || cancelled || (!moved && Math.abs(dx) < 3)) {
              return;
            }
            if (!moved) {
              moved = true;
              value.setPointerCapture(id);
            }
            const along = Math.min(1, Math.max(0, start + dx / 320));
            const values = args.map((was, at) =>
              at === index ? valueAt(param, along) : was
            );
            last = values;
            setHeld({ along, row: listedRow(edit, context, values) });
          },
        ],
        ["pointerup", (each) => ours(each) && end(true)],
        ["pointercancel", (each) => ours(each) && end(false)],
        [
          "keydown",
          (each) => {
            if (
              (each as KeyboardEvent).key === "Escape" &&
              moved &&
              !cancelled
            ) {
              each.preventDefault();
              each.stopImmediatePropagation();
              cancelled = true;
              last = null;
              setHeld(null);
            }
          },
        ],
        ["blur", (each) => each.target === window && end(false)]
      );
      for (const [type, listener] of listeners) {
        addEventListener(type, listener, true);
      }
    },
    [context]
  );
  const input = useCallback(({ target }: FormEvent) => {
    setTyped((target as HTMLInputElement).value);
    setLit(null);
  }, []);
  // On a page: ←, Backspace or Escape in an empty search, back to the first; → on a row that opens a page opens it.
  const key = useCallback(
    (event: KeyEvent<HTMLDivElement>) => {
      const empty = typed === "";
      const back =
        page !== null &&
        empty &&
        (event.key === "ArrowLeft" ||
          event.key === "Backspace" ||
          event.key === "Escape");
      if (back) {
        event.preventDefault();
        event.stopPropagation();
        go(null);
        return;
      }
      if (event.key === "ArrowRight" && empty && litRow?.opens) {
        event.preventDefault();
        go(litRow.opens);
      }
    },
    [go, litRow, page, typed]
  );
  const back = useCallback(() => go(null), [go]);
  return (
    <Popover onOpenChange={turn} open={open}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              data-agent-hidden=""
              disabled={!context}
              render={<Button className={SQUARE_CLASS} variant="outline" />}
            />
          }
        >
          <ProcessIcon className="size-4" data-icon="inline-start" />
          <span className="@max-2xl/bar:sr-only">Edit…</span>
        </TooltipTrigger>
        <TooltipContent>
          Find an edit
          <Kbd>{EDIT_KEY}</Kbd>
        </TooltipContent>
      </Tooltip>
      <PopoverContent
        align="start"
        aria-label="Edits"
        className="w-90 gap-0 p-0"
        data-agent-hidden=""
      >
        {/* A page is a list of its own, its search empty. */}
        <Command
          className="rounded-none"
          filter={keepEvery}
          key={page ?? ""}
          onInput={input}
          onKeyDown={key}
          onValueChange={setLit}
        >
          <CommandInput autoFocus placeholder="Find an edit" />
          {page ? (
            <Button
              className="mx-1 mt-1 justify-start text-muted-foreground"
              onClick={back}
              size="sm"
              variant="ghost"
            >
              <GlyphIcon
                aria-hidden="true"
                className="size-4"
                data-icon="inline-start"
                glyph={chevronLeft}
              />
              {page === "Recipes" ? "Recipes" : "Edits"}
            </Button>
          ) : null}
          <CommandList className="max-h-96">
            {groups.map((group, index) => (
              <Fragment key={group.head ?? index}>
                {index ? <CommandSeparator /> : null}
                <CommandGroup heading={group.head}>
                  {group.rows.map((row) => (
                    <EditRow
                      along={held?.row.id === row.id ? held.along : undefined}
                      key={row.id}
                      onHold={hold}
                      onPress={press}
                      row={held?.row.id === row.id ? held.row : row}
                    />
                  ))}
                </CommandGroup>
              </Fragment>
            ))}
          </CommandList>
          {groups.length === 0 ? (
            <CommandEmpty>No edit found</CommandEmpty>
          ) : null}
          {litRow ? (
            <p className="min-h-8 truncate border-t px-3 py-2 text-muted-foreground text-xs">
              {litRow.about}
            </p>
          ) : null}
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** Each view's glyph, in the view's menu and on its button. */
const VIEW_GLYPHS: Record<string, ComponentType<IconProps>> = {
  notes: PianoRollIcon,
  spectrogram: SpectrogramIcon,
  wave: WaveareaIcon,
};

/** The view, as the status bar's last button: its glyph, the views a press away. */
function ViewMenu({ parameter }: { parameter: Parameter }) {
  const { options, segmented } = useChoice(parameter);
  const current = options.find(
    (option) => String(option.value) === segmented.value
  );
  const Glyph = VIEW_GLYPHS[segmented.value] ?? WaveareaIcon;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`View: ${current?.label ?? ""}`}
        data-agent-hidden=""
        render={<Button size="icon-xs" variant="ghost" />}
      >
        <Glyph className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        aria-label="View"
        className="w-44"
        data-agent-hidden=""
      >
        <DropdownMenuRadioGroup
          onValueChange={segmented.onValueChange}
          value={segmented.value}
        >
          {options.map((option) => {
            const Option = VIEW_GLYPHS[String(option.value)] ?? WaveareaIcon;
            return (
              <DropdownMenuRadioItem
                closeOnSelect
                key={String(option.value)}
                value={String(option.value)}
              >
                <Option className="size-4" />
                {option.label}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A level in dB as audio.js writes it: to a tenth, with a true minus sign. */
const levelOf = (db: number) =>
  Number.isFinite(db) ? `${db < 0 ? "−" : ""}${Math.abs(db).toFixed(1)}` : "−∞";

/** A change in dB, its sign always written: +1.2dB, −3.0dB. */
const changeOf = (db: number) => `${db > 0 ? "+" : ""}${levelOf(db)}dB`;

/** A sample rate as audio.js writes it: 44.1kHz. */
const rateOf = (hz: number) => `${Number((hz / 1000).toFixed(3))}kHz`;

/** A size in memory: 1.4MB, 320KB. */
const bytesOf = (bytes: number) =>
  bytes >= 1e6
    ? `${(bytes / 1e6).toFixed(1)}MB`
    : `${Math.max(1, Math.round(bytes / 1e3))}KB`;

/** The layouts by their count of channels: a name, and what they are. */
const LAYOUTS: Record<number, { name: string; text: string }> = {
  1: { name: "mono", text: "One channel, sides summed" },
  2: { name: "stereo", text: "Left and right" },
  6: { name: "5.1", text: "Surround with LFE" },
  8: { name: "7.1", text: "Surround, sides and back" },
};

/** The channels of a surround sound by their place. */
const SURROUND_NAMES: Record<number, readonly string[]> = {
  6: ["L", "R", "C", "LFE", "Ls", "Rs"],
  8: ["L", "R", "C", "LFE", "Lb", "Rb", "Ls", "Rs"],
};

/** A row of facts, as a status bar's hint tables them: what, its value, what it means. */
type FactRow = readonly [name: string, value: string, about: string];

/** The facts of a value of the status bar, pointed at: a row each. */
function Facts({ rows }: { rows: readonly FactRow[] }) {
  return (
    <table className="-my-0.5 border-separate border-spacing-x-2 border-spacing-y-0.5">
      <tbody>
        {rows.map(([name, value, about]) => (
          <tr key={name}>
            <th className="text-start font-normal opacity-70" scope="row">
              {name}
            </th>
            <td className="whitespace-nowrap font-mono tabular-nums">
              {value}
            </td>
            <td className="opacity-70">{about}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The one tooltip of the status bar's values, each of them a trigger of it with its facts. */
type FactTips = TooltipController<readonly FactRow[]>;

/** The tooltip's content: the facts of the value pointed at, its trigger's payload. */
function factsOf(
  props: Record<string, unknown>,
  { payload }: TooltipContentState
) {
  return (
    <div {...props}>
      <Facts rows={(payload as readonly FactRow[] | undefined) ?? []} />
      {props.children as ReactNode}
    </div>
  );
}

/**
 * The status bar's tooltip, as audio.js's hint: once the pointer rests on a
 * value, its facts; moved on to another value, the same tooltip shows that
 * one's at once, never closing in between.
 */
function FactsTooltip({ tips }: { tips: FactTips }) {
  return (
    <Tooltip closeDelay={150} controller={tips} delay={600}>
      <TooltipContent
        className="max-w-none data-instant:animate-none"
        render={factsOf}
        side="top"
      />
    </Tooltip>
  );
}

/**
 * A value of the status bar, as audio.js's: pointed at, its facts in the
 * bar's tooltip; pressed, the menu of what changes it.
 */
function Fact({
  children,
  facts,
  label,
  menu,
  tips,
  trigger,
}: {
  children: string;
  facts: readonly FactRow[];
  /** What it is, before its value, in its name. */
  label: string;
  menu: ReactNode;
  tips: FactTips;
  trigger?: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <DropdownMenu>
      <TooltipTrigger
        controller={tips}
        payload={facts}
        render={
          <DropdownMenuTrigger
            aria-label={`${label}: ${children}`}
            data-agent-hidden=""
            ref={trigger}
            render={
              <Button
                className="px-1.5 font-mono font-normal text-muted-foreground normal-case tabular-nums tracking-normal"
                size="xs"
                variant="ghost"
              />
            }
          >
            {children}
          </DropdownMenuTrigger>
        }
      />
      {menu}
    </DropdownMenu>
  );
}

/** What the level reads, as its menu offers it. */
const READS = [
  { key: "peak", label: "Peak" },
  { key: "rms", label: "RMS" },
  { key: "loudness", label: "Loudness" },
] as const;

type Reads = (typeof READS)[number]["key"];

/** Each reading as the bar writes it. */
const readingOf = (readings: SoundReadings, reads: Reads) =>
  ({
    loudness: `${levelOf(readings.loudness)}LUFS`,
    peak: `${levelOf(readings.peak)}dBFS`,
    rms: `${levelOf(readings.rms)}dBFS`,
  })[reads];

/** The level, as audio.js's: the measure chosen from its menu, every level pointed at. */
function LevelFact({
  readings,
  tips,
}: {
  readings: SoundReadings;
  tips: FactTips;
}) {
  const [reads, setReads] = useState<Reads>("loudness");
  const pick = useCallback((value: string) => setReads(value as Reads), []);
  const facts: readonly FactRow[] = [
    [
      "Peak",
      `${levelOf(readings.peak)}dBFS`,
      `at ${formatTime(readings.peakAt, 0.001)}`,
    ],
    [
      "True peak",
      readings.truePeak === null ? "…" : `${levelOf(readings.truePeak)}dBTP`,
      "between the samples",
    ],
    ["RMS", `${levelOf(readings.rms)}dBFS`, "its mean level"],
    [
      "Crest",
      Number.isFinite(readings.crest) ? `${readings.crest.toFixed(1)}dB` : "–",
      "the peak over the RMS",
    ],
    ["Loudness", `${levelOf(readings.loudness)}LUFS`, "integrated, BS.1770"],
  ];
  return (
    <Fact
      facts={facts}
      label="Level"
      menu={
        <DropdownMenuContent
          align="start"
          aria-label="The level reads"
          className="w-56"
          data-agent-hidden=""
          side="top"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel>Reads</DropdownMenuLabel>
            <DropdownMenuRadioGroup onValueChange={pick} value={reads}>
              {READS.map(({ key, label }) => (
                <DropdownMenuRadioItem closeOnSelect key={key} value={key}>
                  {label}
                  <Hint>{readingOf(readings, key)}</Hint>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      }
      tips={tips}
    >
      {readingOf(readings, reads)}
    </Fact>
  );
}

/** The rates a sound resamples to, as audio.js offers them, each with what it is for. */
const RATES: readonly (readonly [hz: number, text: string])[] = [
  [8000, "Telephone, walkie-talkie"],
  [11_025, "Low-quality PCM"],
  [16_000, "VoIP, wideband speech"],
  [22_050, "Low-quality MPEG"],
  [44_100, "Audio CD, MP3"],
  [48_000, "Video, professional audio"],
  [88_200, "Pro recording for CD"],
  [96_000, "DVD-Audio, Blu-ray"],
  [176_400, "HDCD, CD production"],
  [192_000, "Pro video, Blu-ray"],
  [352_800, "DXD, SACD editing"],
  [384_000, "Highest in common software"],
];

/** The rates audio.js resamples to, in Hz. */
const RATE_RANGE = { max: 768_000, min: 1000 } as const;

/** The rate, as audio.js's: what it holds pointed at; pressed, the rates to resample to, or one written in. */
function RateFact({
  channels,
  duration,
  onResample,
  rate,
  tips,
}: {
  channels: number;
  duration: number;
  onResample: (hz: number) => void;
  rate: number;
  tips: FactTips;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [writing, setWriting] = useState(false);
  const [written, setWritten] = useState("");
  const pick = useCallback(
    (value: string) => onResample(Number(value)),
    [onResample]
  );
  // Once the menu has closed and given the focus back.
  const write = useCallback(
    () =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => setWriting(true))
      ),
    []
  );
  const typed = useCallback(
    ({ currentTarget }: ChangeEvent<HTMLInputElement>) =>
      setWritten(currentTarget.value),
    []
  );
  const resample = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      setWriting(false);
      onResample(Number(written));
    },
    [onResample, written]
  );
  const back = useCallback(() => trigger.current, []);
  const khz = (hz: number) => `${Number((hz / 1000).toFixed(1))}kHz`;
  const facts: readonly FactRow[] = [
    ["Rate", rateOf(rate), "samples a second"],
    ["Holds", `up to ${khz(rate / 2)}`, "half its rate"],
    [
      "In memory",
      bytesOf(duration * rate * channels * 4),
      "32-bit float, as edited",
    ],
  ];
  return (
    <>
      <Fact
        facts={facts}
        label="Rate"
        menu={
          <DropdownMenuContent
            align="end"
            aria-label="Resample to"
            className="w-72"
            data-agent-hidden=""
            side="top"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel>Resample to</DropdownMenuLabel>
              <DropdownMenuRadioGroup onValueChange={pick} value={String(rate)}>
                {RATES.map(([hz, text]) => (
                  <DropdownMenuRadioItem
                    closeOnSelect
                    key={hz}
                    value={String(hz)}
                  >
                    {rateOf(hz)}
                    <Hint>{text}</Hint>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={write}>
                Another rate…
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        }
        tips={tips}
        trigger={trigger}
      >
        {rateOf(rate)}
      </Fact>
      <Popover onOpenChange={setWriting} open={writing}>
        <PopoverContent
          align="end"
          anchor={trigger.current ?? undefined}
          aria-label="Another rate"
          className="w-64"
          data-agent-hidden=""
          finalFocus={back}
          side="top"
        >
          <form className="flex items-center gap-2" onSubmit={resample}>
            <InputGroup>
              <InputGroupInput
                aria-label="Another rate, in Hz"
                inputMode="numeric"
                max={RATE_RANGE.max}
                min={RATE_RANGE.min}
                onChange={typed}
                placeholder={String(rate)}
                required
                step={1}
                type="number"
                value={written}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>Hz</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            <Button type="submit" variant="outline">
              Resample
            </Button>
          </form>
        </PopoverContent>
      </Popover>
    </>
  );
}

/** A mix of the channels, as the channels' menu offers it. */
interface Mix {
  channels: number | readonly (number | null)[];
  label: string;
  text: string;
}

/** The sound in the centre of a surround layout of `count` channels, the others silent. */
const centred = (count: number) =>
  Array.from({ length: count }, (_, channel) => (channel === 2 ? 0 : null));

/**
 * What a sound of `count` channels mixes to, as audio.js's channels menu
 * offers it: fewer, each way to get there (mixed down, or some kept), then
 * more. Stereo spread round to surround is audio.js's `surround()`, an op
 * of its registry: not offered.
 */
function mixesOf(count: number): readonly Mix[] {
  const fewer: Mix[] = [];
  if (count > 1) {
    fewer.push({
      channels: 1,
      label: "Mono",
      text:
        count === 2
          ? "Left and right averaged"
          : "All of them mixed down (ITU)",
    });
  }
  if (count === 2) {
    fewer.push(
      {
        channels: [0],
        label: "Mono, the left alone",
        text: "The right dropped",
      },
      {
        channels: [1],
        label: "Mono, the right alone",
        text: "The left dropped",
      }
    );
  }
  if (count > 2) {
    fewer.push(
      {
        channels: 2,
        label: "Stereo",
        text: "Mixed down: the centre and surrounds into the sides (ITU)",
      },
      {
        channels: [0, 1],
        label: "Stereo, the fronts alone",
        text: "Left and right kept, the rest dropped",
      }
    );
  }
  if (count === 8) {
    fewer.push(
      {
        channels: 6,
        label: "5.1",
        text: "Mixed down: each back into its side",
      },
      {
        channels: [0, 1, 2, 3, 6, 7],
        label: "5.1, the backs dropped",
        text: "The sides kept as the surrounds",
      }
    );
  }
  if (count === 1) {
    return [
      { channels: 2, label: "Stereo", text: "The sound in the centre" },
      { channels: centred(6), label: "5.1", text: "The sound in the centre" },
      { channels: centred(8), label: "7.1", text: "The sound in the centre" },
    ];
  }
  if (count === 6) {
    fewer.push({
      channels: [0, 1, 2, 3, 4, 5, 4, 5],
      label: "7.1",
      text: "Spread round, as a matrix upmix does",
    });
  }
  return fewer;
}

/** A change of the channels, as an item of their menu. */
function MixItem({
  change,
  label,
  onChange,
  text,
}: {
  change: SoundChange;
  label: string;
  onChange: (change: SoundChange, label: string) => void;
  text: string;
}) {
  const run = useCallback(
    () => onChange(change, label),
    [change, label, onChange]
  );
  return (
    <DropdownMenuItem onSelect={run}>
      {label}
      <Hint>{text}</Hint>
    </DropdownMenuItem>
  );
}

/** A side's polarity, flipped by an item of the channels' menu: checked while it is. */
function FlipItem({
  channel,
  flipped,
  onChange,
}: {
  channel: number;
  flipped: boolean;
  onChange: (change: SoundChange, label: string) => void;
}) {
  const side = channel === 0 ? "left" : "right";
  const run = useCallback(
    () =>
      onChange(
        { channel, type: "phase" },
        `The ${side}'s polarity ${flipped ? "flipped back" : "flipped"}`
      ),
    [channel, flipped, onChange, side]
  );
  return (
    <DropdownMenuCheckboxItem
      checked={flipped}
      closeOnSelect
      onCheckedChange={run}
    >
      {`Flip the ${side}'s polarity`}
      <Hint>
        {flipped ? "Flipped: again, as it was" : "Its samples negated"}
      </Hint>
    </DropdownMenuCheckboxItem>
  );
}

/** What alike reads as, in words. */
const alikeOf = (correlation: number) => {
  if (correlation > 0.9) {
    return "nearly one sound twice";
  }
  if (correlation > 0.3) {
    return "mostly alike, some width";
  }
  return correlation > -0.2 ? "wide, apart" : "one inverted? its menu flips it";
};

/** The channels, as audio.js's: how they sound together pointed at; pressed, what they mix to. */
function ChannelsFact({
  document,
  onChange,
  readings,
  tips,
}: {
  /** The script, whose steps say which channels are flipped. */
  document: Sound["document"];
  onChange: (change: SoundChange, label: string) => void;
  readings: SoundReadings;
  tips: FactTips;
}) {
  const steps = useSyncExternalStore(
    document.subscribe,
    document.steps,
    document.steps
  );
  const count = readings.levels.length;
  const layout = LAYOUTS[count];
  const facts: FactRow[] = [
    ["Channels", layout?.name ?? String(count), layout?.text ?? ""],
  ];
  if (readings.correlation !== null && readings.balance !== null) {
    const { balance, correlation, summed } = readings;
    facts.push(
      [
        "Alike",
        `${correlation < 0 ? "−" : "+"}${Math.abs(correlation).toFixed(2)}`,
        alikeOf(correlation),
      ],
      [
        "Balance",
        Math.abs(balance) < 0.5
          ? "centred"
          : `${balance > 0 ? "left" : "right"} ${Math.abs(balance).toFixed(1)}dB`,
        "the louder side",
      ],
      ["To mono", changeOf(summed ?? 0), "summed, how much quieter"]
    );
  } else if (count > 2) {
    facts.push(
      ...readings.levels.map(
        (level, channel): FactRow => [
          SURROUND_NAMES[count]?.[channel] ?? String(channel + 1),
          Number.isFinite(level) ? `${levelOf(level)}dBFS` : "silent",
          "its level",
        ]
      )
    );
  }
  const remix = useCallback(
    (change: SoundChange, label: string) =>
      onChange(
        change,
        `Mixed to ${label.charAt(0).toLowerCase()}${label.slice(1)}`
      ),
    [onChange]
  );
  return (
    <Fact
      facts={facts}
      label="Channels"
      menu={
        <DropdownMenuContent
          align="end"
          aria-label="Mix to"
          className="w-96"
          data-agent-hidden=""
          side="top"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel>Mix to</DropdownMenuLabel>
            {mixesOf(count).map(({ channels, label, text }) => (
              <MixItem
                change={{ channels, type: "remix" }}
                key={label}
                label={label}
                onChange={remix}
                text={text}
              />
            ))}
          </DropdownMenuGroup>
          {count === 2 ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>Left and right</DropdownMenuLabel>
                <MixItem
                  change={{ channels: [1, 0], type: "remix" }}
                  label="Swap them"
                  onChange={onChange}
                  text="The left the right"
                />
                <FlipItem
                  channel={0}
                  flipped={flippedIn(steps, 0)}
                  onChange={onChange}
                />
                <FlipItem
                  channel={1}
                  flipped={flippedIn(steps, 1)}
                  onChange={onChange}
                />
              </DropdownMenuGroup>
            </>
          ) : null}
        </DropdownMenuContent>
      }
      tips={tips}
    >
      {layout?.name ?? `${count} ch`}
    </Fact>
  );
}

/**
 * The status bar under the sound, as audio.js's: at the left its level, or
 * in its place what was done or went wrong; at the right what the sound is,
 * its rate and its channels, then the view. Each value is a popup: pointed
 * at, its facts; pressed, what changes it, each change a step of the script.
 */
function StatusBar({
  audio,
  notice,
  sound,
  view,
}: {
  audio: Audio | null;
  notice: string | null;
  sound: Sound | null;
  view: Parameter;
}) {
  const [readings, setReadings] = useState<SoundReadings | null>(null);
  const making = useLongMaking(sound);
  const said = making ? "Making the sound" : notice;
  const tips = useMemo(() => createTooltipController<readonly FactRow[]>(), []);
  const rate = audio?.duration
    ? Math.round((audio.channels[0]?.length ?? 0) / audio.duration)
    : 0;
  // As the engine measured the sound as it made it, at once; its true peak read a part at a time, the page never waiting on it. A sound it did not make is read whole, once it is drawn.
  useEffect(() => {
    setReadings(null);
    if (!(audio && rate)) {
      return;
    }
    const { channels, levels } = audio;
    let live = true;
    if (levels) {
      setReadings(readingsFromLevels(levels, null));
      measureTruePeak(channels, rate, () => live)
        .then((truePeak) => {
          if (live && truePeak !== null) {
            setReadings(readingsFromLevels(levels, truePeak));
          }
        })
        .catch(() => undefined);
    }
    const timer = levels
      ? undefined
      : setTimeout(() => setReadings(readingsOf(channels, rate)));
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [audio, rate]);
  const change = useCallback(
    (next: SoundChange, label: string) => {
      if (audio) {
        sound?.ask(
          {
            change: next,
            label,
            range: [0, audio.duration],
            track: null,
            type: "whole",
          },
          "programmatic"
        );
      }
    },
    [audio, sound]
  );
  const resample = useCallback(
    (hz: number) => {
      if (hz >= RATE_RANGE.min && hz <= RATE_RANGE.max && hz !== rate) {
        change({ rate: hz, type: "resample" }, `Resampled to ${rateOf(hz)}`);
      }
    },
    [change, rate]
  );
  return (
    <div className="flex h-8 shrink-0 items-center gap-2 border-t px-1.5 text-muted-foreground text-xs">
      <div className="flex min-w-0 flex-1 items-center">
        {readings && !said ? (
          <LevelFact readings={readings} tips={tips} />
        ) : null}
        <p className="min-w-0 truncate px-1.5 font-mono" role="status">
          {said ?? ""}
        </p>
        {making && sound ? <MakingFact sound={sound} /> : null}
      </div>
      {audio && sound ? (
        <RateFact
          channels={audio.channels.length}
          duration={audio.duration}
          onResample={resample}
          rate={rate}
          tips={tips}
        />
      ) : null}
      {readings && sound ? (
        <ChannelsFact
          document={sound.document}
          onChange={change}
          readings={readings}
          tips={tips}
        />
      ) : null}
      <ViewMenu parameter={view} />
      <FactsTooltip tips={tips} />
    </div>
  );
}

/** The time under the pointer, as the window shows it: none beside the sound. */
function timeAt(event: MouseEvent, visible: WaveformWindow) {
  const control = event.currentTarget.querySelector(
    '[data-slot="waveform-control"]'
  );
  if (!control) {
    return null;
  }
  const box = control.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right) {
    return null;
  }
  const [from, to] = visible;
  return from + ((event.clientX - box.left) / box.width) * (to - from);
}

/** The pause under the pointer, as the window shows it: none while a button is held or past the sound, and no measure with no pause to find. */
function pauseAt(
  event: PointerEvent,
  visible: WaveformWindow,
  pauses: Audio["pauses"]
) {
  if (!pauses?.length || event.buttons !== 0) {
    return null;
  }
  const at = timeAt(event, visible);
  return at === null
    ? null
    : (pauses.find(([start, end]) => at >= start && at <= end) ?? null);
}

/** audio.js's processes a right-click offers over a stretch, each named as it does, with its glyph. */
const PROCESS_ITEMS: readonly {
  Icon: ComponentType<IconProps>;
  label: string;
  process: SoundProcess;
}[] = [
  { Icon: NormalizeIcon, label: "Normalize", process: "normalize" },
  { Icon: DenoiseIcon, label: "Remove the clicks here", process: "declick" },
  { Icon: ProcessIcon, label: "Rebuild from around it", process: "repair" },
];

/**
 * What a right-click on the sound offers, each item with its key: over a
 * stretch, the waveform's edits of it and audio.js's processes; at the caret,
 * a paste and a marker. It renders only while open, so it reads the system
 * then.
 */
function EditItems({
  clip,
  commands,
  markers,
  onProcess,
  onRefused,
  selection,
}: {
  /** Whether something was copied, to paste. */
  clip: boolean;
  commands: WaveformApi;
  /** Whether there are markers to put. */
  markers: boolean;
  onProcess: (process: SoundProcess) => void;
  /** A command the waveform refused, such as a crop of several ranges, with why. */
  onRefused: (why: string) => void;
  selection: readonly [number, number] | null;
}) {
  const run = (command: () => unknown) => () => {
    try {
      command();
    } catch (error) {
      onRefused(error instanceof Error ? error.message : String(error));
    }
  };
  const paste = (
    <ContextMenuItem disabled={!clip} onSelect={run(() => commands.paste())}>
      <ClipboardIcon className="size-4" />
      Paste
      <ContextMenuShortcut>
        {formatShortcut(waveformShortcuts.paste)}
      </ContextMenuShortcut>
    </ContextMenuItem>
  );
  if (!selection) {
    return (
      <>
        {paste}
        <ContextMenuItem
          disabled={!markers}
          onSelect={run(() => commands.addMarker())}
        >
          <LocatorIcon className="size-4" />
          Add a marker
          <ContextMenuShortcut>
            {formatShortcut(waveformShortcuts.mark)}
          </ContextMenuShortcut>
        </ContextMenuItem>
      </>
    );
  }
  return (
    <>
      <ContextMenuItem onSelect={run(() => commands.cutSelection())}>
        <ScissorsIcon className="size-4" />
        Cut
        <ContextMenuShortcut>
          {formatShortcut(waveformShortcuts.cut)}
        </ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onSelect={run(() => commands.copySelection())}>
        <CopyIcon className="size-4" />
        Copy
        <ContextMenuShortcut>
          {formatShortcut(waveformShortcuts.copy)}
        </ContextMenuShortcut>
      </ContextMenuItem>
      {paste}
      <ContextMenuItem onSelect={run(() => commands.removeSelection())}>
        <TrashIcon className="size-4" />
        Delete
        <ContextMenuShortcut>{formatShortcut("Backspace")}</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onSelect={run(() => commands.cropSelection())}>
        <GlyphIcon className="size-4" glyph={crop} />
        Crop
        <ContextMenuShortcut>
          {formatShortcut(waveformShortcuts.crop)}
        </ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem
        disabled={!markers}
        onSelect={run(() => commands.addMarker())}
      >
        <LocatorIcon className="size-4" />
        Mark it
        <ContextMenuShortcut>
          {formatShortcut(waveformShortcuts.mark)}
        </ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuSeparator />
      {PROCESS_ITEMS.map(({ Icon, label, process }) => (
        <ContextMenuItem key={process} onSelect={run(() => onProcess(process))}>
          <Icon className="size-4" />
          {label}
        </ContextMenuItem>
      ))}
    </>
  );
}

/** The shape of the sound, as its samples draw it, with the playhead the player moves, a press that seeks, the loop over it while it is on, and the pause under the pointer with its length. */
function Picture({
  apart,
  audio: made,
  loop,
  markers,
  commands,
  onApartChange,
  onNotice,
  onSelectionChange,
  selection,
  sound,
  view,
  onViewChange,
}: {
  /** Whether a wave's channels are in a row each, rather than over each other in one. */
  apart: boolean;
  audio: Audio;
  /** The waveform's commands, which the right-click's menu and the list of edits call, as their keys do. */
  commands: ReturnType<typeof createController<WaveformApi>>;
  loop: LoopStore;
  /** Whether there are markers to put. */
  markers: boolean;
  /** The wave's channels go apart or together: an agent asked it. */
  onApartChange: (apart: boolean) => void;
  /** Something to say beside the transport, such as an edit refused. */
  onNotice: (notice: string) => void;
  /** Another stretch is selected, or none. */
  onSelectionChange: (selection: readonly [number, number] | null) => void;
  /** The stretch selected; `null` for none. */
  selection: readonly [number, number] | null;
  /** The waveform shows something else: an agent asked it. */
  onViewChange: (view: WaveformViewKind) => void;
  sound: Sound;
  view: WaveformViewKind;
}) {
  const {
    ask,
    audition,
    copied,
    cues,
    editTrack,
    guides,
    mark,
    markers: placed,
    player,
    recorder,
    scrub,
    settings,
  } = sound;
  const tracksSet = useSyncExternalStore(
    settings.subscribe,
    settings.get,
    settings.get
  );
  const recording = useSyncExternalStore(
    recorder.subscribe,
    recorder.get,
    recorder.get
  );
  const places = useSyncExternalStore(placed.subscribe, placed.get, placed.get);
  const hand = useSyncExternalStore(cues.subscribe, cues.get, cues.get);
  const audio = useMemo(() => withCues(made, hand), [made, hand]);
  const found = notesIn(audio, view);
  const marks = useSyncExternalStore(guides.subscribe, guides.get, guides.get);
  const edit = useCallback<
    NonNullable<ComponentProps<typeof Waveform>["onEdit"]>
  >(
    (next, details) => {
      const done = ask(next, details.source);
      if (!done.ok) {
        details.cancel();
        onNotice(done.error);
      }
    },
    [ask, onNotice]
  );
  const markAt = useCallback<
    NonNullable<ComponentProps<typeof Waveform>["onMarkersChange"]>
  >(
    (next, details) => {
      const done = mark(next, details);
      if (!done.ok) {
        details.cancel();
        onNotice(done.error);
      }
    },
    [mark, onNotice]
  );
  const held = useSyncExternalStore(loop.subscribe, loop.get, loop.get);
  const move = useCallback(
    (value: readonly [number, number]) => {
      loop.set({
        ...loop.get(),
        end: beatsOf(value[1]),
        start: beatsOf(value[0]),
      });
    },
    [loop]
  );
  // The rest of the wave's look is the agent's to change: its channels are the setting's.
  const [look, setLook] = useState<Partial<WaveformWaveLook>>({});
  const waveLook = useMemo(
    () => ({ ...look, lanes: apart ? ("split" as const) : ("one" as const) }),
    [apart, look]
  );
  const turnLook = useCallback(
    (next: WaveformWaveLook) => {
      setLook(next);
      if ((next.lanes === "split") !== apart) {
        onApartChange(next.lanes === "split");
      }
    },
    [apart, onApartChange]
  );
  const source = useMemo(() => positionOf(player), [player]);
  const seek = useCallback(
    (value: number) => {
      player.time = value;
    },
    [player]
  );
  const [visible, setVisible] = useState<WaveformWindow | null>(null);
  const [pause, setPause] = useState<readonly [number, number] | null>(null);
  const hover = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const under = pauseAt(
        event,
        visible ?? [0, audio.duration],
        audio.pauses
      );
      setPause((now) => (now?.[0] === under?.[0] ? now : under));
    },
    [audio, visible]
  );
  const away = useCallback(() => setPause(null), []);
  const [clip, setClip] = useState(false);
  const copy = useCallback(
    (next: WaveformClip | null) => {
      copied(next);
      setClip(next !== null);
    },
    [copied]
  );
  // A right-click outside what is selected puts the caret there first, as a press does.
  const point = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const on = (event.target as Element).closest(
        '[data-slot="waveform-control"]'
      );
      const at = on ? timeAt(event, visible ?? [0, audio.duration]) : null;
      if (
        at !== null &&
        !(selection && at >= selection[0] && at <= selection[1])
      ) {
        commands.select([at, at]);
        commands.setValue(at);
      }
    },
    [audio.duration, commands, selection, visible]
  );
  const process = useCallback(
    (name: SoundProcess) => {
      if (selection) {
        const done = ask(
          { process: name, range: selection, track: null, type: "process" },
          "programmatic"
        );
        if (!done.ok) {
          onNotice(done.error);
        }
      }
    },
    [ask, onNotice, selection]
  );
  // The channels in one row are inked in the theme's own colours, the first over the second; the playhead is its line alone, with no thumb; the caret shows where the keys are, with no ring around the sound. The sound fills the height it is given, and half its width where nothing gives one, in every view; a line at its left, as the level ruler has one at its right, frames it zoomed in or not.
  return (
    <ContextMenu>
      <ContextMenuTrigger
        className={cn(
          "h-full [--waveform-channel-1:var(--foreground)] [--waveform-channel-2:var(--muted-foreground)] [&_.cn-waveform-thumb]:hidden *:data-[slot=waveform]:h-full *:data-[slot=waveform]:grid-rows-[minmax(0,1fr)_auto_auto]",
          // The markers' strip shows once there is one: M or the right-click puts the first.
          places.length > 0
            ? "*:data-[slot=waveform]:has-data-[slot=waveform-markers]:grid-rows-[auto_minmax(0,1fr)_auto_auto]"
            : "[&_[data-slot=waveform-markers]]:hidden"
        )}
        onContextMenu={point}
        onPointerLeave={away}
        onPointerMove={hover}
      >
        <Waveform
          aria-label="Song"
          channels={audio.channels}
          className="aspect-2/1 h-auto min-h-0 self-stretch rounded-none shadow-[inset_1px_0_0_var(--border)] has-focus-visible:ring-0"
          controller={commands}
          cues={audio.cues}
          duration={audio.duration}
          editable
          gainLine={audio.gainLine}
          grid
          guides={marks}
          levelRuler
          markers={markers ? places : undefined}
          notes={found.notes}
          onAudition={audition}
          onClipChange={copy}
          onEdit={edit}
          onGuidesChange={guides.set}
          onMarkersChange={markAt}
          onRangeChange={setVisible}
          onScrub={scrub}
          onSelectionChange={onSelectionChange}
          onTrackChange={editTrack}
          onTrackSettingsChange={settings.set}
          onValueChange={seek}
          onViewChange={onViewChange}
          onWaveLookChange={turnLook}
          pauses={audio.pauses}
          recording={recording}
          ruler
          selectable
          source={source}
          trackSettings={tracksSet}
          tracks={found.tracks}
          variant="playhead"
          view={view}
          waveLook={waveLook}
          zoomable
        >
          {held.on ? (
            <WaveformRegion
              onValueChange={move}
              region="loop"
              value={[secondsOf(held.start), secondsOf(held.end)]}
            >
              <WaveformRegionHandle aria-label="Loop start" edge="start" />
              <WaveformRegionHandle aria-label="Loop end" edge="end" />
            </WaveformRegion>
          ) : null}
          {pause && !recording ? (
            <WaveformRegion
              aria-hidden="true"
              className="flex items-end justify-center rounded-none border-foreground/25 border-x bg-transparent ring-0 bg-[repeating-linear-gradient(-45deg,color-mix(in_oklab,var(--foreground)_14%,transparent)_0_1px,transparent_1px_6px)]"
              movable={false}
              region="silence"
              value={pause}
            >
              <span className="mb-1 shrink-0 whitespace-nowrap bg-background/90 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                Silence {formatTime(pause[1] - pause[0], 0.01)}
              </span>
            </WaveformRegion>
          ) : null}
        </Waveform>
      </ContextMenuTrigger>
      <ContextMenuContent
        aria-label="Edit"
        className="w-60"
        data-agent-hidden=""
      >
        <EditItems
          clip={clip}
          commands={commands}
          markers={markers}
          onProcess={process}
          onRefused={onNotice}
          selection={selection}
        />
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** No tab shown yet: no sound. */
const NO_TAB = { id: "", sound: null };

/** The tab shown, by its id, and its sound, made the first time it is shown; no sound before the tabs are. */
function useShownSound(tabs: SoundTabs | null) {
  const shown = useSyncExternalStore(
    tabs?.subscribe ?? NO_CHANGE,
    () => tabs?.shown() ?? "",
    () => ""
  );
  const [tab, setTab] = useState<{ id: string; sound: Sound | null }>(NO_TAB);
  useEffect(() => {
    setTab({ id: shown, sound: tabs?.sound(shown) ?? null });
  }, [shown, tabs]);
  return tab;
}

/** Over the picture while a file is dragged over the editor: the two places it opens, the one it is over lit. */
function DropPlaces({ dropping }: { dropping: "here" | "new" }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 grid grid-cols-2 gap-2 bg-background/80 p-2 font-medium text-sm"
    >
      {DROP_PLACES.map(({ label, where }) => (
        <div
          className={cn(
            "flex items-center justify-center border-2 border-dashed",
            dropping === where
              ? "border-primary text-foreground"
              : "text-muted-foreground"
          )}
          key={where}
        >
          {label}
        </div>
      ))}
    </div>
  );
}

/** Opens a file of the person's own, decoded on the page's context: in place of the sound shown, a step of its history, or in a new tab. What could not be decoded is said to `onNotice`. */
function useFileOpening(
  sound: Sound | null,
  tabs: SoundTabs | null,
  onNotice: (notice: string | null) => void
) {
  return useCallback(
    async (file: File, where: "here" | "new" = "here") => {
      const context = webAudio.getContext();
      if (!(context && sound && tabs)) {
        return;
      }
      try {
        const channels = await decodeAudioChannels(
          context,
          await file.arrayBuffer()
        );
        onNotice(null);
        const opening = {
          file: {
            name: file.name,
            samples: { channels, sampleRate: context.sampleRate },
          },
          name: file.name,
        };
        if (where === "new") {
          tabs.open(opening);
        } else {
          sound.open(opening);
        }
      } catch {
        onNotice(`${file.name} is no sound to open`);
      }
    },
    [onNotice, sound, tabs]
  );
}

/**
 * A file dragged over the editor, and where it opens, by the half of the
 * picture it is over: in the tab shown, or in a new one. Let go, its first
 * sound is given to `open`.
 */
function useFileDrop(
  picture: RefObject<HTMLDivElement | null>,
  open: (file: File, where: "here" | "new") => Promise<void>
) {
  const [dropping, setDropping] = useState<"here" | "new" | null>(null);
  const over = useCallback(
    (event: DragEvent) => {
      if (event.dataTransfer.types.includes("Files")) {
        event.preventDefault();
        const box = picture.current?.getBoundingClientRect();
        setDropping(
          box && event.clientX > box.left + box.width / 2 ? "new" : "here"
        );
      }
    },
    [picture]
  );
  const left = useCallback((event: DragEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDropping(null);
    }
  }, []);
  const dropped = useCallback(
    (event: DragEvent) => {
      event.preventDefault();
      setDropping(null);
      const files = [...event.dataTransfer.files];
      const file =
        files.find(({ type }) => type.startsWith("audio/")) ?? files[0];
      if (file) {
        open(file, dropping ?? "here").catch(() => undefined);
      }
    },
    [dropping, open]
  );
  return { dropped, dropping, left, over };
}

/** What is wrong in the script of a sound since it was last made, as it is said under the code: `""` for nothing. */
function problemSaid({ document, error }: Sound) {
  const [wrong] = problemsOf(document, error());
  return wrong
    ? `Line ${document.text().slice(0, wrong.from).split("\n").length}: ${wrong.message}`
    : "";
}

/**
 * A tab's sound, given to `onShown` as its tab is shown; a file it could not
 * keep for the next visit is given to `onUnkept`.
 */
function useTabSound(
  sound: Sound | null,
  {
    onShown,
    onUnkept,
  }: {
    onShown: (sound: Sound) => void;
    onUnkept: (file: string) => void;
  }
) {
  useEffect(() => {
    if (!sound) {
      return;
    }
    onShown(sound);
    return sound.unkept.subscribe(() => {
      const file = sound.unkept.get().at(-1);
      if (file) {
        onUnkept(file);
      }
    });
  }, [onShown, onUnkept, sound]);
}

/**
 * Opens a link that carries a script in the tab shown, as the page loads or
 * when one is pasted in, one step undo takes back; the address keeps none of
 * it then, so a visit again opens what was made since. `onOpened` is given
 * the files it opens that the page has not.
 */
function useLinkOpening(
  tabs: SoundTabs | null,
  onOpened: (missing: readonly string[]) => void
) {
  useEffect(() => {
    if (!tabs) {
      return;
    }
    let gone = false;
    const openFromAddress = () => {
      tabs
        .sound(tabs.shown())
        ?.openLink(window.location.hash)
        .then((missing) => {
          if (missing === null || gone) {
            return;
          }
          const { pathname, search } = window.location;
          window.history.replaceState(
            window.history.state,
            "",
            `${pathname}${search}`
          );
          onOpened(missing);
        })
        .catch(() => undefined);
    };
    openFromAddress();
    window.addEventListener("hashchange", openFromAddress);
    return () => {
      gone = true;
      window.removeEventListener("hashchange", openFromAddress);
    };
  }, [onOpened, tabs]);
}

/** The script a tab's sound opens with: what it was given; an empty sound, for a file to open over; the chime, for the first tab. */
function scriptOfOpening(opening: TabOpening | undefined) {
  if (!opening) {
    return DEMO_OPENED.script;
  }
  return "script" in opening ? opening.script : EMPTY;
}

/**
 * The editor's tabs, made once: each tab's sound on the page's context, kept
 * between visits, every step of its script keeping what was selected, which
 * undo gives back; one clipboard for all of them, so a stretch copied in one
 * tab is pasted into another. The page's agent reaches them.
 */
function useSoundTabs(
  commands: ReturnType<typeof createController<WaveformApi>>,
  selected: RefObject<readonly [number, number] | null>
) {
  const [tabs, setTabs] = useState<SoundTabs | null>(null);
  useEffect(() => {
    const clipboard = createSoundClipboard();
    const made = createSoundTabs({
      create: ({ keepAs, opening }) => {
        const fresh = createSound({
          clipboard,
          context: () => webAudio.getContext(),
          // Its script and the files it opens, opened again at the next visit: leave it out where a visit should leave nothing behind.
          keepAs,
          name: opening?.name ?? DEMO_OPENED.name,
          script: scriptOfOpening(opening),
          selection: {
            get: () => selected.current,
            set: (range) => {
              commands.select(
                (range as readonly [number, number] | null) ?? null,
                "history"
              );
            },
          },
          sources: sourcesOf,
        });
        if (opening && "file" in opening) {
          fresh.open(opening);
        }
        return fresh;
      },
      keepAs: "audio-editor",
    });
    setTabs(made);
    const stop = pageAgent().register(made);
    return () => {
      stop();
      made.dispose();
      setTabs(null);
    };
  }, [commands, selected]);
  return tabs;
}

/**
 * An audio editor over one sound: audio.js opens it from a script, the chime
 * of its samples until another is opened from the sound's name (a file, a
 * recording, an empty sound, one of audio.js's generators) or a file is
 * dropped on the editor, and each edit made on the waveform (a level, a
 * fade, a cut, a length, a pitch, a paste, a take from the microphone) is a
 * line of that script, made again and heard. The transport plays, loops,
 * records and seeks it; the pause under the pointer shows its length; a
 * right-click on the sound offers its edits and audio.js's processes; the script's
 * steps under the sound show each edit, its marks over the sound while one
 * is pointed at. Every edit is a step of undo, and what the agent did is
 * taken back alone. Before plays the sound as it was, at the loudness of
 * the edits (B); Save encodes the sound as audio.js made it in the format
 * picked from its menu (WAV, FLAC, MP3, OGG or AIFF), and downloads it under
 * the sound's name; the code shows its script,
 * to copy. An agent edits the sound, sets the editor and points at the
 * steps through the page's agent.
 */
export default function BlockAudioEditor() {
  const settings = useMemo(() => createAudioEditorSettings(), []);
  const loop = useMemo(() => createLoopStore(), []);
  // The list of edits, over what is selected on the waveform, through its commands as their keys.
  const commands = useMemo(() => createController<WaveformApi>(), []);
  const [selection, setSelection] = useState<readonly [number, number] | null>(
    null
  );
  const selected = useRef(selection);
  useEffect(() => {
    selected.current = selection;
  }, [selection]);
  const tabs = useSoundTabs(commands, selected);
  // The tab shown: its sound is the one edited, played and drawn; the parts bound to its script are made anew for each tab.
  const { id: tabId, sound } = useShownSound(tabs);
  const lined = useValue(settings.gainLine) === true;
  const view = useValue(settings.view) as WaveformViewKind;
  const markers = useValue(settings.markers) === true;
  const apart = useValue(settings.channels) === true;
  const turnApart = useCallback(
    (next: boolean) => {
      settings.channels.set(next, { reason: "look", source: "agent" });
    },
    [settings]
  );
  const scrubbed = useValue(settings.scrub);
  useEffect(() => {
    sound?.scrubBy(scrubMethodOf(scrubbed));
  }, [scrubbed, sound]);
  const auditioned = useValue(settings.audition) === "on";
  useEffect(() => {
    sound?.auditionBy(auditioned);
  }, [auditioned, sound]);
  const guided = useValue(settings.guides) as Guided;
  useEffect(() => {
    sound?.guides.by(guided);
  }, [guided, sound]);
  const turnView = useCallback(
    (next: WaveformViewKind) => {
      settings.view.set(next, { reason: "view", source: "agent" });
    },
    [settings]
  );
  // What plays and is drawn: the script's sound, or in its place the one before its edits or a step's difference alone.
  const { before, difference, heard, inspecting, made, status } =
    useHeard(sound);
  const shown = useMemo(
    () => (heard && !lined ? withoutLine(heard) : heard),
    [heard, lined]
  );
  // The sound opened: the demo's, a file of the person's own decoded on the page's context, a generator's or an empty one. Opening another is a step of the script's history.
  const opened = useOpened(sound);
  const [notice, setNotice] = useState<string | null>(null);
  // The files a link opened that the page has not: what a sound made without them is said to lack, till one is made.
  const lacking = useRef<readonly string[]>([]);
  const drawn = inspecting ?? shown;
  // How many times the script was made, and what was wrong the last time: the code says it and marks it again after each.
  const [runs, setRuns] = useState(0);
  const [problem, setProblem] = useState("");
  const open = useFileOpening(sound, tabs, setNotice);
  // A recording audio.js serves, fetched from its site and opened as a file of the person's own is.
  const fetchRecording = useCallback(
    async ({ file, name, url }: Recording) => {
      setNotice(`Opening ${name}…`);
      try {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(response.statusText);
        }
        await open(new File([await response.blob()], file));
      } catch {
        setNotice(`${name} could not be fetched`);
      }
    },
    [open]
  );
  const fetchIt = useCallback(
    (recording: Recording) => {
      fetchRecording(recording).catch(() => undefined);
    },
    [fetchRecording]
  );
  const input = useRef<HTMLInputElement>(null);
  const choose = useCallback(() => input.current?.click(), []);
  const picked = useCallback(
    ({ currentTarget }: ChangeEvent<HTMLInputElement>) => {
      const [file] = currentTarget.files ?? [];
      currentTarget.value = "";
      if (file) {
        open(file).catch(() => undefined);
      }
    },
    [open]
  );
  // A file dragged over the editor opens where it is let go: in the tab shown, or in a new one.
  const picture = useRef<HTMLDivElement>(null);
  const { dropped, dropping, left, over } = useFileDrop(picture, open);
  // A tab shown: what was said and selected in the one before is let go, what is wrong in its own script said.
  const tabShown = useCallback((next: Sound) => {
    setNotice(next.frozen && !next.hearing.made() ? FROZEN : null);
    setSelection(null);
    setProblem(problemSaid(next));
  }, []);
  const unkept = useCallback((file: string) => {
    setNotice(`${file} could not be kept for the next visit`);
  }, []);
  useTabSound(sound, { onShown: tabShown, onUnkept: unkept });
  // A link that carries a script opens it in the tab shown; what it opens that the page has not is said.
  const linked = useCallback((missing: readonly string[]) => {
    lacking.current = missing;
    if (missing.length > 0) {
      setNotice(lackingFrom(missing));
    }
  }, []);
  useLinkOpening(tabs, linked);
  // The script made again by audio.js at each change of its text, after the edits again where Before was pressed; markers change no sound.
  useEffect(() => {
    if (!sound) {
      return;
    }
    let gone = false;
    const { document } = sound;
    const make = async (byKeys: boolean) => {
      const text = document.text();
      const samples = await sound.run();
      if (gone) {
        return;
      }
      setRuns((count) => count + 1);
      setProblem(problemSaid(sound));
      if (samples) {
        lacking.current = [];
        setNotice((said) => (said === UNMADE || said === FROZEN ? null : said));
      } else if (
        !byKeys &&
        sound.hearing.asked() === "script" &&
        document.text() === text &&
        document.read().ok
      ) {
        // What was typed is said under the code; the sound made before it is heard meanwhile.
        setNotice(
          lacking.current.length > 0 ? lackingFrom(lacking.current) : UNMADE
        );
      }
    };
    // What is heard: the script up to the step shown, none while what plays follows a setting as it moves. A step shown elsewhere is made again, a change of a step not heard is not.
    let last: string | null = document.heard();
    let queued = false;
    let typed: ReturnType<typeof setTimeout> | undefined;
    const settle = (typing: boolean) => {
      queued = false;
      if (!gone && document.heard() !== last) {
        last = document.heard();
        make(typing).catch(() => undefined);
      }
    };
    // The changes of one gesture, a moved marker's step taken away and written again, are made once; the keys typed, a moment after typing stops.
    const stop = document.subscribe((change) => {
      clearTimeout(typed);
      // A setting dragged is heard as it moves, then made once it pauses, as keys typed are; given up, as it was before.
      if (change.type === "change" && change.gesture) {
        if (document.heard() !== last) {
          last = null;
        }
        sound.follow();
      }
      if (
        change.reason === "typing" ||
        (change.type === "change" && change.gesture)
      ) {
        typed = setTimeout(
          () => settle(change.reason === "typing"),
          TYPING_RUN
        );
      } else if (!queued) {
        queued = true;
        queueMicrotask(() => settle(false));
      }
    });
    return () => {
      gone = true;
      clearTimeout(typed);
      stop();
    };
  }, [sound]);
  useEffect(() => {
    const agent = pageAgent();
    const stops = Object.values(settings).map((parameter) =>
      agent.register(parameter)
    );
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [settings]);
  /** A press on the sound goes on to something else: what is marked was seen. */
  const seen = useCallback(
    ({ target }: PointerEvent) => {
      if ((target as Element).closest('[data-slot="waveform-control"]')) {
        sound?.guides.clear();
      }
    },
    [sound]
  );
  // The sound as audio.js made it, encoded in the format picked and downloaded under the file's name.
  const [format, setFormat] = useState<AudioFileFormat>("wav");
  const save = useCallback(
    async (chosen: AudioFileFormat) => {
      setFormat(chosen);
      if (!made) {
        return;
      }
      const base = opened.name.replace(EXTENSION, "");
      const name = `${base}-edited.${chosen}`;
      setNotice("Encoding…");
      try {
        const { file } = await exportSound(
          made.channels,
          Math.round((made.channels[0]?.length ?? 0) / made.duration),
          { ...DEFAULT_EXPORT_SETTINGS, format: chosen }
        );
        downloadFile(file, name);
        setNotice(`Saved ${name}`);
      } catch {
        setNotice(`${name} could not be encoded`);
      }
    },
    [made, opened]
  );
  const saveAs = useCallback(
    (chosen: AudioFileFormat) => {
      save(chosen).catch(() => undefined);
    },
    [save]
  );
  const record = useCallback(() => {
    setNotice(null);
    sound?.record().catch(() => setNotice("No microphone"));
  }, [sound]);
  const openOther = useCallback(
    (next: OpenedSound) => {
      setNotice(null);
      sound?.open(next);
    },
    [sound]
  );
  // Before: the sound before its edits at their loudness, in what plays and what is drawn; again, after them.
  const toggleBefore = useCallback(() => {
    if (!sound) {
      return;
    }
    setNotice(null);
    if (sound.hearing.asked() === "before") {
      sound.run().catch(() => undefined);
      return;
    }
    sound.compare().catch(() => undefined);
    if (sound.hearing.asked() !== "before") {
      setNotice("No edits to hear it before");
    }
  }, [sound]);
  // A step's difference alone, in what plays and what is drawn, its level said; again, or at the next edit, the sound.
  const hearDifference = useCallback(
    async (index: number | null) => {
      if (!sound) {
        return "";
      }
      setNotice(null);
      if (index === null || index === sound.hearing.asked()) {
        await sound.run();
        return "";
      }
      const alone = await sound.difference(index);
      return "why" in alone ? alone.why : "";
    },
    [sound]
  );
  // The transport's keys anywhere on the page: Space plays and pauses, Home goes back to the start, L switches the loop, F9 records; B hears the sound before its edits.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!(element && sound)) {
      return;
    }
    const { player } = sound;
    return bindPageKeys(element, {
      [transportShortcuts.play]: () =>
        player.playing ? player.pause() : player.play(),
      [transportShortcuts.start]: () => {
        player.time = 0;
      },
      [transportShortcuts.loop]: () => {
        const now = loop.get();
        loop.set({ ...now, on: !now.on });
      },
      [transportShortcuts.record]: record,
      [BEFORE_KEY]: toggleBefore,
      [EDIT_KEY]: () => setListing(true),
    });
  }, [loop, record, sound, toggleBefore]);
  const [listing, setListing] = useState(false);
  const now = useMemo<EditedSound | null>(
    () =>
      heard
        ? {
            caret: 0,
            channels: heard.channels.length,
            duration: heard.duration,
            selection: partOf(selection, heard.duration),
          }
        : null,
    [heard, selection]
  );
  const listContext = useMemo<ListContext | null>(
    () =>
      sound && now && heard
        ? {
            ask: (edit) => {
              const done = sound.ask(edit, "programmatic");
              if (!done.ok) {
                setNotice(done.error);
              }
            },
            caret: () => sound.player.time,
            commands,
            now,
            pauses: heard.pauses,
          }
        : null,
    [commands, heard, now, sound]
  );
  const nowRef = useRef(now);
  useEffect(() => {
    nowRef.current = now;
  }, [now]);
  useEffect(() => {
    if (!sound) {
      return;
    }
    const agent = pageAgent();
    const stops = [
      agent.register(
        createEditListModel({
          ask: (edit, source) => sound.ask(edit, source),
          sound: () =>
            nowRef.current && {
              ...nowRef.current,
              caret: sound.player.time,
            },
        })
      ),
      agent.register(sound.document),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [sound]);
  // The bar in one row: where it has no room for the history, Before, Save and the code, they go into the transport's ⋯.
  const bar = useRef<HTMLDivElement>(null);
  const folded = useFolded(bar);
  // The code beside the sound, shown and hidden by the bar's button or the ⋯'s item; Escape in it gives the keys back to the sound.
  const [code, setCode] = useState(false);
  const toggleCode = useCallback(() => setCode((was) => !was), []);
  const toSound = useCallback(() => {
    root.current
      ?.querySelector<HTMLElement>('[data-slot="waveform-input"]')
      ?.focus();
  }, []);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a file dropped anywhere on the editor opens; File… in the sound's menu opens one from the keys
    <div
      className="cn-audio-panel @container/editor flex h-full min-h-68 w-full min-w-0 flex-col overflow-hidden border bg-card"
      onDragLeave={left}
      onDragOver={over}
      onDrop={dropped}
      ref={root}
    >
      <input
        accept="audio/*"
        className="sr-only"
        onChange={picked}
        ref={input}
        tabIndex={-1}
        type="file"
      />
      {tabs ? <SoundTabsStrip tabs={tabs} /> : null}
      <div
        className="@container/bar flex shrink-0 items-center gap-2 border-b px-3 py-2"
        ref={bar}
      >
        {sound ? (
          <Bar
            folded={folded}
            loop={loop}
            menu={
              folded ? (
                <FoldedItems
                  before={before}
                  code={code}
                  format={format}
                  onBefore={toggleBefore}
                  onCode={toggleCode}
                  onSave={saveAs}
                  saveable={made !== null}
                  sound={sound}
                />
              ) : null
            }
            onRecord={record}
            sound={sound}
          >
            <SoundMenu onChoose={choose} onFetch={fetchIt} onOpen={openOther} />
          </Bar>
        ) : null}
        {/* Edit…, beside the transport: there folded too, as the bar's main tool. */}
        {sound ? (
          <EditList
            context={listContext}
            onOpenChange={setListing}
            open={listing}
          />
        ) : null}
        {/* The history, then Before, Save and the code, as audio.js's head: Before comes with the first edit. Folded, they stay, for their keys. */}
        <div
          className={cn(
            "ml-auto flex shrink-0 items-center gap-2 @max-2xl/bar:gap-1",
            folded && "hidden"
          )}
        >
          {sound ? (
            <HistoryButtons
              history={sound.document.history}
              revertable={false}
            />
          ) : null}
          {sound ? (
            <BeforeToggle onToggle={toggleBefore} sound={sound} />
          ) : null}
          <SaveMenu disabled={!made} format={format} onSave={saveAs} />
          {sound ? <CodeToggle onToggle={toggleCode} shown={code} /> : null}
        </div>
      </div>
      {sound ? (
        <ChainRow
          difference={difference}
          key={tabId}
          onDifference={hearDifference}
          sound={sound}
        />
      ) : null}
      {/* A basis in px (`flex-1`'s is a share): the browser would otherwise lay the picture out twice, first with no height. */}
      <div className="flex min-h-0 flex-1 basis-0 flex-col @3xl/editor:flex-row">
        <div
          className="relative min-h-0 flex-1 basis-0"
          onPointerDownCapture={seen}
          ref={picture}
        >
          {sound ? <MakingLine sound={sound} /> : null}
          {sound && drawn ? (
            <Picture
              apart={apart}
              audio={drawn}
              commands={commands}
              loop={loop}
              markers={markers}
              onApartChange={turnApart}
              onNotice={setNotice}
              onSelectionChange={setSelection}
              onViewChange={turnView}
              selection={selection}
              sound={sound}
              view={view}
            />
          ) : null}
          {/* Over the sound, while a file is dragged over the editor: it opens where it lands. */}
          {dropping ? <DropPlaces dropping={dropping} /> : null}
        </div>
        {sound && code ? (
          <CodePanel
            key={tabId}
            onEscape={toSound}
            onNotice={setNotice}
            problem={problem}
            runs={runs}
            sound={sound}
          />
        ) : null}
      </div>
      <StatusBar
        audio={inspecting ?? heard}
        notice={notice ?? status}
        sound={sound}
        view={settings.view}
      />
    </div>
  );
}
