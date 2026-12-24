import { chevronDown, chevronUp, ellipsis, plus } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  type ChangeEvent,
  type ComponentType,
  type CSSProperties,
  type DragEvent,
  type FocusEvent,
  type KeyboardEvent,
  lazy,
  type PointerEvent,
  type ReactNode,
  Suspense,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ParameterValue } from "@/engine/device";
import { decodeAudioChannels } from "@/engine/files";
import { createMidiInput, type MidiInput } from "@/engine/midi";
import { pageAgent } from "@/models/agent";
import type { DeviceChains } from "@/models/chain";
import type { RackChain, TrackDevice } from "@/models/chain/rack";
import { followChoice, type Parameter } from "@/models/parameter";
import {
  useKeyboardLayout,
  useParameter,
  useSequence,
  useTrigger,
} from "@/models/react";
import { bindRecordingSteps } from "@/models/recording/recording-steps";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/models/transport/keys";
import {
  bindPadKeys,
  padKeyLetters,
  padKeysOf,
} from "@/models/trigger/computer-keys";
import { bindMidiKeys } from "@/models/trigger/midi-keys";
import { sayNotes } from "@/models/trigger/said";
import { Knob } from "@/registry/bases/audio-ui/elements/knob";
import { Pad, PadItem } from "@/registry/bases/audio-ui/elements/pad";
import { ParameterField } from "@/registry/bases/audio-ui/elements/parameter-field";
import { Sequencer } from "@/registry/bases/audio-ui/elements/sequencer";
import { useFolded } from "@/registry/bases/audio-ui/elements/transport";
import { ChoiceMenu } from "@/registry/bases/audio-ui/panels/choice-menu";
import {
  HistoryButtons,
  HistoryMenuItems,
} from "@/registry/bases/audio-ui/panels/history-buttons";
import { MidiToggle } from "@/registry/bases/audio-ui/panels/midi-toggle";
import {
  ChoiceControl,
  NumberControl,
  VolumeControl,
} from "@/registry/bases/audio-ui/panels/panel-controls";
import {
  decibels,
  formatPan,
} from "@/registry/bases/audio-ui/panels/rack-panel";
import { TransportBar } from "@/registry/bases/audio-ui/panels/transport-bar";
import { drumSynthDevice } from "@/registry/bases/devices/drum-synth/device";
import { createDrumSynthEngine } from "@/registry/bases/devices/drum-synth/engine";
import { electricPianoDevice } from "@/registry/bases/devices/electric-piano/device";
import { createElectricPianoEngine } from "@/registry/bases/devices/electric-piano/engine";
import { fmSynthDevice } from "@/registry/bases/devices/fm-synth/device";
import { createFmSynthEngine } from "@/registry/bases/devices/fm-synth/engine";
import { guitarDevice } from "@/registry/bases/devices/guitar/device";
import { createGuitarEngine } from "@/registry/bases/devices/guitar/engine";
import { monoSynthDevice } from "@/registry/bases/devices/mono-synth/device";
import { createMonoSynthEngine } from "@/registry/bases/devices/mono-synth/engine";
import { organDevice } from "@/registry/bases/devices/organ/device";
import { createOrganEngine } from "@/registry/bases/devices/organ/engine";
import { pocketSynthDevice } from "@/registry/bases/devices/pocket-synth/device";
import { createPocketSynthEngine } from "@/registry/bases/devices/pocket-synth/engine";
import { polySynthDevice } from "@/registry/bases/devices/poly-synth/device";
import { createPolySynthEngine } from "@/registry/bases/devices/poly-synth/engine";
import { reverbDevice } from "@/registry/bases/devices/reverb/device";
import { createReverbEngine } from "@/registry/bases/devices/reverb/engine";
import { samplerDevice } from "@/registry/bases/devices/sampler/device";
import { createSamplerEngine } from "@/registry/bases/devices/sampler/engine";
import { stringMachineDevice } from "@/registry/bases/devices/string-machine/device";
import { createStringMachineEngine } from "@/registry/bases/devices/string-machine/engine";
import { tapeKeysDevice } from "@/registry/bases/devices/tape-keys/device";
import { createTapeKeysEngine } from "@/registry/bases/devices/tape-keys/engine";
import { waveShaperDevice } from "@/registry/bases/devices/wave-shaper/device";
import { createWaveShaperEngine } from "@/registry/bases/devices/wave-shaper/engine";
import { deviceFinder, playableDevice } from "@/registry/lib/devices/rack";
import {
  choosePadsStruck,
  createKit,
  KIT_TRACK,
  type Kit,
  LENGTHS,
  PAD_COLUMNS,
  type Patterns,
  panelOf,
  playheadOf,
  ROW_LENGTHS,
  type RowControls,
  type RowSound,
  type Rows,
  recordedStepsOf,
} from "@/registry/lib/drums/drum-machine";
import {
  createKitSound,
  followRows,
  playPattern,
} from "@/registry/lib/drums/drum-machine-sound";
import { startSortableDrag } from "@/registry/lib/sortable-drag";
import { cn } from "@/registry/lib/utils";
import { webAudio } from "@/registry/lib/web-audio";

/** The devices the rows play, the only ones the block installs: the instruments of a row's Sound menu, in its order, and the kit's room. */
const ROW_DEVICES = [
  playableDevice(polySynthDevice, createPolySynthEngine),
  playableDevice(monoSynthDevice, createMonoSynthEngine, { mono: true }),
  playableDevice(electricPianoDevice, createElectricPianoEngine),
  playableDevice(organDevice, createOrganEngine),
  playableDevice(stringMachineDevice, createStringMachineEngine),
  playableDevice(tapeKeysDevice, createTapeKeysEngine),
  playableDevice(guitarDevice, createGuitarEngine),
  playableDevice(drumSynthDevice, createDrumSynthEngine, { mono: true }),
  playableDevice(fmSynthDevice, createFmSynthEngine),
  playableDevice(samplerDevice, createSamplerEngine),
  playableDevice(pocketSynthDevice, createPocketSynthEngine),
  playableDevice(waveShaperDevice, createWaveShaperEngine),
  playableDevice(reverbDevice, createReverbEngine),
];
const KIT_DEVICES = new Map(
  ROW_DEVICES.map(({ device }) => [device.id, device])
);
const findDevice = deviceFinder(ROW_DEVICES);

/** What an effect's face takes: its state as any device's, what changes it, and what its title bar holds. */
interface EffectFaceProps {
  children?: ReactNode;
  className?: string;
  onValueChange: (state: Readonly<Record<string, ParameterValue>>) => void;
  value: Readonly<Record<string, ParameterValue>>;
}

/** An effect's own face, by its device's id, loaded the first time one opens. */
const EFFECT_FACES: Readonly<Record<string, ComponentType<EffectFaceProps>>> = {
  [reverbDevice.id]: lazy(async () => {
    const { ReverbPanel } = await import(
      "@/registry/bases/devices/reverb/panel"
    );
    return {
      default: ReverbPanel as unknown as ComponentType<EffectFaceProps>,
    };
  }),
};

/** How many pads a row of pads holds: three while nine fit, then four, as the computer's keys run from Q to R. */
const padColumnsOf = (pads: number) => (pads > 9 ? 4 : PAD_COLUMNS);

