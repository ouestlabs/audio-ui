import { glyphs } from "@audio-ui/icons";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  type ComponentProps,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Envelope } from "@/components/audio-ui/envelope/react";
import { Fader } from "@/components/audio-ui/fader/react";
import { Knob } from "@/components/audio-ui/knob/react";
import { Meter } from "@/components/audio-ui/meter/react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { PianoPrimitive, pianoParts } from "@/components/audio-ui/piano/react";
import { PlotPrimitive } from "@/components/audio-ui/plot/react";
import { XYPad } from "@/components/audio-ui/xypad/react";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@/components/ui/menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Toggle } from "@/components/ui/toggle";
import { getAgent } from "@/lab/agent/bridge";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import {
  ALL_PRESET_NAMES,
  BAR_ITEM_CLASS,
  BAR_ITEMS,
  BAR_ROW_CLASS,
  COMPUTER_KEY_CLASS,
  CONTROL_CLASS,
  CONTROL_LABEL_CLASS,
  createPlaying,
  createSynths,
  DEVICE_NAME_CLASS,
  DOCKED_PIANO_CLASS,
  EDITED_MARK,
  ENVELOPE_CLASS,
  FADER_CLASS,
  FADER_COLUMN_CLASS,
  FILTER_CONTROL_CLASS,
  FILTER_PAD_CLASS,
  FILTER_PAD_HEIGHT,
  FILTER_VALUES_CLASS,
  type FilterPad,
  filterResponse,
  followInstrument,
  GROUP_CLASS,
  GROUP_ROW_CLASS,
  GROUP_TITLE_CLASS,
  INSTRUMENT_CARET_CLASS,
  INSTRUMENT_IDS,
  INSTRUMENT_TRIGGER_CLASS,
  INSTRUMENTS,
  KBD_CLASS,
  KEYBOARD_CLASS,
  KNOB_CLASS,
  METER_CLASS,
  MORE_LABEL,
  movesOf,
  NO_GRID,
  OUTPUT_METER,
  PANEL_AREA_CLASS,
  PANEL_CLASS,
  type Playing,
  PRESET_NAME_CLASS,
  presetNamesOf,
  RESPONSE_AXES,
  RESPONSE_CLASSES,
  RESPONSE_FRAME_CLASS,
  RESPONSE_GRID,
  type Synth,
  sectionsOf,
  shortLabel,
  TITLE_GLYPH_CLASS,
  TOGGLE_CONTROL_CLASS,
  VOLUME_CLASS,
  VOLUME_COLUMN_CLASS,
} from "@/lab/experiments/instrument/instrument.model";
import { createInstrumentSound } from "@/lab/experiments/instrument/instrument.sound";
import { Mounted } from "@/lab/experiments/mounted";
import {
  choiceOn,
  choose,
  chosen,
  nameOfSetting,
  settingValueOf,
} from "@/lab/lib/search";
import type { BenchProps } from "@/lab/types";
import { createMidiInput } from "@/lib/engine/midi";
import { cn } from "@/lib/utils";
import type { DeviceEnvelope } from "@/models/device/envelope";
import { INIT_PRESET } from "@/models/device/presets";
import type { Parameter } from "@/models/parameter";
import {
  useChoice,
  useEnvelope,
  useParameter,
  useToggle,
  useTrigger,
  useXY,
} from "@/models/react";
import { createLevels, type Levels } from "@/models/signal/levels";
import {
  bindComputerKeys,
  computerKeyLetters,
  keyboardLayout,
} from "@/models/trigger/computer-keys";
import { bindMidiKeys } from "@/models/trigger/midi-keys";
import { sayNotes } from "@/models/trigger/said";
import { bindSustain } from "@/models/trigger/sustain";
import { bindFold, FOLD_HEAD, FOLD_ITEM } from "@/models/view/fold";

/** The instrument's preset by name, a star after it once a control moved since it was loaded. */
function PresetName({ presets }: Pick<Synth, "presets">) {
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
  return (
    <span className={PRESET_NAME_CLASS}>
      {preset}
      {edited ? (
        <>
          <span aria-hidden="true" title={EDITED_MARK.title}>
            {EDITED_MARK.text}
          </span>
          <span className="sr-only">{EDITED_MARK.spoken}</span>
        </>
      ) : null}
    </span>
  );
}

