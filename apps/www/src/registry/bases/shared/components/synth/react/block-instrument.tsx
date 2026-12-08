import { glyphs } from "@audio-ui/icons";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ParameterField } from "@/components/audio-ui/parameter-field";
import { IconPlaceholder } from "@/components/icon-placeholder";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Toggle } from "@/components/ui/toggle";
import { createMidiInput, type MidiInput } from "@/engine/midi";
import { pageAgent } from "@/models/agent";
import {
  useKeyboardLayout,
  useParameter,
  useToggle,
  useTrigger,
} from "@/models/react";
import { createLevels } from "@/models/signal/levels";
import {
  bindComputerKeys,
  computerKeyLetters,
} from "@/models/trigger/computer-keys";
import { bindMidiKeys } from "@/models/trigger/midi-keys";
import { sayNotes } from "@/models/trigger/said";
import { bindSustain } from "@/models/trigger/sustain";
import { bindFold, FOLD_HEAD, FOLD_ITEM } from "@/models/view/fold";
import { pianoParts } from "@/registry/bases/shared/audio-ui/elements/piano";
import { HistoryButtons } from "@/registry/bases/shared/audio-ui/panels/history-buttons";
import { InstrumentPanel } from "@/registry/bases/shared/audio-ui/panels/instrument-panel";
import { MidiToggle } from "@/registry/bases/shared/audio-ui/panels/midi-toggle";
import {
  createPlaying,
  createSynths,
  followInstrument,
  INSTRUMENT,
  INSTRUMENTS,
  movesOf,
  type Playing,
  type Synth,
} from "@/registry/lib/devices/instrument-controls";
import { createInstrumentSound } from "@/registry/lib/devices/instrument-sound";
import { cn } from "@/registry/lib/utils";
import { webAudio } from "@/registry/lib/web-audio";
import { Piano as PianoPrimitive } from "@/registry/primitives/piano/react";

/** The octave, the velocity, Hold and MIDI: what the bar folds into its ⋯ popover, from the last, while its row has no room for them. */
const BAR_ITEMS = 4;

/** What the ⋯ button of the bar is called, and its popover. */
const MORE_LABEL = "More controls";

/** A name in the bar as the button that opens its menu, as tall as the line it sits on. */
const MENU_TRIGGER_CLASS =
  "-mx-1 inline-flex w-fit items-center gap-0.5 rounded-sm px-1 leading-4 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted";

/** The caret after a name in the bar, pointing down to its menu. */
function Caret() {
  return (
    <IconPlaceholder
      aria-hidden="true"
      className="size-3 text-muted-foreground"
      hugeicons="ArrowDown01Icon"
      lucide="ChevronDownIcon"
      phosphor="CaretDownIcon"
      remixicon="RiArrowDownSLine"
      tabler="IconChevronDown"
    />
  );
}