/** A field of the pattern's head: its own width beside the pads, an equal share of the fields' line under them. */
const FIELD_CLASS =
  "shrink-0 @max-4xl/views:w-auto @max-4xl/views:min-w-0 @max-4xl/views:flex-1";

/** How far up and left of the pointer a dragged row's name sits. */
const NAME_LEAD = 14;

/** A file's name without its extension: a recording's name. */
const EXTENSION = /\.[^.]+$/;

/** Whether a drag carries files. */
const carriesFiles = (event: DragEvent<HTMLElement>) =>
  event.dataTransfer.types.includes("Files");

/** Lets a drag of files land, as a copy. */
const takeFiles = (event: DragEvent<HTMLElement>) => {
  if (carriesFiles(event)) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }
};

/**
 * Loads the first of `files` as a recording the kit keeps, on the page's
 * audio context, and has the row `row` play it, or a new row; the row that
 * plays it is chosen. A file the browser cannot decode changes nothing.
 */
function useLoadSample({
  chosen,
  recordings,
  rowsEditor,
}: Pick<Kit, "chosen" | "recordings" | "rowsEditor">) {
  return useCallback(
    async (files: readonly File[], row?: string) => {
      const [file] = files;
      if (!file) {
        return;
      }
      const context = webAudio.getContext();
      if (!context) {
        return;
      }
      const channels = await decodeAudioChannels(
        context,
        await file.arrayBuffer()
      ).catch(() => undefined);
      if (!channels) {
        return;
      }
      const id = recordings.add({
        channels,
        name: file.name.replace(EXTENSION, "") || file.name,
        sampleRate: context.sampleRate,
      });
      const by = { reason: "sample", source: "pointer" };
      const done = (
        row ? rowsEditor.sample(row, id, by) : rowsEditor.add(id, undefined, by)
      ) as { ok: boolean; row?: string };
      const played = row ?? done.row;
      if (done.ok && played) {
        chosen.set(played, { reason: "row", source: "pointer" });
      }
    },
    [chosen, recordings, rowsEditor]
  );
}

/** A file input, hidden, which a menu's item opens: what it picks goes to `onFiles`. */
function FilePicker({
  onFiles,
  open,
}: {
  onFiles: (files: File[]) => void;
  open: { current: (() => void) | null };
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    open.current = () => input.current?.click();
    return () => {
      open.current = null;
    };
  }, [open]);
  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const files = [...(event.currentTarget.files ?? [])];
      // Cleared, so the same file picked again still loads.
      event.currentTarget.value = "";
      onFiles(files);
    },
    [onFiles]
  );
  return (
    <input
      accept="audio/*"
      aria-hidden="true"
      className="hidden"
      onChange={change}
      ref={input}
      tabIndex={-1}
      type="file"
    />
  );
}

/** The pad chosen, as a view follows it. */
function useChosen(chosen: Parameter) {
  return useSyncExternalStore(chosen.subscribe, chosen.get, chosen.get);
}

/**
 * The pad chosen, for the views that draw its whole row. Striking a pad
 * chooses it, so they follow in a transition: the pad answers the strike at
 * once, its row's panel is made after, and a quick run of strikes makes only
 * the last one's.
 */
function useChosenRow(chosen: Parameter) {
  const [picked, setPicked] = useState(chosen.get);
  useEffect(() => {
    const follow = () => startTransition(() => setPicked(chosen.get()));
    follow();
    return chosen.subscribe(follow);
  }, [chosen]);
  return picked;
}

/** The rows, the rack's chains, as a view follows them. */
function useRows({ rows, tracks }: Pick<Kit, "rows" | "tracks">) {
  return useSyncExternalStore(tracks.subscribe, rows, rows);
}

/** The pads as they are now, one a row, as a view follows them. */
function usePads(pads: Kit["pads"]) {
  const spec = useSyncExternalStore(
    pads.subscribe,
    () => pads.spec,
    () => pads.spec
  );
  return spec.kind === "pads" ? spec.pads : [];
}

/** The controls of the row `id`, kept on its chain, as a view follows them: made again when its instrument or its name changes. */
function useRowControls(
  { controlsOf, tracks }: Pick<Kit, "controlsOf" | "tracks">,
  id: string
) {
  return useSyncExternalStore(
    tracks.subscribe,
    () => controlsOf(id),
    () => controlsOf(id)
  );
}

/** The transport and the history over the kit: where the bar has no room for both, the history goes into the transport's ⋯, its buttons still mounted for their keys. */
function KitBar({
  history,
  meter,
  recording,
  transport,
}: Pick<Kit, "history" | "meter" | "recording" | "transport">) {
  const bar = useRef<HTMLDivElement>(null);
  const folded = useFolded(bar);
  return (
    <div
      className="@container/bar flex shrink-0 items-center justify-between gap-6 border-b px-3 py-2 @max-2xl/bar:gap-2"
      ref={bar}
    >
      <div className="min-w-0 flex-1" data-agent-hidden>
        <TransportBar
          menu={folded ? <HistoryMenuItems history={history} /> : null}
          meter={meter}
          recording={recording}
          shortcuts={transportSwitchKeys}
          transport={transport}
        />
      </div>
      <div className={folded ? "hidden" : "contents"}>
        <HistoryButtons history={history} />
      </div>
    </div>
  );
}

