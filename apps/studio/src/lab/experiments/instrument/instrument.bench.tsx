import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { polySynthDevice } from "@/components/audio-ui/devices/poly-synth/device";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { PianoPrimitive, pianoParts } from "@/components/audio-ui/piano/react";
import { Toggle } from "@/components/ui/toggle";
import { getAgent } from "@/lab/agent/bridge";
import {
  COMPUTER_KEY_CLASS,
  createPlaying,
  KBD_CLASS,
  movesOf,
  type Playing,
} from "@/lab/experiments/instrument/instrument.model";
import { createInstrumentSound } from "@/lab/experiments/instrument/instrument.sound";
import { Mounted } from "@/lab/experiments/mounted";
import type { BenchProps } from "@/lab/types";
import { createMidiInput } from "@/lib/engine/midi";
import { cn } from "@/lib/utils";
import { useParameter, useToggle, useTrigger } from "@/models/react";
import {
  bindComputerKeys,
  computerKeyLetters,
  keyboardLayout,
} from "@/models/trigger/computer-keys";
import { bindMidiKeys } from "@/models/trigger/midi-keys";
import { bindSustain } from "@/models/trigger/sustain";

/** The bar over the instrument, as in Vue and on the web: the octave and the velocity of the computer's keys, and Hold. */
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
    <div className="flex items-center gap-4">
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
        Hold
      </Toggle>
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
        className={cn(pianoParts.piano, "h-full")}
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

/** What the instrument shows over its keys until its panel comes: its name and what it is. */
function About() {
  return (
    <div className="flex max-w-md flex-col gap-1 text-center">
      <span className="font-medium">{polySynthDevice.name}</span>
      <p className="text-muted-foreground text-sm">
        {polySynthDevice.description}
      </p>
    </div>
  );
}

/**
 * An instrument played: the poly synth heard from a keyboard across the
 * bench, which a pointer, the computer's keys, a MIDI device and an agent
 * play, with the octave and the velocity of the computer's keys and Hold in
 * its bar. The agent plays the keys, not their view, so it plays with the
 * views gone too.
 */
export function InstrumentBench({ confirm, onChange, settings }: BenchProps) {
  const playing = useMemo(() => createPlaying(confirm), [confirm]);
  const { hold, keys, octave, velocity } = playing;
  const layout = useKeyboardLayout();
  const sound = useMemo(() => createInstrumentSound(), []);
  useEffect(() => () => sound.dispose(), [sound]);
  // Heard as it is played, a note let go kept while Hold is on.
  useEffect(() => bindSustain(keys, hold, sound.play), [hold, keys, sound]);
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
    const stops = [
      agent.register(keys),
      agent.register(octave),
      agent.register(velocity),
      agent.register(hold),
      keys.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [hold, keys, octave, onChange, velocity]);

  const mountVue = useCallback(
    async (into: Element) => {
      const { mountInstrumentVue } = await import(
        "@/lab/experiments/instrument/instrument.vue"
      );
      return mountInstrumentVue(into, playing);
    },
    [playing]
  );
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountInstrumentElements } = await import(
        "@/lab/experiments/instrument/instrument.web"
      );
      return mountInstrumentElements(into, playing);
    },
    [playing]
  );

  if (settings.offscreen) {
    return (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the keys, the octave, the velocity and Hold are still there for
        the agent, and the instrument still sounds.
      </p>
    );
  }
  if (settings.vue) {
    return <Mounted className="h-full [&>div]:h-full" mount={mountVue} />;
  }
  if (settings.web) {
    return <Mounted className="h-full [&>div]:h-full" mount={mountWeb} />;
  }
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex shrink-0 items-center gap-6 border-b bg-background px-3 py-2">
        <Bar hold={hold} layout={layout} octave={octave} velocity={velocity} />
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-6">
        <About />
      </div>
      <div className="h-56 shrink-0 border-t p-3">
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