/** The instrument's name, its preset's under it: with no view, where nothing chooses another. */
function DeviceName({ name, presets }: Pick<Synth, "name" | "presets">) {
  return (
    <span className={DEVICE_NAME_CLASS}>
      {name}
      <PresetName presets={presets} />
    </span>
  );
}

/** The instrument's name as a menu of the five, as in Vue and on the web, its preset's under it: one chosen plays the keys from then on. */
function InstrumentName({
  instrument,
  name,
  presets,
}: Pick<Playing, "instrument"> & Pick<Synth, "name" | "presets">) {
  const value = useSyncExternalStore(
    instrument.subscribe,
    instrument.get,
    instrument.get
  );
  const pick = useCallback(
    (
      wanted: string,
      details?: { cancel?: () => void; reason?: string; source?: string }
    ) => {
      const origin = {
        reason: details?.reason ?? "menu",
        source: "user" as const,
      };
      if (!instrument.set(wanted, origin).ok) {
        details?.cancel?.();
      }
    },
    [instrument]
  );
  return (
    <span className={DEVICE_NAME_CLASS} {...{ [FOLD_HEAD]: "" }}>
      <Menu>
        <MenuTrigger
          aria-label={`${instrument.label}: ${name}`}
          className={INSTRUMENT_TRIGGER_CLASS}
          data-agent-hidden=""
          render={<button type="button" />}
        >
          {name}
          <GlyphIcon
            className={INSTRUMENT_CARET_CLASS}
            glyph={glyphs.chevron}
          />
        </MenuTrigger>
        <MenuContent aria-label={instrument.label} data-agent-hidden="">
          <MenuRadioGroup onValueChange={pick} value={String(value)}>
            {INSTRUMENTS.map(({ device, id }) => (
              <MenuRadioItem closeOnSelect key={id} value={id}>
                {device.name}
                <MenuItemIndicator>
                  <GlyphIcon glyph={glyphs.check} />
                </MenuItemIndicator>
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuContent>
      </Menu>
      <PresetName presets={presets} />
    </span>
  );
}

/** The bar over the instrument, as in Vue and on the web: the instrument's name, a menu of the five, and its preset's under it, the octave and the velocity of the computer's keys, and Hold, on one row, the last of them in a ⋯ popover while the row has no room for them. */
function Bar({
  hold,
  instrument,
  layout,
  name,
  octave,
  presets,
  velocity,
}: Omit<Playing, "keys"> &
  Pick<Synth, "name" | "presets"> & { layout?: ReadonlyMap<string, string> }) {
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
        className={BAR_ITEM_CLASS}
        key={field.label}
        {...{ [FOLD_ITEM]: index }}
      >
        <div className="w-32" data-agent-hidden>
          <ParameterField {...field} />
        </div>
        {keys.map((key) => (
          <kbd className={KBD_CLASS} key={key}>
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
  ];
  return (
    <div className={BAR_ROW_CLASS} ref={row}>
      <InstrumentName instrument={instrument} name={name} presets={presets} />
      {items.slice(0, kept)}
      {kept < items.length ? (
        <Popover>
          <PopoverTrigger
            aria-label={MORE_LABEL}
            data-agent-hidden=""
            render={<Button size="icon" variant="outline" />}
          >
            <GlyphIcon glyph={glyphs.more} />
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

/** A control of the panel: its name over its knob, its value under it. */
function Column({
  className = CONTROL_CLASS,
  knob,
  label,
  parameter,
}: {
  className?: string;
  knob: ComponentProps<typeof Knob>;
  label: string;
  parameter: Parameter;
}) {
  return (
    <div className={className}>
      <span
        aria-hidden="true"
        className={CONTROL_LABEL_CLASS}
        title={parameter.label}
      >
        {label}
      </span>
      <Knob
        {...knob}
        className={KNOB_CLASS}
        editableValue
        size="sm"
        valueLabel="always"
      />
    </div>
  );
}

/** A number of the synth on a knob, by its value on its scale. */
function NumberControl({
  group,
  parameter,
}: {
  group: string;
  parameter: Parameter;
}) {
  const { control } = useParameter(parameter);
  return (
    <Column
      knob={control}
      label={shortLabel(parameter.label, group)}
      parameter={parameter}
    />
  );
}

/** A choice of the instrument on a knob, a detent per option and a tick at each: the poly synth's chorus, the organ's rotary. */
function ChoiceControl({
  group,
  parameter,
}: {
  group: string;
  parameter: Parameter;
}) {
  const { knob } = useChoice(parameter);
  return (
    <Column
      knob={knob}
      label={shortLabel(parameter.label, group)}
      parameter={parameter}
    />
  );
}

/** The filter's cutoff and resonance on a pad over its response, in place of their knobs: a drag one gesture of both, the curve moving as either does, the peak under the thumb, their values under it. */
function FilterControl({
  cutoff,
  history,
  resonance,
}: FilterPad & Pick<Synth, "history">) {
  const { values, ...pad } = useXY(cutoff, resonance, history);
  const response = useMemo(
    () => filterResponse(Number(values.x), Number(values.y)),
    [values.x, values.y]
  );
  return (
    <div className={FILTER_CONTROL_CLASS}>
      <div className={RESPONSE_FRAME_CLASS}>
        <PlotPrimitive.Root
          {...RESPONSE_AXES}
          aria-hidden="true"
          className={RESPONSE_CLASSES.root}
          data-agent-hidden=""
        >
          <PlotPrimitive.Grid
            className={RESPONSE_CLASSES.grid}
            {...RESPONSE_GRID}
          />
          <PlotPrimitive.Curve
            className={RESPONSE_CLASSES.area}
            fillTo={RESPONSE_AXES.minY}
            fn={response}
            samples={192}
          />
          <PlotPrimitive.Curve
            className={RESPONSE_CLASSES.curve}
            fn={response}
            samples={192}
          />
        </PlotPrimitive.Root>
        <div className={FILTER_PAD_CLASS} style={{ height: FILTER_PAD_HEIGHT }}>
          <XYPad {...pad} valueDisplay="hidden" />
        </div>
      </div>
      <div aria-hidden="true" className={FILTER_VALUES_CLASS}>
        <span>{`${cutoff.label} ${cutoff.display(values.x)}`}</span>
        <span>{`${resonance.label} ${resonance.display(values.y)}`}</span>
      </div>
    </div>
  );
}

/** The synth's envelope before its knobs, as in Vue and on the web: its attack, decay, sustain and release drawn, a handle for each point a person moves, a drag one gesture of its parameters, the knobs following. */
function EnvelopeControl({
  envelope,
  history,
}: { envelope: DeviceEnvelope } & Pick<Synth, "history">) {
  const bound = useEnvelope(envelope, history);
  return <Envelope {...bound} className={ENVELOPE_CLASS} grid={NO_GRID} />;
}

/** The volume on a knob with the output's meter beside its dial, as in Vue and on the web: each channel's level and peak drawn from the levels' source, never a render, the clip lit. */
function VolumeControl({
  levels,
  volume,
}: {
  levels: Levels;
  volume: Parameter;
}) {
  const { control } = useParameter(volume);
  return (
    <div className={VOLUME_CLASS}>
      <Column
        className={VOLUME_COLUMN_CLASS}
        knob={control}
        label={volume.label}
        parameter={volume}
      />
      <Meter
        {...OUTPUT_METER}
        aria-label={levels.label}
        className={METER_CLASS}
        data-agent-hidden=""
        size="sm"
        source={levels.source}
      />
    </div>
  );
}

/** A toggle of the instrument on a button, its name over it, as in Vue and on the web: the organ's percussion. */
function ToggleControl({
  group,
  parameter,
}: {
  group: string;
  parameter: Parameter;
}) {
  const toggle = useToggle(parameter);
  return (
    <div className={CONTROL_CLASS}>
      <span
        aria-hidden="true"
        className={CONTROL_LABEL_CLASS}
        title={parameter.label}
      >
        {shortLabel(parameter.label, group)}
      </span>
      <Toggle
        {...toggle}
        className={TOGGLE_CONTROL_CLASS}
        size="sm"
        variant="outline"
      >
        <GlyphIcon glyph={glyphs.power} />
      </Toggle>
    </div>
  );
}

/** A control of the instrument on a fader by its travel, its name over it, as in Vue and on the web: the organ's drawbars, each by its footage. */
function FaderControl({
  group,
  parameter,
}: {
  group: string;
  parameter: Parameter;
}) {
  const { travel } = useParameter(parameter);
  return (
    <div className={FADER_COLUMN_CLASS}>
      <span
        aria-hidden="true"
        className={CONTROL_LABEL_CLASS}
        title={parameter.label}
      >
        {shortLabel(parameter.label, group)}
      </span>
      <Fader {...travel} className={FADER_CLASS} size="sm" />
    </div>
  );
}

/** The instrument's panel, as in Vue and on the web: its sections flat to the bench's edges, each titled, the poly synth's filter pad and envelope drawn, the organ's drawbars on faders, a knob per other control, a choice's with a detent per option, a toggle on a button, the output's meter beside the volume's. */
function Panel({
  history,
  levels,
  synth,
}: Pick<Synth, "history"> & { levels: Levels; synth: Synth }) {
  const sections = useMemo(() => sectionsOf(synth), [synth]);
  return (
    <div className={PANEL_CLASS}>
      {sections.map((section) => (
        <div
          aria-label={section.label}
          className={GROUP_CLASS}
          key={section.label}
          role="group"
          style={{ flexGrow: section.grow }}
        >
          <span aria-hidden="true" className={GROUP_TITLE_CLASS}>
            {section.glyph ? (
              <GlyphIcon className={TITLE_GLYPH_CLASS} glyph={section.glyph} />
            ) : null}
            {section.label}
          </span>
          <div className={GROUP_ROW_CLASS}>
            {section.pad ? (
              <FilterControl {...section.pad} history={history} />
            ) : null}
            {section.envelope ? (
              <EnvelopeControl envelope={section.envelope} history={history} />
            ) : null}
            {section.faders?.map((parameter) => (
              <FaderControl
                group={section.prefix}
                key={parameter.id}
                parameter={parameter}
              />
            ))}
            {section.parameters.map((parameter) => {
              const { kind } = parameter.descriptor;
              if (kind === "choice") {
                return (
                  <ChoiceControl
                    group={section.prefix}
                    key={parameter.id}
                    parameter={parameter}
                  />
                );
              }
              if (kind === "toggle") {
                return (
                  <ToggleControl
                    group={section.prefix}
                    key={parameter.id}
                    parameter={parameter}
                  />
                );
              }
              return (
                <NumberControl
                  group={section.prefix}
                  key={parameter.id}
                  parameter={parameter}
                />
              );
            })}
            {section.volume ? (
              <VolumeControl levels={levels} volume={section.volume} />
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The page's keyboard layout, once the browser tells it. */
function useKeyboardLayout() {
  const [layout, setLayout] = useState<ReadonlyMap<string, string>>();
  useEffect(() => {
    let gone = false;
    keyboardLayout().then((found) => {
      if (!gone) {
        setLayout(found);
      }
    });
    return () => {
      gone = true;
    };
  }, []);
  return layout;
}

/** The keyboard across the instrument, each key the computer's keys play marked with its letter; the computer's keys play it over the page. */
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
        className={cn(pianoParts.piano, DOCKED_PIANO_CLASS)}
        data-slot="piano"
      >
        {({ pitches }) =>
          pitches.map((pitch) => (
            <PianoPrimitive.Key
              aria-keyshortcuts={letters.get(pitch)}
              className={cn(pianoParts["piano-key"], COMPUTER_KEY_CLASS)}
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
 * An instrument played and set: one of the studio's five, chosen by its name
 * in the bar, heard from a keyboard across the bench, which a pointer, the
 * computer's keys, a MIDI device and an agent play, its controls on a panel by
 * group over it, drawn from its description, each change heard as it moves
 * and one step of its own undo, with the octave and the velocity of the
 * computer's keys and Hold in its bar, and its output metered beside its
 * volume. Another instrument chosen plays the notes sounding at once, the
 * keys, the octave and Hold staying; one chosen again has its sound as it was
 * left. The panel is served first and the keyboard takes what it leaves, so a
 * short bench still shows every control. The instrument and its preset are
 * the link's, the preset chosen in the settings: one loaded is a step of
 * undo, and the bar marks it edited once a control moves. The agent chooses
 * the instrument, plays the keys, sets the controls, loads the presets and
 * reads the output's level, not their views, so it does with the views gone
 * too.
 */
export function InstrumentBench({
  confirm,
  onChange,
  onOptionsChange,
  onSettingsChange,
  settings,
}: BenchProps) {
  // The link's instrument and its preset are what the bench starts at, with nothing to undo.
  const [first] = useState(() => {
    const instrument = chosen(settings, "instrument", INSTRUMENT_IDS);
    return {
      instrument,
      preset: chosen(settings, "preset", presetNamesOf(instrument)),
    };
  });
  const playing = useMemo(
    () => createPlaying(confirm, first.instrument),
    [confirm, first]
  );
  const synths = useMemo(
    () => createSynths(confirm, first.instrument, first.preset),
    [confirm, first]
  );
  const { hold, instrument, keys, octave, velocity } = playing;
  const playingId = useSyncExternalStore(
    instrument.subscribe,
    instrument.get,
    instrument.get
  );
  const synth = synths.get(String(playingId));
  const { history, presets } = synth;
  const layout = useKeyboardLayout();
  // The synth's output, measured as it sounds: its meter draws it, the agent reads it.
  const levels = useMemo(
    () => createLevels({ id: "output", label: "Output level" }),
    []
  );
  const sound = useMemo(() => createInstrumentSound(levels), [levels]);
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
  // The link's instrument, chosen once it changes there; one chosen in the bar or by the agent written there in turn, with its preset.
  const linked = chosen(settings, "instrument", INSTRUMENT_IDS);
  useEffect(() => {
    if (instrument.get() !== linked) {
      instrument.set(linked, { reason: "settings", source: "user" });
    }
  }, [instrument, linked]);
  useEffect(
    () =>
      instrument.subscribe((change) => {
        if (change.type === "commit") {
          const id = String(instrument.get());
          onSettingsChange?.({
            ...choose("instrument", INSTRUMENT_IDS, id),
            ...choose("preset", ALL_PRESET_NAMES, synths.get(id).presets.get()),
          });
        }
      }),
    [instrument, onSettingsChange, synths]
  );
  // The settings' preset, loaded on the instrument playing once it changes there; one the agent loads, or an undo puts back, chosen there in turn.
  const linkedPreset = choiceOn(settings, "preset") ?? INIT_PRESET;
  const seenPreset = useRef(linkedPreset);
  useEffect(() => {
    if (seenPreset.current === linkedPreset) {
      return;
    }
    seenPreset.current = linkedPreset;
    if (
      presets.names.includes(linkedPreset) &&
      presets.get() !== linkedPreset
    ) {
      presets.load(linkedPreset, { reason: "settings", source: "user" });
    }
  }, [linkedPreset, presets]);
  useEffect(
    () =>
      presets.subscribe((change) => {
        if (change.type === "commit") {
          onSettingsChange?.(choose("preset", ALL_PRESET_NAMES, presets.get()));
        }
      }),
    [onSettingsChange, presets]
  );
  // The settings' presets, the instrument playing's: Init is theirs already.
  useEffect(() => {
    onOptionsChange?.(
      "preset",
      presets.names.slice(1).map((name) => ({ label: name, value: name }))
    );
  }, [onOptionsChange, presets]);
  useEffect(() => () => onOptionsChange?.("preset", []), [onOptionsChange]);
  // The page's MIDI devices, every one or one alone, as the settings choose: the browser asks for them first.
  const midi = useMemo(() => createMidiInput(), []);
  const midiChoice = choiceOn(settings, "midi");
  const listening = midiChoice !== undefined;
  const device =
    midiChoice === undefined || midiChoice === "all"
      ? undefined
      : nameOfSetting(midiChoice);
  useEffect(() => {
    if (!listening) {
      return;
    }
    midi.connect().catch(() => undefined);
    return () => midi.disconnect();
  }, [listening, midi]);
  useEffect(
    () =>
      listening
        ? bindMidiKeys(midi, { device, hold, trigger: keys })
        : undefined,
    [device, hold, keys, listening, midi]
  );
  // The devices the page reaches, in the settings' choice, the one chosen too while it is not connected.
  const { inputs } = useSyncExternalStore(
    midi.subscribe,
    midi.getSnapshot,
    midi.getServerSnapshot
  );
  useEffect(() => {
    const names =
      device === undefined || inputs.includes(device)
        ? inputs
        : [...inputs, device];
    onOptionsChange?.(
      "midi",
      names.map((name) => ({
        label: inputs.includes(name) ? name : `${name} (not connected)`,
        value: settingValueOf(name),
      }))
    );
  }, [device, inputs, onOptionsChange]);
  useEffect(() => () => onOptionsChange?.("midi", []), [onOptionsChange]);

  useEffect(() => {
    const agent = getAgent();
    const tell = (details: { cancel: () => void; source: string }) => {
      onChange({ cancel: details.cancel, source: details.source });
    };
    const stops = [
      agent.register(instrument),
      agent.register(keys),
      agent.register(octave),
      agent.register(velocity),
      agent.register(hold),
      agent.register(levels),
      keys.guard((_, details) => tell(details)),
      instrument.guard((_, details) => tell(details)),
      // The instrument playing's panel, presets and controls, the next's as soon as it is chosen, so a step after it reaches them.
      followInstrument(instrument, synths, (next) => {
        const { controls: chosenControls, presets: chosenPresets } = next;
        const registered = [
          agent.register(chosenControls.panel),
          agent.register(chosenPresets),
          ...chosenControls.parameters.map((parameter) =>
            agent.register(parameter)
          ),
          ...chosenControls.parameters.map((parameter) =>
            parameter.guard((_, details) => tell(details))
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
  }, [hold, instrument, keys, levels, octave, onChange, synths, velocity]);

  const mountVueBar = useCallback(
    async (into: Element) => {
      const { mountInstrumentBarVue } = await import(
        "@/lab/experiments/instrument/instrument.vue"
      );
      return mountInstrumentBarVue(into, { ...playing, synths });
    },
    [playing, synths]
  );
  const mountVue = useCallback(
    async (into: Element) => {
      const { mountInstrumentVue } = await import(
        "@/lab/experiments/instrument/instrument.vue"
      );
      return mountInstrumentVue(into, { ...playing, levels, synth });
    },
    [levels, playing, synth]
  );
  const mountWebBar = useCallback(
    async (into: Element) => {
      const { mountInstrumentBarElements } = await import(
        "@/lab/experiments/instrument/instrument.web"
      );
      return mountInstrumentBarElements(into, { ...playing, synths });
    },
    [playing, synths]
  );
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountInstrumentElements } = await import(
        "@/lab/experiments/instrument/instrument.web"
      );
      return mountInstrumentElements(into, { ...playing, levels, synth });
    },
    [levels, playing, synth]
  );

  let bar = (
    <Bar
      hold={hold}
      instrument={instrument}
      layout={layout}
      name={synth.name}
      octave={octave}
      presets={presets}
      velocity={velocity}
    />
  );
  let views = (
    <div className="flex h-full flex-col">
      <div className={PANEL_AREA_CLASS}>
        <Panel history={history} levels={levels} synth={synth} />
      </div>
      <div className={KEYBOARD_CLASS}>
        <Keyboard
          keys={keys}
          layout={layout}
          octave={octave}
          velocity={velocity}
        />
      </div>
    </div>
  );
  if (settings.offscreen) {
    bar = <DeviceName name={synth.name} presets={presets} />;
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the instrument, its keys, its controls and presets, the octave,
        the velocity, Hold and the output's level are still there for the agent,
        and the instrument still sounds.
      </p>
    );
  } else if (settings.vue) {
    bar = <Mounted mount={mountVueBar} />;
    views = <Mounted className="h-full [&>div]:h-full" mount={mountVue} />;
  } else if (settings.web) {
    bar = <Mounted mount={mountWebBar} />;
    views = <Mounted className="h-full [&>div]:h-full" mount={mountWeb} />;
  }
  return (
    <div className="flex h-full w-full flex-col">
      <div className="@container/bar flex shrink-0 items-center justify-between gap-6 border-b bg-background px-3 py-2 @max-2xl/bar:gap-2">
        <div className="min-w-0 flex-1">{bar}</div>
        <HistoryButtons history={history} />
      </div>
      <div className="min-h-0 flex-1">{views}</div>
    </div>
  );
}