/** The kit by name as a menu of the kits, and whether the MIDI devices strike the pads, over the pads. */
function KitHead({
  kitPreset,
  listening,
  midi,
  onListeningChange,
}: Pick<Kit, "kitPreset"> & {
  listening: boolean;
  midi: MidiInput;
  onListeningChange: (listening: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 pt-3 @max-4xl/views:pt-2">
      <ChoiceMenu parameter={kitPreset} />
      <MidiToggle
        listening={listening}
        midi={midi}
        onListeningChange={onListeningChange}
      />
    </div>
  );
}

/** The kit's pads, three to a row, each marked with the letter of the computer's key that strikes it, the one chosen edged; the computer's keys strike them over the page. */
function Pads({
  chosen,
  layout,
  onFiles,
  pads,
  velocity,
}: Pick<Kit, "chosen" | "pads" | "velocity"> & {
  layout?: ReadonlyMap<string, string>;
  /** Files dropped on the pad of a row: a recording for it to play. */
  onFiles: (files: File[], row: string) => void;
}) {
  const area = useRef<HTMLDivElement>(null);
  const { pads: bound } = useTrigger(pads);
  const picked = useChosen(chosen);
  const list = usePads(pads);
  const columns = padColumnsOf(list.length);
  const keys = useMemo(
    () =>
      padKeysOf(
        list.map((pad) => pad.id),
        columns
      ),
    [columns, list]
  );
  const letters = useMemo(() => padKeyLetters(keys, layout), [keys, layout]);
  // As many to a row as the grid lays out, a strip where the block is narrow: what the up and down arrows move by.
  const [across, setAcross] = useState(columns);
  useEffect(() => {
    const grid = area.current?.firstElementChild;
    if (!grid) {
      return;
    }
    const observer = new ResizeObserver(() =>
      setAcross(
        // A column the strip leaves empty is there still, with no width.
        getComputedStyle(grid)
          .gridTemplateColumns.split(" ")
          .filter((width) => width !== "0px").length
      )
    );
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);
  const drop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      const { row } = event.currentTarget.dataset;
      if (row && carriesFiles(event)) {
        event.preventDefault();
        onFiles([...event.dataTransfer.files], row);
      }
    },
    [onFiles]
  );
  useEffect(() => {
    const element = area.current;
    return element
      ? bindPadKeys(element, { keys, trigger: pads, velocity })
      : undefined;
  }, [keys, pads, velocity]);
  return (
    <div className="h-full" ref={area}>
      {/* Laid out as the computer's keys that strike them, right to left too. */}
      <Pad
        {...bound}
        className="h-full grid-cols-[repeat(var(--kit-columns),minmax(0,1fr))] grid-rows-[repeat(var(--kit-rows),minmax(0,1fr))] @max-4xl/views:auto-rows-[4rem] @max-4xl/views:grid-cols-[repeat(auto-fit,minmax(3.25rem,1fr))] @max-4xl/views:grid-rows-none @max-xl/views:grid-cols-[repeat(var(--kit-half),minmax(0,1fr))] @max-xs/views:auto-rows-[3.5rem] @max-xs/views:grid-cols-3"
        columns={across}
        dir="ltr"
        style={
          {
            "--kit-columns": columns,
            "--kit-half": Math.min(6, Math.ceil(list.length / 2)),
            "--kit-rows": Math.max(1, Math.ceil(list.length / columns)),
          } as CSSProperties
        }
      >
        {list.map((pad) => (
          <PadItem
            aria-keyshortcuts={letters.get(pad.id)}
            className="relative aspect-auto after:pointer-events-none after:absolute after:end-2 after:top-2 after:font-mono after:text-[0.625rem] after:opacity-70 after:content-[attr(data-computer-key)] data-chosen:not-data-[selected]:border-foreground/50"
            data-chosen={pad.id === picked ? "" : undefined}
            data-computer-key={letters.get(pad.id)}
            data-row={pad.id}
            key={pad.id}
            onDragOver={takeFiles}
            onDrop={drop}
            value={pad.id}
          >
            {pad.label}
          </PadItem>
        ))}
      </Pad>
    </div>
  );
}

/** A row's panel: its instrument's controls by its groups, a knob each, a Drum Synth's voice by a detent per drum, then its pan and its volume, the row's meter beside the volume's dial. */
function PadControls({
  levels,
  sound,
}: Pick<Kit, "levels"> & { sound: RowControls }) {
  const groups = useMemo(() => panelOf(sound), [sound]);
  return (
    <div
      aria-label={sound.controls.panel.label}
      className="flex shrink-0 flex-wrap justify-around gap-x-1 gap-y-2 border-t px-2 py-2.5 @max-4xl/views:gap-x-0 @max-4xl/views:px-1 [--audio-readout-ink:var(--muted-foreground)] [--audio-readout:transparent] [&_[data-slot$=-value]]:shadow-none"
      role="group"
    >
      {groups.map((group) => (
        <div
          aria-label={group.label}
          className="contents"
          key={group.label}
          role="group"
        >
          {group.controls.map(({ kind, parameter }) => {
            if (kind === "volume") {
              return (
                <VolumeControl
                  key={parameter.id}
                  levels={levels}
                  volume={parameter}
                />
              );
            }
            if (kind === "choice") {
              return <ChoiceControl key={parameter.id} parameter={parameter} />;
            }
            return <NumberControl key={parameter.id} parameter={parameter} />;
          })}
        </div>
      ))}
    </div>
  );
}

/** The panel of the row chosen, under the pads: its controls, kept on its chain. */
/** How a semitone count reads. */
const semitones = (value: number) =>
  `${value > 0 ? "+" : ""}${Math.round(value)} st`;
/** How a length in seconds reads. */
const seconds = (value: number) =>
  value < 1 ? `${Math.round(value * 1000)} ms` : `${value.toFixed(2)} s`;

/** The panel of a row that plays a recording: how far it is tuned and how long it rings, a knob's turn one step of undo. */
function SamplePanel({
  chains,
  editor,
  row,
}: Pick<Kit, "chains"> & { editor: Rows; row: RackChain }) {
  const sound = row.pad?.sound;
  const turning = useRef<{ open: boolean }>({ open: false });
  const turn = useCallback(
    (shape: { decay?: number; tune?: number }) => {
      const gesture = turning.current;
      if (!gesture.open) {
        gesture.open = chains.begin({ reason: "drag", source: "pointer" });
      }
      editor.setSample(row.id, shape, { reason: "drag", source: "pointer" });
    },
    [chains, editor, row.id]
  );
  const turned = useCallback(() => {
    const gesture = turning.current;
    if (gesture.open) {
      gesture.open = false;
      chains.end();
    }
  }, [chains]);
  const tune = useCallback((value: number) => turn({ tune: value }), [turn]);
  const decay = useCallback((value: number) => turn({ decay: value }), [turn]);
  if (sound?.kind !== "sample") {
    return null;
  }
  return (
    <div
      aria-label={row.name}
      className="flex shrink-0 justify-around gap-2 border-t px-2 py-2.5"
      role="group"
    >
      <div className="flex flex-col items-center gap-0.5">
        <Knob
          anchor={0}
          aria-label="Tune"
          formatValue={semitones}
          max={24}
          min={-24}
          onValueChange={tune}
          onValueCommit={turned}
          size="sm"
          step={1}
          value={sound.tune}
        />
        <span aria-hidden="true" className="text-[10px] text-muted-foreground">
          Tune
        </span>
      </div>
      <div className="flex flex-col items-center gap-0.5">
        <Knob
          aria-label="Decay"
          formatValue={seconds}
          max={4}
          min={0.02}
          onValueChange={decay}
          onValueCommit={turned}
          scale="log"
          size="sm"
          step={0.001}
          value={sound.decay}
        />
        <span aria-hidden="true" className="text-[10px] text-muted-foreground">
          Decay
        </span>
      </div>
    </div>
  );
}

/** The panel of the row chosen, under the pads: its instrument's controls, kept on its chain, or its recording's tune and decay. */
function PadPanel({
  chains,
  chosen,
  controlsOf,
  editor,
  levels,
  rows,
  tracks,
}: Pick<
  Kit,
  "chains" | "chosen" | "controlsOf" | "levels" | "rows" | "tracks"
> & { editor: Rows }) {
  const picked = String(useChosenRow(chosen));
  const sound = useRowControls({ controlsOf, tracks }, picked);
  const row = useRows({ rows, tracks }).find((each) => each.id === picked);
  if (sound) {
    return (
      <PadControls
        key={sound.controls.panel.id}
        levels={levels}
        sound={sound}
      />
    );
  }
  return row ? <SamplePanel chains={chains} editor={editor} row={row} /> : null;
}

/**
 * Changes a face makes, a turn of one of its knobs one step of undo: the
 * chains' gesture opens at its first change and ends as the pointer or the
 * key is let go, or a moment after its last change, as a wheel's turn ends.
 */
