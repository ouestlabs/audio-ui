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
import { Knob } from "@/components/audio-ui/knob/react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { PianoPrimitive, pianoParts } from "@/components/audio-ui/piano/react";
import { Toggle } from "@/components/ui/toggle";
import { getAgent } from "@/lab/agent/bridge";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import {
  COMPUTER_KEY_CLASS,
  CONTROL_CLASS,
  CONTROL_LABEL_CLASS,
  createPlaying,
  createSynth,
  DOCKED_PIANO_CLASS,
  GROUP_CLASS,
  GROUP_ROW_CLASS,
  GROUP_TITLE_CLASS,
  KBD_CLASS,
  KEYBOARD_CLASS,
  KNOB_CLASS,
  movesOf,
  PANEL_AREA_CLASS,
  PANEL_CLASS,
  type Playing,
  type Synth,
  sectionsOf,
  shortLabel,
  TITLE_GLYPH_CLASS,
} from "@/lab/experiments/instrument/instrument.model";
import { createInstrumentSound } from "@/lab/experiments/instrument/instrument.sound";
import { Mounted } from "@/lab/experiments/mounted";
import type { BenchProps } from "@/lab/types";
import { createMidiInput } from "@/lib/engine/midi";
import { cn } from "@/lib/utils";
import type { Parameter } from "@/models/parameter";
import { useChoice, useParameter, useToggle, useTrigger } from "@/models/react";
import {
  bindComputerKeys,
  computerKeyLetters,
  keyboardLayout,
} from "@/models/trigger/computer-keys";
import { bindMidiKeys } from "@/models/trigger/midi-keys";
import { bindSustain } from "@/models/trigger/sustain";

/** The bar over the instrument, as in Vue and on the web: the synth's name, the octave and the velocity of the computer's keys, and Hold. */
function Bar({
  hold,
  layout,
  octave,
  velocity,
}: Omit<Playing, "keys"> & { layout?: ReadonlyMap<string, string> }) {
  const { field: octaveField } = useParameter(octave);
  const { field: velocityField } = useParameter(velocity);
  const holding = useToggle(hold);
  const moves = movesOf(layout);
  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="font-medium text-sm">{polySynthDevice.name}</span>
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

/** The synth's panel, as in Vue and on the web: its sections flat to the bench's edges, each titled, a knob per control, the chorus's with a detent per option. */
function Panel({ controls }: Pick<Synth, "controls">) {
  const sections = useMemo(() => sectionsOf(controls), [controls]);
  return (
    <div className={PANEL_CLASS}>
      {sections.map((section) => (
        <div
          aria-label={section.label}
          className={GROUP_CLASS}
          key={section.label}
          role="group"
          style={{ flexGrow: section.parameters.length }}
        >
          <span aria-hidden="true" className={GROUP_TITLE_CLASS}>
            {section.glyph ? (
              <GlyphIcon className={TITLE_GLYPH_CLASS} glyph={section.glyph} />
            ) : null}
            {section.label}
          </span>
          <div className={GROUP_ROW_CLASS}>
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
 * computer's keys and Hold in its bar. The panel is served first and the
 * keyboard takes what it leaves, so a short bench still shows every control.
 * The agent plays the keys and sets the controls, not their views, so it does
 * with the views gone too.
 */
export function InstrumentBench({ confirm, onChange, settings }: BenchProps) {
  const playing = useMemo(() => createPlaying(confirm), [confirm]);
  const synth = useMemo(() => createSynth(confirm), [confirm]);
  const { hold, keys, octave, velocity } = playing;
  const { controls, history } = synth;
  const layout = useKeyboardLayout();
  const sound = useMemo(() => createInstrumentSound(), []);
  useEffect(() => () => sound.dispose(), [sound]);
  // Heard as it is played, a note let go kept while Hold is on.
  useEffect(() => bindSustain(keys, hold, sound.play), [hold, keys, sound]);
  // Heard as a control moves, on the notes sounding and the next.
  useEffect(() => {
    sound.update(controls.state());
    return controls.subscribe(sound.update);
  }, [controls, sound]);
  // The page's MIDI devices, when the settings ask for them: the browser asks for them first.
  const midi = useMemo(() => createMidiInput(), []);
  useEffect(() => {
    if (!settings.midi) {
      return;
    }
    midi.connect().catch(() => undefined);
    const stop = bindMidiKeys(midi, { hold, trigger: keys });
    return () => {
      stop();
      midi.disconnect();
    };
  }, [hold, keys, midi, settings.midi]);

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
  }, [controls, hold, keys, octave, onChange, velocity]);

  const mountVueBar = useCallback(
    async (into: Element) => {
      const { mountInstrumentBarVue } = await import(
        "@/lab/experiments/instrument/instrument.vue"
      );
      return mountInstrumentBarVue(into, playing);
    },
    [playing]
  );
  const mountVue = useCallback(
    async (into: Element) => {
      const { mountInstrumentVue } = await import(
        "@/lab/experiments/instrument/instrument.vue"
      );
      return mountInstrumentVue(into, { ...playing, controls });
    },
    [controls, playing]
  );
  const mountWebBar = useCallback(
    async (into: Element) => {
      const { mountInstrumentBarElements } = await import(
        "@/lab/experiments/instrument/instrument.web"
      );
      return mountInstrumentBarElements(into, playing);
    },
    [playing]
  );
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountInstrumentElements } = await import(
        "@/lab/experiments/instrument/instrument.web"
      );
      return mountInstrumentElements(into, { ...playing, controls });
    },
    [controls, playing]
  );

  let bar = (
    <Bar hold={hold} layout={layout} octave={octave} velocity={velocity} />
  );
  let views = (
    <div className="flex h-full flex-col">
      <div className={PANEL_AREA_CLASS}>
        <Panel controls={controls} />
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
    bar = <span className="font-medium text-sm">{polySynthDevice.name}</span>;
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the keys, the synth's controls, the octave, the velocity and
        Hold are still there for the agent, and the instrument still sounds.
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