/** The instrument's name as a menu of the five: one chosen plays the keys from then on, the notes sounding going on it. */
function InstrumentMenu({
  instrument,
  name,
}: Pick<Playing, "instrument"> & Pick<Synth, "name">) {
  const value = useSyncExternalStore(
    instrument.subscribe,
    instrument.get,
    instrument.get
  );
  const pick = useCallback(
    (wanted: string, details?: { cancel?: () => void; reason?: string }) => {
      const origin = { reason: details?.reason ?? "menu", source: "user" };
      if (!instrument.set(wanted, origin).ok) {
        details?.cancel?.();
      }
    },
    [instrument]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${instrument.label}: ${name}`}
        className={cn(MENU_TRIGGER_CLASS, "font-medium text-sm")}
        data-agent-hidden=""
        render={<button type="button" />}
      >
        {name}
        <Caret />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={instrument.label} data-agent-hidden="">
        <DropdownMenuRadioGroup onValueChange={pick} value={String(value)}>
          {INSTRUMENTS.map(({ device, id }) => (
            <DropdownMenuRadioItem closeOnSelect key={id} value={id}>
              {device.name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The instrument's preset by name as a menu of its presets, a star after it once a control moved since it was loaded: one loaded is a step of undo. */
function PresetMenu({ presets }: Pick<Synth, "presets">) {
  const preset = useSyncExternalStore(
    presets.subscribe,
    presets.get,
    presets.get
  );
  const edited = useSyncExternalStore(
    presets.subscribe,
    presets.edited,
    presets.edited
  );
  const load = useCallback(
    (wanted: string, details?: { cancel?: () => void; reason?: string }) => {
      const origin = { reason: details?.reason ?? "menu", source: "user" };
      if (!presets.load(wanted, origin).ok) {
        details?.cancel?.();
      }
    },
    [presets]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${presets.label}: ${preset}${edited ? ", edited" : ""}`}
        className={cn(MENU_TRIGGER_CLASS, "text-muted-foreground text-xs")}
        data-agent-hidden=""
        render={<button type="button" />}
      >
        {preset}
        {edited ? (
          <span aria-hidden="true" title="Edited since it was loaded">
            *
          </span>
        ) : null}
        <Caret />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={presets.label} data-agent-hidden="">
        <DropdownMenuRadioGroup onValueChange={load} value={preset}>
          {presets.names.map((each) => (
            <DropdownMenuRadioItem closeOnSelect key={each} value={each}>
              {each}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The bar over the instrument: its name, a menu of the five, and its preset's
 * under it, a menu of its presets, then the octave and the velocity of the
 * computer's keys, each with the keys that move it, Hold, and whether the
 * MIDI devices play, on one row, the last of them in a ⋯ popover while the
 * row has no room for them. The keys are written as the page's keyboard
 * layout writes them, and left out where the bar is narrow.
 */
function Bar({
  hold,
  instrument,
  layout,
  listening,
  midi,
  octave,
  onListeningChange,
  synth,
  velocity,
}: Omit<Playing, "keys"> & {
  layout?: ReadonlyMap<string, string>;
  listening: boolean;
  midi: MidiInput;
  onListeningChange: (listening: boolean) => void;
  synth: Synth;
}) {
  const { field: octaveField } = useParameter(octave);
  const { field: velocityField } = useParameter(velocity);
  const holding = useToggle(hold);
  const moves = movesOf(layout);
  const row = useRef<HTMLDivElement>(null);
  const [kept, setKept] = useState(BAR_ITEMS);
  useEffect(
    () => (row.current ? bindFold(row.current, BAR_ITEMS, setKept) : undefined),
    []
  );
  const fields = [
    { field: octaveField, keys: moves.octave },
    { field: velocityField, keys: moves.velocity },
  ];
  const items = [
    ...fields.map(({ field, keys }, index) => (
      <div
        className="flex shrink-0 items-center gap-1.5"
        key={field.label}
        {...{ [FOLD_ITEM]: index }}
      >
        <div className="w-32" data-agent-hidden>
          <ParameterField {...field} />
        </div>
        {keys.map((key) => (
          <kbd
            className="rounded-xs border px-1 font-mono text-[0.625rem] text-muted-foreground @max-[50rem]/bar:hidden"
            key={key}
          >
            {key}
          </kbd>
        ))}
      </div>
    )),
    <Toggle
      {...holding}
      className="shrink-0"
      key="hold"
      variant="outline"
      {...{ [FOLD_ITEM]: fields.length }}
    >
      <GlyphIcon glyph={glyphs.sustain} />
      Hold
    </Toggle>,
    <MidiToggle
      key="midi"
      listening={listening}
      midi={midi}
      onListeningChange={onListeningChange}
      {...{ [FOLD_ITEM]: fields.length + 1 }}
    />,
  ];
  return (
    <div className="flex min-w-0 items-center gap-4" ref={row}>
      <span
        className="flex shrink-0 flex-col items-start"
        {...{ [FOLD_HEAD]: "" }}
      >
        <InstrumentMenu instrument={instrument} name={synth.name} />
        <PresetMenu presets={synth.presets} />
      </span>
      {items.slice(0, kept)}
      {kept < items.length ? (
        <Popover>
          <PopoverTrigger
            aria-label={MORE_LABEL}
            data-agent-hidden=""
            render={<Button size="icon" variant="outline" />}
          >
            <IconPlaceholder
              aria-hidden="true"
              className="size-4"
              hugeicons="MoreHorizontalIcon"
              lucide="EllipsisIcon"
              phosphor="DotsThreeIcon"
              remixicon="RiMoreLine"
              tabler="IconDots"
            />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            aria-label={MORE_LABEL}
            className="w-auto items-start gap-3"
            data-agent-hidden=""
          >
            {items.slice(kept)}
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
}

/** The keyboard across the instrument, flat to its edges, each key the computer's keys play marked with its letter at its foot; the computer's keys play it over the page. */
function Keyboard({
  keys,
  layout,
  octave,
  velocity,
}: Pick<Playing, "keys" | "octave" | "velocity"> & {
  layout?: ReadonlyMap<string, string>;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const { piano } = useTrigger(keys);
  const from = useSyncExternalStore(octave.subscribe, octave.get, octave.get);
  const letters = useMemo(
    () => computerKeyLetters(Number(from), layout),
    [from, layout]
  );
  useEffect(() => {
    const element = panel.current;
    return element
      ? bindComputerKeys(element, { octave, trigger: keys, velocity })
      : undefined;
  }, [keys, octave, velocity]);
  return (
    <div className="h-full" ref={panel}>
      <PianoPrimitive.Root
        {...piano}
        className={cn(
          pianoParts.piano,
          "h-full rounded-none border-0 bg-transparent ring-0 hover:ring-0 active:ring-0 has-focus-visible:ring-0"
        )}
        data-slot="piano"
      >
        {({ pitches }) =>
          pitches.map((pitch) => (
            <PianoPrimitive.Key
              aria-keyshortcuts={letters.get(pitch)}
              className={cn(
                pianoParts["piano-key"],
                "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-1.5 after:text-center after:font-medium after:text-[0.625rem] after:text-[color-mix(in_oklab,var(--piano-key-black)_55%,transparent)] after:content-[attr(data-computer-key)] data-[color=black]:after:text-[color-mix(in_oklab,var(--piano-key-white)_75%,transparent)] data-[selected]:data-[color]:after:text-primary-foreground"
              )}
              data-computer-key={letters.get(pitch)}
              key={pitch}
              pitch={pitch}
            />
          ))
        }
      </PianoPrimitive.Root>
    </div>
  );
}

/**
 * An instrument played and set: one of five, chosen by its name in the bar,
 * heard from a keyboard across the block, which a pointer, the computer's
 * keys, a MIDI device and an agent play, its controls on a panel by group
 * over it, drawn from its description, each change heard as it moves and one
 * step of its own undo, a preset loaded too. The bar holds the octave and the
 * velocity of the computer's keys, and Hold; the output is metered beside
 * the volume. Another instrument chosen plays the notes sounding at once, the
 * keys, the octave and Hold staying; one chosen again has its sound as it was
 * left. The panel is served first and the keyboard takes what it leaves. An
 * agent chooses the instrument, plays the keys, sets the controls, loads the
 * presets and reads the output's level through the page's agent.
 */
export default function BlockInstrument() {
  const playing = useMemo(() => createPlaying(), []);
  const synths = useMemo(() => createSynths(undefined, INSTRUMENT.default), []);
  const { hold, instrument, keys, octave, velocity } = playing;
  const playingId = useSyncExternalStore(
    instrument.subscribe,
    instrument.get,
    instrument.get
  );
  const synth = synths.get(String(playingId));
  const layout = useKeyboardLayout();
  // The synth's output, measured as it sounds: its meter draws it, the agent reads it.
  const levels = useMemo(
    () => createLevels({ id: "output", label: "Output level" }),
    []
  );
  const sound = useMemo(
    () => createInstrumentSound(levels, () => webAudio.getContext()),
    [levels]
  );
  useEffect(() => () => sound.dispose(), [sound]);
  // Heard as it is played, a note let go kept while Hold is on.
  useEffect(() => bindSustain(keys, hold, sound.play), [hold, keys, sound]);
  // What the agent plays said to a screen reader, a chord at once.
  useEffect(() => sayNotes(keys), [keys]);
  // The instrument chosen heard at once, the notes sounding going on it; a control moved heard on them and the next.
  useEffect(
    () =>
      followInstrument(instrument, synths, (next) => {
        sound.use(next.id, next.controls.state());
        return next.controls.subscribe(sound.update);
      }),
    [instrument, sound, synths]
  );
  // The page's MIDI devices play the keys while the bar's MIDI toggle is on, their sustain pedal Hold; the browser asks for them the first time.
  const midi = useMemo(() => createMidiInput(), []);
  const [listening, setListening] = useState(false);
  useEffect(() => {
    if (!listening) {
      return;
    }
    midi.connect().catch(() => undefined);
    return () => midi.disconnect();
  }, [listening, midi]);
  useEffect(
    () => bindMidiKeys(midi, { hold, trigger: keys }),
    [hold, keys, midi]
  );
  useEffect(() => {
    const agent = pageAgent();
    const stops = [
      agent.register(instrument),
      agent.register(keys),
      agent.register(octave),
      agent.register(velocity),
      agent.register(hold),
      agent.register(levels),
      // The instrument playing's panel, presets and controls, the next's as soon as it is chosen, so a step after it reaches them.
      followInstrument(instrument, synths, (next) => {
        const registered = [
          agent.register(next.controls.panel),
          agent.register(next.presets),
          ...next.controls.parameters.map((parameter) =>
            agent.register(parameter)
          ),
        ];
        return () => {
          for (const stop of registered) {
            stop();
          }
        };
      }),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [hold, instrument, keys, levels, octave, synths, velocity]);

  return (
    <div className="cn-audio-panel flex h-full min-h-68 w-full min-w-0 flex-col overflow-hidden border bg-card">
      <div className="@container/bar flex shrink-0 items-center justify-between gap-6 border-b px-3 py-2 @max-2xl/bar:gap-2">
        <div className="min-w-0 flex-1">
          <Bar
            hold={hold}
            instrument={instrument}
            layout={layout}
            listening={listening}
            midi={midi}
            octave={octave}
            onListeningChange={setListening}
            synth={synth}
            velocity={velocity}
          />
        </div>
        <HistoryButtons history={synth.history} />
      </div>
      {/* The panel is served first, as tall as its sections; the keyboard takes what it leaves, from 5rem to 14rem. */}
      <div className="flex min-h-0 flex-auto flex-col overflow-auto">
        <InstrumentPanel levels={levels} synth={synth} />
      </div>
      <div className="max-h-56 shrink-0 grow-1000 basis-20 border-t">
        <Keyboard
          keys={keys}
          layout={layout}
          octave={octave}
          velocity={velocity}
        />
      </div>
    </div>
  );
}
