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
import { polySynthDevice } from "@/components/audio-ui/devices/poly-synth/device";
import { Envelope } from "@/components/audio-ui/envelope/react";
import { Fader } from "@/components/audio-ui/fader/react";
import { Knob } from "@/components/audio-ui/knob/react";
import { Meter } from "@/components/audio-ui/meter/react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { PianoPrimitive, pianoParts } from "@/components/audio-ui/piano/react";
import { PlotPrimitive } from "@/components/audio-ui/plot/react";
import { XYPad } from "@/components/audio-ui/xypad/react";
import { Toggle } from "@/components/ui/toggle";
import { getAgent } from "@/lab/agent/bridge";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import {
  COMPUTER_KEY_CLASS,
  CONTROL_CLASS,
  CONTROL_LABEL_CLASS,
  createPlaying,
  createSynth,
  DEVICE_NAME_CLASS,
  DOCKED_PIANO_CLASS,
  EDITED_MARK,
  ENVELOPE_CLASS,
  FILTER_CONTROL_CLASS,
  FILTER_PAD_CLASS,
  FILTER_PAD_HEIGHT,
  FILTER_VALUES_CLASS,
  type FilterPad,
  filterResponse,
  GROUP_CLASS,
  GROUP_ROW_CLASS,
  GROUP_TITLE_CLASS,
  KBD_CLASS,
  KEYBOARD_CLASS,
  KNOB_CLASS,
  METER_CLASS,
  movesOf,
  NO_GRID,
  OUTPUT_CLASS,
  OUTPUT_METER,
  OUTPUT_STRIP_CLASS,
  PANEL_AREA_CLASS,
  PANEL_CLASS,
  type Playing,
  PRESET_NAME_CLASS,
  PRESET_NAMES,
  RESPONSE_AXES,
  RESPONSE_CLASSES,
  RESPONSE_FRAME_CLASS,
  RESPONSE_GRID,
  type Synth,
  sectionsOf,
  shortLabel,
  TITLE_GLYPH_CLASS,
  VOLUME_FADER_CLASS,
  VOLUME_VALUE_CLASS,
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
import { bindSustain } from "@/models/trigger/sustain";

/** The synth's name, its preset's under it, a star after that once a control moved since it was loaded. */
function DeviceName({ presets }: Pick<Synth, "presets">) {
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
    <span className={DEVICE_NAME_CLASS}>
      {polySynthDevice.name}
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
    </span>
  );
}

/** The bar over the instrument, as in Vue and on the web: the synth's name and its preset's under it, the octave and the velocity of the computer's keys, and Hold. */
function Bar({
  hold,
  layout,
  octave,
  presets,
  velocity,
}: Omit<Playing, "keys"> &
  Pick<Synth, "presets"> & { layout?: ReadonlyMap<string, string> }) {
  const { field: octaveField } = useParameter(octave);
  const { field: velocityField } = useParameter(velocity);
  const holding = useToggle(hold);
  const moves = movesOf(layout);
  return (
    <div className="flex flex-wrap items-center gap-4">
      <DeviceName presets={presets} />
      {[
        { field: octaveField, keys: moves.octave },
        { field: velocityField, keys: moves.velocity },
      ].map(({ field, keys }) => (
        <div className="flex items-center gap-1.5" key={field.label}>
          <div className="w-32" data-agent-hidden>
            <ParameterField {...field} />
          </div>
          {keys.map((key) => (
            <kbd className={KBD_CLASS} key={key}>
              {key}
            </kbd>
          ))}
        </div>
      ))}
      <Toggle {...holding} variant="outline">
        <GlyphIcon glyph={glyphs.sustain} />
        Hold
      </Toggle>
    </div>
  );
}