function useFaceGesture(chains: DeviceChains) {
  const gesture = useRef<{
    open: boolean;
    timer?: ReturnType<typeof setTimeout>;
  }>({ open: false });
  const end = useCallback(() => {
    const held = gesture.current;
    clearTimeout(held.timer);
    window.removeEventListener("pointerup", end, true);
    window.removeEventListener("keyup", end, true);
    if (held.open) {
      held.open = false;
      chains.end();
    }
  }, [chains]);
  useEffect(() => end, [end]);
  return useCallback(
    (apply: () => void) => {
      const held = gesture.current;
      if (!held.open) {
        held.open = chains.begin({ reason: "drag", source: "pointer" });
        window.addEventListener("pointerup", end, true);
        window.addEventListener("keyup", end, true);
      }
      apply();
      clearTimeout(held.timer);
      held.timer = setTimeout(end, 400);
    },
    [chains, end]
  );
}

/** An effect on the row chosen, folded to its name, or drawn with its device's own face, set as it is turned. */
function EffectFace({
  chains,
  device,
}: Pick<Kit, "chains"> & { device: TrackDevice }) {
  const Face = EFFECT_FACES[device.device];
  const entry = findDevice(device.device);
  const name = entry?.device.name ?? device.device;
  const [open, setOpen] = useState(false);
  // The focus goes with a fold or an unfold to the button that undoes it, once it is drawn: a face loads the first time it opens.
  const toggled = useRef(false);
  const toggle = useCallback(() => {
    toggled.current = true;
    setOpen((was) => !was);
  }, []);
  const focusOnToggle = useCallback((button: HTMLButtonElement | null) => {
    if (button && toggled.current) {
      toggled.current = false;
      button.focus();
    }
  }, []);
  // As the engine plays it: a parameter the state was saved without, at its default.
  const shown = useMemo(
    () =>
      entry
        ? (entry.device.sanitize(device.state) as Readonly<
            Record<string, ParameterValue>
          >)
        : device.state,
    [device.state, entry]
  );
  const turn = useFaceGesture(chains);
  const change = useCallback(
    (state: Readonly<Record<string, ParameterValue>>) =>
      turn(() => {
        chains.set(KIT_TRACK, device.id, state, {
          reason: "face",
          source: "pointer",
        });
      }),
    [chains, device.id, turn]
  );
  if (!Face) {
    return null;
  }
  return open ? (
    // Its face loads the first time an effect of its kind opens.
    <Suspense fallback={null}>
      <Face className="w-full" onValueChange={change} value={shown}>
        <Button
          aria-expanded
          aria-label={`Fold ${name}`}
          onClick={toggle}
          ref={focusOnToggle}
          size="icon-sm"
          variant="ghost"
        >
          <GlyphIcon aria-hidden="true" className="size-4" glyph={chevronUp} />
        </Button>
      </Face>
    </Suspense>
  ) : (
    <Button
      aria-expanded={false}
      className="w-full justify-start"
      onClick={toggle}
      ref={focusOnToggle}
      variant="outline"
    >
      {entry?.device.glyph ? (
        <GlyphIcon
          aria-hidden="true"
          className="size-4"
          data-icon="inline-start"
          glyph={entry.device.glyph}
        />
      ) : null}
      <span className="min-w-0 flex-1 truncate text-start">{name}</span>
      <GlyphIcon
        aria-hidden="true"
        className="size-4"
        data-icon="inline-end"
        glyph={chevronDown}
      />
    </Button>
  );
}

/** The effects on the row chosen, past its instrument, under the row's panel: each folded to its name, and opened to its device's own face. */
function RowEffects({
  chains,
  chosen,
  rows,
  tracks,
}: Pick<Kit, "chains" | "chosen" | "rows" | "tracks">) {
  const picked = String(useChosenRow(chosen));
  const row = useRows({ rows, tracks }).find((each) => each.id === picked);
  const effects = row?.devices.filter((device) => !device.instrument) ?? [];
  // Under the pattern where the block is narrow: a pad struck that has effects never moves the grid.
  return effects.length > 0 ? (
    <div className="flex shrink-0 flex-col gap-2 border-t p-2 @max-4xl/views:order-last @max-4xl/views:px-3">
      {effects.map((device) => (
        <EffectFace chains={chains} device={device} key={device.id} />
      ))}
    </div>
  ) : null;
}

/** The sounds a row can play, as items of a menu: the Drum Synth's voices, then the instruments. */
function SoundItems({
  onPick,
  sounds,
}: {
  onPick: (sound: RowSound) => void;
  sounds: readonly RowSound[];
}) {
  const voices = sounds.filter((sound) => sound.voice);
  const instruments = sounds.filter((sound) => !sound.voice);
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel>Drum Synth</DropdownMenuLabel>
        {voices.map((sound) => (
          <SoundItem key={sound.label} onPick={onPick} sound={sound} />
        ))}
      </DropdownMenuGroup>
      {instruments.length > 0 ? (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Instruments</DropdownMenuLabel>
            {instruments.map((sound) => (
              <SoundItem key={sound.label} onPick={onPick} sound={sound} />
            ))}
          </DropdownMenuGroup>
        </>
      ) : null}
    </>
  );
}

function SoundItem({
  onPick,
  sound,
}: {
  onPick: (sound: RowSound) => void;
  sound: RowSound;
}) {
  const pick = useCallback(() => onPick(sound), [onPick, sound]);
  return <DropdownMenuItem onSelect={pick}>{sound.label}</DropdownMenuItem>;
}

/** A name being typed, a row's or a pattern's: Enter or leaving keeps it, Escape takes it back. */
function NameField({
  className = "h-7 w-24 min-w-0 px-1.5 text-xs",
  name,
  onDone,
  onRename,
}: {
  className?: string;
  name: string;
  onDone: () => void;
  onRename: (name: string) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const keep = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      const next = event.currentTarget.value.trim();
      if (next && next !== name) {
        onRename(next);
      }
      onDone();
    },
    [name, onDone, onRename]
  );
  const key = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Escape") {
        event.currentTarget.value = name;
      }
      if (event.key === "Enter" || event.key === "Escape") {
        event.preventDefault();
        event.currentTarget.blur();
      }
    },
    [name]
  );
  return (
    <Input
      aria-label={`Name of ${name}`}
      className={className}
      defaultValue={name}
      onBlur={keep}
      onKeyDown={key}
      ref={field}
    />
  );
}

/** A row's menu: renamed, copied, moved, its sound changed, taken away. */
/** A length of a row's menu: the row plays that many steps. */
function LengthItem({
  checked,
  label,
  onPick,
  steps,
}: {
  checked: boolean;
  label: string;
  onPick: (steps: number | "pattern") => void;
  steps: number | "pattern";
}) {
  const pick = useCallback(() => onPick(steps), [onPick, steps]);
  return (
    <DropdownMenuCheckboxItem
      checked={checked}
      closeOnSelect
      onCheckedChange={pick}
    >
      {label}
    </DropdownMenuCheckboxItem>
  );
}

