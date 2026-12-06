import { useCallback, useEffect, useMemo, useRef } from "react";
import { Pad, PadItem } from "@/components/audio-ui/pad/react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { getAgent } from "@/lab/agent/bridge";
import {
  BAR_ROW_CLASS,
  createKit,
  KIT,
  KIT_NAME,
  KIT_NAME_CLASS,
  type Kit,
  PAD_COLUMNS,
  PAD_KEY_CLASS,
  PAD_KEYS,
  PADS,
  PADS_AREA_CLASS,
} from "@/lab/experiments/drum-machine/drum-machine.model";
import { createKitSound } from "@/lab/experiments/drum-machine/drum-machine.sound";
import { Mounted } from "@/lab/experiments/mounted";
import { useKeyboardLayout } from "@/lab/experiments/use-keyboard-layout";
import { useMidiDevices } from "@/lab/experiments/use-midi-devices";
import type { BenchProps } from "@/lab/types";
import { useParameter, useTrigger } from "@/models/react";
import { bindPadKeys, padKeyLetters } from "@/models/trigger/computer-keys";
import { bindMidiKeys } from "@/models/trigger/midi-keys";

/** The bar: the kit's name and the velocity the computer's keys strike at. */
function Bar({ velocity }: Pick<Kit, "velocity">) {
  const { field } = useParameter(velocity);
  return (
    <div className={BAR_ROW_CLASS}>
      <span className={KIT_NAME_CLASS}>{KIT_NAME}</span>
      <div className="w-32" data-agent-hidden>
        <ParameterField {...field} />
      </div>
    </div>
  );
}

/** The kit's pads, three to a row, each marked with the letter of the computer's key that strikes it; the computer's keys strike them over the page. */
function Pads({
  layout,
  pads,
  velocity,
}: Kit & { layout?: ReadonlyMap<string, string> }) {
  const area = useRef<HTMLDivElement>(null);
  const { pads: bound } = useTrigger(pads);
  const letters = useMemo(() => padKeyLetters(PAD_KEYS, layout), [layout]);
  useEffect(() => {
    const element = area.current;
    return element
      ? bindPadKeys(element, { keys: PAD_KEYS, trigger: pads, velocity })
      : undefined;
  }, [pads, velocity]);
  return (
    <div ref={area}>
      <Pad {...bound} columns={PAD_COLUMNS}>
        {PADS.pads.map((pad) => (
          <PadItem
            aria-keyshortcuts={letters.get(pad.id)}
            className={PAD_KEY_CLASS}
            data-computer-key={letters.get(pad.id)}
            key={pad.id}
            value={pad.id}
          >
            {pad.label}
          </PadItem>
        ))}
      </Pad>
    </div>
  );
}

/**
 * A drum machine: the registry's kit of nine pads, each a Drum Synth heard
 * from the first strike, struck by a pointer, the computer's keys (three rows
 * of three from Q, by their place), a MIDI device (by the General MIDI notes)
 * and an agent, the closed hat cutting the open one short. The agent strikes
 * the pads, not their views, so it does with the views gone too.
 */
export function DrumMachineBench({
  confirm,
  onChange,
  onOptionsChange,
  settings,
}: BenchProps) {
  const kit = useMemo(() => createKit(confirm), [confirm]);
  const { pads, velocity } = kit;
  const layout = useKeyboardLayout();
  const sound = useMemo(() => createKitSound(KIT), []);
  useEffect(() => () => sound.dispose(), [sound]);
  // Heard as it is struck.
  useEffect(() => pads.onNote(sound.play), [pads, sound]);
  // The page's MIDI devices, every one or one alone, as the settings choose: the browser asks for them first.
  const { device, listening, midi } = useMidiDevices(settings, onOptionsChange);
  useEffect(
    () =>
      listening ? bindMidiKeys(midi, { device, trigger: pads }) : undefined,
    [device, listening, midi, pads]
  );

  useEffect(() => {
    const agent = getAgent();
    const stops = [
      agent.register(pads),
      agent.register(velocity),
      pads.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [onChange, pads, velocity]);

  const mountVueBar = useCallback(
    async (into: Element) => {
      const { mountDrumMachineBarVue } = await import(
        "@/lab/experiments/drum-machine/drum-machine.vue"
      );
      return mountDrumMachineBarVue(into, kit);
    },
    [kit]
  );
  const mountVue = useCallback(
    async (into: Element) => {
      const { mountDrumMachineVue } = await import(
        "@/lab/experiments/drum-machine/drum-machine.vue"
      );
      return mountDrumMachineVue(into, kit);
    },
    [kit]
  );
  const mountWebBar = useCallback(
    async (into: Element) => {
      const { mountDrumMachineBarElements } = await import(
        "@/lab/experiments/drum-machine/drum-machine.web"
      );
      return mountDrumMachineBarElements(into, kit);
    },
    [kit]
  );
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountDrumMachineElements } = await import(
        "@/lab/experiments/drum-machine/drum-machine.web"
      );
      return mountDrumMachineElements(into, kit);
    },
    [kit]
  );

  let bar = <Bar velocity={velocity} />;
  let views = (
    <div className="flex h-full">
      <div className={PADS_AREA_CLASS}>
        <Pads layout={layout} pads={pads} velocity={velocity} />
      </div>
    </div>
  );
  if (settings.offscreen) {
    bar = <span className={KIT_NAME_CLASS}>{KIT_NAME}</span>;
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the pads and the velocity are still there for the agent, and
        the kit still sounds.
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
      <div className="@container/bar flex min-h-12 shrink-0 items-center justify-between gap-6 border-b bg-background px-3 py-2 @max-2xl/bar:gap-2">
        <div className="min-w-0 flex-1">{bar}</div>
      </div>
      <div className="min-h-0 flex-1">{views}</div>
    </div>
  );
}