/** A control of the panel: its name over its knob, its value under it. */
function Column({
  knob,
  label,
  parameter,
}: {
  knob: ComponentProps<typeof Knob>;
  label: string;
  parameter: Parameter;
}) {
  return (
    <div className={CONTROL_CLASS}>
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

/** A choice of the synth on a knob, a detent per option and a tick at each: the chorus. */
function ChoiceControl({ parameter }: { parameter: Parameter }) {
  const { knob } = useChoice(parameter);
  return <Column knob={knob} label={parameter.label} parameter={parameter} />;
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

/** The output's meter beside the volume's fader, as in Vue and on the web: each channel's level and peak drawn from the levels' source, never a render, the clip lit; the volume's value under them. */
function VolumeControl({
  levels,
  volume,
}: {
  levels: Levels;
  volume: Parameter;
}) {
  const { travel, value } = useParameter(volume);
  return (
    <div className={OUTPUT_CLASS}>
      <div className={OUTPUT_STRIP_CLASS}>
        <Meter
          {...OUTPUT_METER}
          aria-label={levels.label}
          className={METER_CLASS}
          data-agent-hidden=""
          size="sm"
          source={levels.source}
        />
        <Fader
          {...travel}
          className={VOLUME_FADER_CLASS}
          size="sm"
          valueLabel="hidden"
        />
      </div>
      <span aria-hidden="true" className={VOLUME_VALUE_CLASS}>
        {volume.display(value)}
      </span>
    </div>
  );
}

/** The synth's panel, as in Vue and on the web: its sections flat to the bench's edges, each titled, the filter's pad, the envelope drawn, a knob per other control, the chorus's with a detent per option, the volume's fader beside the output's meter. */
function Panel({
  controls,
  history,
  levels,
}: Pick<Synth, "controls" | "history"> & { levels: Levels }) {
  const sections = useMemo(() => sectionsOf(controls), [controls]);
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
            {section.parameters.map((parameter) =>
              parameter.descriptor.kind === "choice" ? (
                <ChoiceControl key={parameter.id} parameter={parameter} />
              ) : (
                <NumberControl
                  group={section.label}
                  key={parameter.id}
                  parameter={parameter}
                />
              )
            )}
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
}: Omit<Playing, "hold"> & { layout?: ReadonlyMap<string, string> }) {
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
 * An instrument played and set: the poly synth heard from a keyboard across
 * the bench, which a pointer, the computer's keys, a MIDI device and an agent
 * play, its controls on a panel by group over it, each change heard as it
 * moves and one step of undo, with the octave and the velocity of the
 * computer's keys and Hold in its bar, and the synth's output metered beside
 * its volume. The panel is served first and the keyboard takes what it
 * leaves, so a short bench still shows every control. The preset is the
 * settings': one loaded is a step of undo, and the bar marks it edited once a
 * control moves. The agent plays the keys, sets the controls, loads the
 * presets and reads the output's level, not their views, so it does with the
 * views gone too.
 */
export function InstrumentBench({
  confirm,
  onChange,
  onOptionsChange,
  onSettingsChange,
  settings,
}: BenchProps) {
  const playing = useMemo(() => createPlaying(confirm), [confirm]);
  // The link's preset is the sound the synth starts at, with nothing to undo.
  const [first] = useState(() => chosen(settings, "preset", PRESET_NAMES));
  const synth = useMemo(() => createSynth(confirm, first), [confirm, first]);
  const { hold, keys, octave, velocity } = playing;
  const { controls, history, presets } = synth;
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
  // Heard as a control moves, on the notes sounding and the next.
  useEffect(() => {
    sound.update(controls.state());
    return controls.subscribe(sound.update);
  }, [controls, sound]);
  // The settings' preset, loaded once chosen there; one the agent loads, or an undo puts back, chosen there in turn.
  const preset = chosen(settings, "preset", presets.names);
  useEffect(() => {
    if (presets.get() !== preset) {
      presets.load(preset, { reason: "settings", source: "user" });
    }
  }, [preset, presets]);
  useEffect(
    () =>
      presets.subscribe((change) => {
        if (change.type === "commit") {
          onSettingsChange?.(choose("preset", presets.names, presets.get()));
        }
      }),
    [onSettingsChange, presets]
  );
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
      agent.register(keys),
      agent.register(octave),
      agent.register(velocity),
      agent.register(hold),
      agent.register(controls.panel),
      agent.register(presets),
      agent.register(levels),
      ...controls.parameters.map((parameter) => agent.register(parameter)),
      keys.guard((_, details) => tell(details)),
      ...controls.parameters.map((parameter) =>
        parameter.guard((_, details) => tell(details))
      ),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [controls, hold, keys, levels, octave, onChange, presets, velocity]);

  const mountVueBar = useCallback(
    async (into: Element) => {
      const { mountInstrumentBarVue } = await import(
        "@/lab/experiments/instrument/instrument.vue"
      );
      return mountInstrumentBarVue(into, { ...playing, presets });
    },
    [playing, presets]
  );
  const mountVue = useCallback(
    async (into: Element) => {
      const { mountInstrumentVue } = await import(
        "@/lab/experiments/instrument/instrument.vue"
      );
      return mountInstrumentVue(into, {
        ...playing,
        controls,
        history,
        levels,
      });
    },
    [controls, history, levels, playing]
  );
  const mountWebBar = useCallback(
    async (into: Element) => {
      const { mountInstrumentBarElements } = await import(
        "@/lab/experiments/instrument/instrument.web"
      );
      return mountInstrumentBarElements(into, { ...playing, presets });
    },
    [playing, presets]
  );
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountInstrumentElements } = await import(
        "@/lab/experiments/instrument/instrument.web"
      );
      return mountInstrumentElements(into, {
        ...playing,
        controls,
        history,
        levels,
      });
    },
    [controls, history, levels, playing]
  );

  let bar = (
    <Bar
      hold={hold}
      layout={layout}
      octave={octave}
      presets={presets}
      velocity={velocity}
    />
  );
  let views = (
    <div className="flex h-full flex-col">
      <div className={PANEL_AREA_CLASS}>
        <Panel controls={controls} history={history} levels={levels} />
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
    bar = <DeviceName presets={presets} />;
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the keys, the synth's controls and presets, the octave, the
        velocity, Hold and the output's level are still there for the agent, and
        the instrument still sounds.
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