function RowMenu({
  editor,
  first,
  last,
  onFiles,
  only,
  onRename,
  own,
  patternSteps,
  row,
  sounds,
}: {
  editor: Rows;
  first: boolean;
  last: boolean;
  onFiles: (files: File[], row: string) => void;
  only: boolean;
  onRename: () => void;
  /** How many steps the row plays, when fewer than the pattern's. */
  own: number | undefined;
  patternSteps: number;
  row: RackChain;
  sounds: readonly RowSound[];
}) {
  const pick = useRef<(() => void) | null>(null);
  const open = useCallback(() => pick.current?.(), []);
  const picked = useCallback(
    (files: File[]) => onFiles(files, row.id),
    [onFiles, row.id]
  );
  const lengthTo = useCallback(
    (steps: number | "pattern") =>
      editor.length(row.id, steps, { reason: "menu", source: "pointer" }),
    [editor, row.id]
  );
  const by = useMemo(() => ({ reason: "menu", source: "pointer" }), []);
  const duplicate = useCallback(
    () => editor.duplicate(row.id, by),
    [by, editor, row.id]
  );
  const mute = useCallback(
    (muted: boolean) => editor.mix(row.id, { muted }, by),
    [by, editor, row.id]
  );
  const solo = useCallback(
    (soloed: boolean) => editor.mix(row.id, { soloed }, by),
    [by, editor, row.id]
  );
  const up = useCallback(
    () => editor.move(row.id, "up", by),
    [by, editor, row.id]
  );
  const down = useCallback(
    () => editor.move(row.id, "down", by),
    [by, editor, row.id]
  );
  const remove = useCallback(
    () => editor.remove(row.id, by),
    [by, editor, row.id]
  );
  const sound = useCallback(
    (next: RowSound) => editor.sound(row.id, next.label, by),
    [by, editor, row.id]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${row.name} menu`}
        render={
          <Button
            className="size-7 @max-4xl/views:h-6.5 @max-md/views:size-8"
            size="icon-sm"
            variant="ghost"
          />
        }
      >
        <GlyphIcon aria-hidden="true" className="size-4" glyph={ellipsis} />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-48">
        {/* Where the block is too narrow for the strip's switches, these are the row's only ones. */}
        <DropdownMenuGroup>
          <DropdownMenuCheckboxItem
            checked={row.mix?.muted ?? false}
            onCheckedChange={mute}
          >
            Mute
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={row.mix?.soloed ?? false}
            onCheckedChange={solo}
          >
            Solo
          </DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={onRename}>Rename</DropdownMenuItem>
          <DropdownMenuItem onSelect={duplicate}>Duplicate</DropdownMenuItem>
          <DropdownMenuItem disabled={first} onSelect={up}>
            Move up
          </DropdownMenuItem>
          <DropdownMenuItem disabled={last} onSelect={down}>
            Move down
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Sound</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-(--available-height) w-48 overflow-y-auto">
              <SoundItems onPick={sound} sounds={sounds} />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuItem onSelect={open}>Load sample…</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Length</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-(--available-height) w-48 overflow-y-auto">
              <DropdownMenuGroup>
                <LengthItem
                  checked={own === undefined}
                  label={`The pattern's, ${patternSteps}`}
                  onPick={lengthTo}
                  steps="pattern"
                />
                {ROW_LENGTHS.filter((steps) => steps < patternSteps).map(
                  (steps) => (
                    <LengthItem
                      checked={own === steps}
                      key={steps}
                      label={`${steps} steps`}
                      onPick={lengthTo}
                      steps={steps}
                    />
                  )
                )}
              </DropdownMenuGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            disabled={only}
            onSelect={remove}
            variant="destructive"
          >
            Remove
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
      <FilePicker onFiles={picked} open={pick} />
    </DropdownMenu>
  );
}

/**
 * A row's strip beside its steps: mute and solo, its volume and pan, its
 * name, which chooses it, and its menu. A double press or F2 on its name
 * names it in place; a drag of its name up or down moves it, and so do Alt
 * and the arrows. A knob's turn is one step of undo.
 */
function RowStrip({
  chains,
  chosen,
  editor,
  first,
  last,
  onDrag,
  onFiles,
  only,
  own,
  patternSteps,
  picked,
  row,
  sounds,
}: Pick<Kit, "chains" | "chosen"> & {
  editor: Rows;
  first: boolean;
  last: boolean;
  /** A press on the row's name, which a drag goes on from. */
  onDrag: (event: PointerEvent<HTMLButtonElement>, row: RackChain) => void;
  onFiles: (files: File[], row: string) => void;
  only: boolean;
  own: number | undefined;
  patternSteps: number;
  picked: boolean;
  row: RackChain;
  sounds: readonly RowSound[];
}) {
  const drop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (carriesFiles(event)) {
        event.preventDefault();
        onFiles([...event.dataTransfer.files], row.id);
      }
    },
    [onFiles, row.id]
  );
  const [naming, setNaming] = useState(false);
  const mix = { gain: 1, muted: false, pan: 0, soloed: false, ...row.mix };
  const by = useMemo(() => ({ reason: "strip", source: "pointer" }), []);
  const choose = useCallback(
    () => chosen.set(row.id, { reason: "row", source: "pointer" }),
    [chosen, row.id]
  );
  const name = useCallback(() => setNaming(true), []);
  const named = useCallback(() => setNaming(false), []);
  const rename = useCallback(
    (next: string) => editor.rename(row.id, next, by),
    [by, editor, row.id]
  );
  const keys = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "F2") {
        event.preventDefault();
        setNaming(true);
        return;
      }
      if (
        event.altKey &&
        (event.key === "ArrowUp" || event.key === "ArrowDown")
      ) {
        event.preventDefault();
        editor.move(row.id, event.key === "ArrowUp" ? "up" : "down", {
          reason: "keyboard",
          source: "keyboard",
        });
      }
    },
    [editor, row.id]
  );
  const mute = useCallback(
    (pressed: boolean) => editor.mix(row.id, { muted: pressed }, by),
    [by, editor, row.id]
  );
  const solo = useCallback(
    (pressed: boolean) => editor.mix(row.id, { soloed: pressed }, by),
    [by, editor, row.id]
  );
  // A knob's turn is one step: the chains' gesture opens at its first change and closes at its commit.
  const turning = useRef<{ open: boolean }>({ open: false });
  const turn = useCallback(
    (patch: { gain?: number; pan?: number }) => {
      const gesture = turning.current;
      if (!gesture.open) {
        gesture.open = chains.begin({ reason: "drag", source: "pointer" });
      }
      editor.mix(row.id, patch, by);
    },
    [by, chains, editor, row.id]
  );
  const turned = useCallback(() => {
    const gesture = turning.current;
    if (gesture.open) {
      gesture.open = false;
      chains.end();
    }
  }, [chains]);
  const gain = useCallback((value: number) => turn({ gain: value }), [turn]);
  const pan = useCallback((value: number) => turn({ pan: value }), [turn]);
  const press = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => onDrag(event, row),
    [onDrag, row]
  );
  return (
    <div
      aria-label={`${row.name} row`}
      className="sticky start-0 z-10 flex shrink-0 items-center gap-1 self-stretch bg-background ps-1 pe-1"
      data-chosen={picked ? "" : undefined}
      data-slot="drum-row-strip"
      onDragOver={takeFiles}
      onDrop={drop}
      role="group"
    >
      <Toggle
        aria-label={`Mute ${row.name}`}
        className="h-7 min-w-7 px-0 text-xs @max-4xl/views:h-6.5 @max-md/views:hidden"
        onPressedChange={mute}
        pressed={mix.muted}
        size="sm"
        variant="outline"
      >
        M
      </Toggle>
      <Toggle
        aria-label={`Solo ${row.name}`}
        className="h-7 min-w-7 px-0 text-xs @max-4xl/views:h-6.5 @max-md/views:hidden"
        onPressedChange={solo}
        pressed={mix.soloed}
        size="sm"
        variant="outline"
      >
        S
      </Toggle>
      <div className="contents @max-5xl/views:hidden">
        <Knob
          aria-label={`${row.name} volume`}
          formatValue={decibels}
          max={2}
          min={0}
          onValueChange={gain}
          onValueCommit={turned}
          size="xs"
          step={0.01}
          value={mix.gain}
          valueLabel="hidden"
        />
        <Knob
          anchor={0}
          aria-label={`${row.name} pan`}
          formatValue={formatPan}
          max={1}
          min={-1}
          onValueChange={pan}
          onValueCommit={turned}
          size="xs"
          step={0.01}
          value={mix.pan}
          valueLabel="hidden"
        />
      </div>
      {naming ? (
        <NameField name={row.name} onDone={named} onRename={rename} />
      ) : (
        <button
          aria-pressed={picked}
          className="h-7 w-24 min-w-0 @max-4xl/views:h-6.5 @max-md/views:h-8 @max-md/views:w-18 cursor-grab truncate rounded-md px-1.5 text-start text-muted-foreground text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-muted aria-pressed:text-foreground"
          onClick={choose}
          onDoubleClick={name}
          onKeyDown={keys}
          onPointerDown={press}
          type="button"
        >
          {row.name}
        </button>
      )}
      <RowMenu
        editor={editor}
        first={first}
        last={last}
        onFiles={onFiles}
        only={only}
        onRename={name}
        own={own}
        patternSteps={patternSteps}
        row={row}
        sounds={sounds}
      />
    </div>
  );
}

/** Adds a row playing the sound picked, and chooses it. */
function AddRow({
  chosen,
  editor,
  onFiles,
}: Pick<Kit, "chosen"> & {
  editor: Rows;
  onFiles: (files: File[]) => void;
}) {
  const sounds = useMemo(() => editor.sounds(), [editor]);
  const pick = useRef<(() => void) | null>(null);
  const open = useCallback(() => pick.current?.(), []);
  const add = useCallback(
    (sound: RowSound) => {
      const done = editor.add(sound.label, undefined, {
        reason: "menu",
        source: "pointer",
      }) as { ok: boolean; row?: string };
      if (done.ok && done.row) {
        chosen.set(done.row, { reason: "row", source: "pointer" });
      }
    },
    [chosen, editor]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-agent-hidden=""
        render={<Button size="default" variant="outline" />}
      >
        <GlyphIcon
          aria-hidden="true"
          className="size-4"
          data-icon="inline-start"
          glyph={plus}
        />
        Add row
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-(--available-height) w-48 overflow-y-auto">
        <SoundItems onPick={add} sounds={sounds} />
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={open}>From a file…</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
      <FilePicker onFiles={onFiles} open={pick} />
    </DropdownMenu>
  );
}

/** The patterns as a view follows them: the list, and the one shown. */
function usePatterns(patterns: Patterns) {
  const list = useSyncExternalStore(
    patterns.subscribe,
    patterns.get,
    patterns.get
  );
  const shown = useSyncExternalStore(
    patterns.subscribe,
    patterns.shown,
    patterns.shown
  );
  return { list, shown };
}

/** The menu of the pattern shown: renamed, copied, cleared, taken away. */
function PatternMenu({
  empty,
  name,
  only,
  onRename,
  patterns,
  shown,
}: {
  empty: boolean;
  name: string;
  only: boolean;
  onRename: () => void;
  patterns: Patterns;
  shown: string;
}) {
  const by = useMemo(() => ({ reason: "menu", source: "pointer" }), []);
  const duplicate = useCallback(
    () => patterns.duplicate(shown, by),
    [by, patterns, shown]
  );
  const clear = useCallback(
    () => patterns.clear(shown, by),
    [by, patterns, shown]
  );
  const remove = useCallback(
    () => patterns.remove(shown, by),
    [by, patterns, shown]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${name} menu`}
        render={<Button size="icon" variant="ghost" />}
      >
        <GlyphIcon aria-hidden="true" className="size-4" glyph={ellipsis} />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={onRename}>Rename</DropdownMenuItem>
          <DropdownMenuItem onSelect={duplicate}>Duplicate</DropdownMenuItem>
          <DropdownMenuItem disabled={empty} onSelect={clear}>
            Clear
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            disabled={only}
            onSelect={remove}
            variant="destructive"
          >
            Remove
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The patterns, a button each, the one shown pressed: a press shows one, the
 * one the grid edits and the transport plays; a double press or F2 names it
 * in place. Beside them, a button that adds one and the menu of the one
 * shown. Each change but a show is one step of undo.
 */
function PatternBar({ patterns }: Pick<Kit, "patterns">) {
  const { list, shown } = usePatterns(patterns);
  const [naming, setNaming] = useState(false);
  const current = list.find((each) => each.id === shown);
  const show = useCallback(
    (values: string[], details: { reason: string; source?: string }) => {
      const [value] = values;
      if (value) {
        patterns.show(value, {
          reason: details.reason,
          source: details.source,
        });
      }
    },
    [patterns]
  );
  const add = useCallback(
    () => patterns.add(undefined, { reason: "button", source: "pointer" }),
    [patterns]
  );
  const name = useCallback(() => setNaming(true), []);
  const named = useCallback(() => setNaming(false), []);
  const rename = useCallback(
    (next: string) =>
      patterns.rename(shown, next, { reason: "name", source: "keyboard" }),
    [patterns, shown]
  );
  const keys = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "F2") {
      event.preventDefault();
      setNaming(true);
    }
  }, []);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      <ToggleGroup
        aria-label="Patterns"
        className="flex-wrap"
        data-agent-hidden=""
        deselectable={false}
        onValueChange={show}
        value={[shown]}
        variant="outline"
      >
        {list.map((each) =>
          naming && each.id === shown ? (
            <NameField
              className="w-20 min-w-0"
              key={each.id}
              name={each.name}
              onDone={named}
              onRename={rename}
            />
          ) : (
            <ToggleGroupItem
              dir="auto"
              key={each.id}
              onDoubleClick={each.id === shown ? name : undefined}
              onKeyDown={each.id === shown ? keys : undefined}
              value={each.id}
            >
              {each.name}
            </ToggleGroupItem>
          )
        )}
      </ToggleGroup>
      <Button
        aria-label="Add pattern"
        data-agent-hidden=""
        onClick={add}
        size="icon"
        variant="outline"
      >
        <GlyphIcon aria-hidden="true" className="size-4" glyph={plus} />
      </Button>
      {current ? (
        <div className="contents" data-agent-hidden>
          <PatternMenu
            empty={current.items.length === 0}
            name={current.name}
            only={list.length === 1}
            onRename={name}
            patterns={patterns}
            shown={shown}
          />
        </div>
      ) : null}
    </div>
  );
}

/** The pattern's head over the grid: the patterns, the beat by name as a menu of the beats, the pattern's length, a field with 16, 32, 48 and 64 steps at hand, its swing, and the velocity the computer's keys strike at. */
function PatternHead({
  beatPreset,
  chosen,
  editor,
  length,
  onFiles,
  patterns,
  swing,
  velocity,
}: Pick<
  Kit,
  "beatPreset" | "chosen" | "length" | "patterns" | "swing" | "velocity"
> & {
  editor: Rows;
  onFiles: (files: File[]) => void;
}) {
  const { field: lengthField } = useParameter(length);
  const { field: swingField } = useParameter(swing);
  const { field: velocityField } = useParameter(velocity);
  const steps = String(lengthField.value);
  const choose = useCallback(
    (values: string[], details: { reason: string; source?: string }) => {
      const [value] = values;
      if (value) {
        length.set(Number(value), {
          reason: details.reason,
          source: details.source,
        });
      }
    },
    [length]
  );
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 p-3 @max-4xl/views:py-2">
      <PatternBar patterns={patterns} />
      <ChoiceMenu parameter={beatPreset} />
      <AddRow chosen={chosen} editor={editor} onFiles={onFiles} />
      <div className="contents @max-4xl/views:flex @max-4xl/views:w-full @max-4xl/views:gap-3 @max-xs/views:flex-col @max-xs/views:gap-2">
        <div className={cn(FIELD_CLASS, "w-40")} data-agent-hidden>
          <ParameterField {...lengthField} />
        </div>
        <ToggleGroup
          aria-label="Lengths at hand"
          className="@max-4xl/views:hidden"
          data-agent-hidden=""
          deselectable={false}
          onValueChange={choose}
          value={[steps]}
          variant="outline"
        >
          {LENGTHS.map((each) => (
            <ToggleGroupItem dir="auto" key={each} value={String(each)}>
              {each}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className={cn(FIELD_CLASS, "w-32")} data-agent-hidden>
          <ParameterField {...swingField} />
        </div>
        <div
          className={cn(FIELD_CLASS, "w-32 @max-md/views:hidden")}
          data-agent-hidden
        >
          <ParameterField {...velocityField} />
        </div>
      </div>
    </div>
  );
}

/** The pattern's grid, filling the room under its head: a row of steps per pad, the rows sharing its height, each step fainter the softer it plays, the velocities of the pad chosen under its row, the step the transport plays marked. */
function Grid({
  chains,
  chosen,
  editor,
  onFiles,
  pattern,
  rows,
  tracks,
  transport,
}: Pick<
  Kit,
  "chains" | "chosen" | "pattern" | "rows" | "tracks" | "transport"
> & {
  editor: Rows;
  onFiles: (files: File[], row: string) => void;
}) {
  const { lanes, sequencer, timeline } = useSequence(pattern);
  const picked = useChosenRow(chosen);
  const list = useRows({ rows, tracks });
  const patternSteps = Math.round(timeline.duration / timeline.snapStep);
  const row = list.findIndex((each) => each.id === picked);
  const playhead = useMemo(() => playheadOf(transport), [transport]);
  const sounds = useMemo(() => editor.sounds(), [editor]);
  // A row dragged by its name: the rows slide aside, its name follows the pointer, and it lands where it is let go.
  const [lifted, setLifted] = useState<{
    left: number;
    name: string;
    top: number;
  } | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const drag = useCallback(
    (event: PointerEvent<HTMLButtonElement>, dragged: RackChain) => {
      const lined = event.currentTarget.closest<HTMLElement>(
        '[data-slot="sequencer-row"]'
      )?.parentElement;
      const from = list.findIndex((each) => each.id === dragged.id);
      if (event.button !== 0 || !lined || from === -1 || list.length < 2) {
        return;
      }
      event.preventDefault();
      const { clientX, clientY } = event;
      startSortableDrag({
        axis: "y",
        event: event.nativeEvent,
        free: true,
        from,
        ghost: () => ghost.current,
        items: [
          ...lined.querySelectorAll<HTMLElement>(
            ':scope > [data-slot="sequencer-row"]'
          ),
        ],
        // In the frame the rows settle, the new order is there: one without it would jump.
        onEnd: (landed) =>
          flushSync(() => {
            setLifted(null);
            if (landed !== null) {
              editor.move(dragged.id, landed, {
                reason: "drag",
                source: "pointer",
              });
            }
          }),
        onLift: () =>
          setLifted({
            left: clientX - NAME_LEAD,
            name: dragged.name,
            top: clientY - NAME_LEAD,
          }),
        scroller: null,
      });
    },
    [editor, list]
  );
  const strip = useCallback(
    (index: number) => {
      const each = list[index];
      return each ? (
        <RowStrip
          chains={chains}
          chosen={chosen}
          editor={editor}
          first={index === 0}
          last={index === list.length - 1}
          onDrag={drag}
          onFiles={onFiles}
          only={list.length === 1}
          own={lanes.find((lane) => lane.id === each.id)?.steps}
          patternSteps={patternSteps}
          picked={each.id === picked}
          row={each}
          sounds={sounds}
        />
      ) : null;
    },
    [
      chains,
      chosen,
      drag,
      editor,
      lanes,
      list,
      onFiles,
      patternSteps,
      picked,
      sounds,
    ]
  );
  return (
    <>
      {/* Its time runs left to right, right to left too. A pattern longer than its room scrolls across under the rows' names. */}
      <div className="ms-2 min-h-0 flex-1 overflow-auto pe-3 pb-3 @max-4xl/views:pb-2">
        <Sequencer
          dir="ltr"
          {...sequencer}
          beatEvery={4}
          className="min-h-full w-max min-w-full @max-4xl/views:gap-1 [&_[data-recorded]]:bg-destructive/70! [&_[data-slot=sequencer-cell]]:h-auto [&_[data-slot=sequencer-cell]]:min-h-6 [&_[data-slot=sequencer-cells]]:auto-cols-[minmax(0.625rem,1fr)] @max-4xl/views:[&_[data-slot=sequencer-cells]]:auto-cols-[minmax(1rem,1fr)] @max-md/views:[&_[data-slot=sequencer-cells]]:auto-cols-[minmax(1.25rem,1fr)] [&_[data-slot=sequencer-cells]:first-child]:flex-1 [&_[data-slot=sequencer-row]]:flex-1 [&_[data-slot=sequencer-steps]]:self-stretch [&_[data-slot=sequencer-velocity]]:h-6"
          renderRowLabel={strip}
          shadeByVelocity
          size="sm"
          source={playhead}
          velocityRow={row}
        />
      </div>
      {lifted
        ? createPortal(
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-50 flex h-7 max-w-48 items-center rounded-md border bg-popover px-2.5 font-medium text-popover-foreground text-xs shadow-lg"
              ref={ghost}
              style={{ left: lifted.left, top: lifted.top }}
            >
              <span className="truncate">{lifted.name}</span>
            </div>,
            document.body
          )
        : null}
    </>
  );
}

/**
 * A step sequencer: its rows are the chains of a drum rack, nine to start, each
 * a Drum Synth, struck as pads by a pointer, the computer's keys (three rows
 * of three from Q, by their place), a MIDI device (by the General MIDI notes)
 * and an agent, the hats cutting each other short; the panel of the row
 * chosen under them, with the faces of its effects; beside them the patterns,
 * one shown and played at a time, each 1 to 64 steps a row, a row looping at
 * a length of its own when its menu gives one, moved by a drag of its name,
 * a step on or off by a press, a stroke, a key or the agent, the velocities
 * of the row chosen under it, played in a loop by the transport with its
 * swing, and recorded from the pads struck while it plays. A kit chosen by
 * name puts its rows back, a beat its steps; every change is a step of undo.
 * Space plays and stops, L switches the loop, F9 records. An agent strikes
 * the pads, edits the pattern, adds, copies, moves and sets the rows through
 * the chains, and runs the transport through the page's agent.
 */
export default function BlockStepSequencer() {
  const kit = useMemo(
    () => createKit(undefined, {}, { devices: KIT_DEVICES }),
    []
  );
  const {
    beatPreset,
    chosen,
    history,
    kitPreset,
    length,
    levels,
    meter,
    pads,
    pattern,
    recording,
    swing,
    transport,
    velocity,
  } = kit;
  const layout = useKeyboardLayout();
  const load = useLoadSample(kit);
  const loadOnRow = useCallback(
    (files: File[], row: string) => {
      load(files, row).catch(() => undefined);
    },
    [load]
  );
  const loadAsRow = useCallback(
    (files: File[]) => {
      load(files).catch(() => undefined);
    },
    [load]
  );
  // The rack the rows start as: the sound follows it from there.
  const sound = useMemo(
    () =>
      createKitSound(kit.rack(), {
        context: () => webAudio.getContext(),
        find: findDevice,
        levels,
      }),
    [kit, levels]
  );
  useEffect(() => () => sound.dispose(), [sound]);
  useEffect(() => () => recording.destroy(), [recording]);
  // Heard as it is struck, as the transport plays the pattern, and as the rows change; the row chosen metered.
  useEffect(() => pads.onNote(sound.play), [pads, sound]);
  // What the agent strikes said to a screen reader, the pads struck together at once.
  useEffect(() => sayNotes(pads), [pads]);
  useEffect(() => followRows(sound, kit), [kit, sound]);
  useEffect(() => {
    const measure = () => sound.meter(String(chosen.get()));
    measure();
    return chosen.subscribe(measure);
  }, [chosen, sound]);
  useEffect(
    () => playPattern(sound, { pattern, swing, transport }),
    [pattern, sound, swing, transport]
  );
  // The pad a person strikes on the pads is the one chosen.
  useEffect(() => choosePadsStruck({ chosen, pads }), [chosen, pads]);
  // The page's MIDI devices strike the pads while the MIDI toggle is on; the browser asks for them the first time.
  const midi = useMemo(() => createMidiInput(), []);
  const [listening, setListening] = useState(false);
  useEffect(() => {
    if (!listening) {
      return;
    }
    midi.connect().catch(() => undefined);
    return () => midi.disconnect();
  }, [listening, midi]);
  useEffect(() => bindMidiKeys(midi, { trigger: pads }), [midi, pads]);
  // The transport's keys over the block, and the steps of the pass being recorded marked on the grid.
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = panel.current;
    if (!element) {
      return;
    }
    const stops = [
      bindTransportKeys(element, { meter, recording, transport }),
      bindRecordingSteps(
        element,
        recording,
        recordedStepsOf({ pads, pattern })
      ),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [meter, pads, pattern, recording, transport]);
  useEffect(() => {
    const agent = pageAgent();
    const stops = [
      agent.register(pads),
      agent.register(velocity),
      agent.register(pattern),
      // The patterns, which the agent adds, copies, clears, names, takes away and shows by name.
      agent.register(kit.patterns),
      agent.register(chosen),
      agent.register(kitPreset),
      agent.register(beatPreset),
      agent.register(length),
      agent.register(swing),
      agent.register(transport),
      agent.register(recording),
      agent.register(levels),
      // The rows, which the agent adds, copies, moves, names, mixes and sounds by name.
      agent.register(kit.rowsEditor),
      // The panel and the controls of the row chosen, as it is chosen: the next step of the same call reaches them.
      followChoice(chosen, (id) => {
        const rowControls = kit.controlsOf(id);
        if (!rowControls) {
          return;
        }
        const { controls, pan } = rowControls;
        const registered = [controls.panel, ...controls.parameters, pan].map(
          (model) => agent.register(model)
        );
        return () => {
          for (const stop of registered) {
            stop();
          }
        };
      }),
    ];
    return () => {
      transport.stop();
      for (const stop of stops) {
        stop();
      }
    };
  }, [
    beatPreset,
    chosen,
    kit,
    kitPreset,
    length,
    levels,
    pads,
    pattern,
    recording,
    swing,
    transport,
    velocity,
  ]);

  return (
    <div className="cn-audio-panel flex h-full min-h-68 w-full min-w-0 flex-col overflow-hidden border bg-background">
      <KitBar
        history={history}
        meter={meter}
        recording={recording}
        transport={transport}
      />
      {/* The pads beside the pattern; where the block is narrower, a strip over it, the pattern across the whole width. */}
      <div className="@container/views flex min-h-0 flex-1 flex-col">
        <div
          className="flex min-h-0 flex-1 @max-4xl/views:flex-col @max-4xl/views:overflow-y-auto"
          ref={panel}
        >
          <div className="flex w-76 shrink-0 flex-col overflow-y-auto border-e @max-4xl/views:contents">
            <KitHead
              kitPreset={kitPreset}
              listening={listening}
              midi={midi}
              onListeningChange={setListening}
            />
            <div className="min-h-32 shrink basis-76 p-3 @max-4xl/views:min-h-0 @max-4xl/views:shrink-0 @max-4xl/views:basis-auto @max-4xl/views:py-2">
              <Pads
                chosen={chosen}
                layout={layout}
                onFiles={loadOnRow}
                pads={pads}
                velocity={velocity}
              />
            </div>
            <PadPanel
              chains={kit.chains}
              chosen={chosen}
              controlsOf={kit.controlsOf}
              editor={kit.rowsEditor}
              levels={levels}
              rows={kit.rows}
              tracks={kit.tracks}
            />
            <RowEffects
              chains={kit.chains}
              chosen={chosen}
              rows={kit.rows}
              tracks={kit.tracks}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col @max-4xl/views:flex-[1_0_auto] @max-4xl/views:border-t">
            <PatternHead
              beatPreset={beatPreset}
              chosen={chosen}
              editor={kit.rowsEditor}
              length={length}
              onFiles={loadAsRow}
              patterns={kit.patterns}
              swing={swing}
              velocity={velocity}
            />
            <Grid
              chains={kit.chains}
              chosen={chosen}
              editor={kit.rowsEditor}
              onFiles={loadOnRow}
              pattern={pattern}
              rows={kit.rows}
              tracks={kit.tracks}
              transport={transport}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
