import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { Pad, PadItem } from "@/components/audio-ui/pad/react";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Sequencer } from "@/components/audio-ui/sequencer/react";
import { getAgent } from "@/lab/agent/bridge";
import {
  BAR_ROW_CLASS,
  choosePadsStruck,
  createKit,
  GRID_AREA_CLASS,
  GRID_CLASS,
  KIT,
  KIT_NAME,
  KIT_NAME_CLASS,
  type Kit,
  PAD_CLASS,
  PAD_COLUMNS,
  PAD_KEYS,
  PADS,
  PADS_AREA_CLASS,
  rowOf,
} from "@/lab/experiments/drum-machine/drum-machine.model";
import { createKitSound } from "@/lab/experiments/drum-machine/drum-machine.sound";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import { Mounted } from "@/lab/experiments/mounted";
import { useKeyboardLayout } from "@/lab/experiments/use-keyboard-layout";
import { useMidiDevices } from "@/lab/experiments/use-midi-devices";
import type { BenchProps } from "@/lab/types";
import type { Parameter } from "@/models/parameter";
import { useParameter, useSequence, useTrigger } from "@/models/react";
import { bindPadKeys, padKeyLetters } from "@/models/trigger/computer-keys";
import { bindMidiKeys } from "@/models/trigger/midi-keys";

/** The pad chosen, as a view follows it. */
function useChosen(chosen: Parameter) {
  return useSyncExternalStore(chosen.subscribe, chosen.get, chosen.get);
}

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

/** The kit's pads, three to a row, each marked with the letter of the computer's key that strikes it, the one chosen edged; the computer's keys strike them over the page. */
function Pads({
  chosen,
  layout,
  pads,
  velocity,
}: Pick<Kit, "chosen" | "pads" | "velocity"> & {
  layout?: ReadonlyMap<string, string>;
}) {
  const area = useRef<HTMLDivElement>(null);
  const { pads: bound } = useTrigger(pads);
  const picked = useChosen(chosen);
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
            className={PAD_CLASS}
            data-chosen={pad.id === picked ? "" : undefined}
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

/** The pattern's grid: a row of sixteen steps per pad, each fainter the softer it plays, the velocities of the pad chosen under its row. */
function Grid({ chosen, pattern }: Pick<Kit, "chosen" | "pattern">) {
  const { sequencer } = useSequence(pattern);
  const picked = useChosen(chosen);
  return (
    <Sequencer
      {...sequencer}
      beatEvery={4}
      className={GRID_CLASS}
      shadeByVelocity
      size="sm"
      velocityRow={rowOf(picked)}
    />
  );
}

/**
 * A drum machine: the registry's kit of nine pads, each a Drum Synth heard
 * from the first strike, struck by a pointer, the computer's keys (three rows
 * of three from Q, by their place), a MIDI device (by the General MIDI notes)
 * and an agent, the hats cutting each other short; beside them the pattern,
 * a row of sixteen steps per pad, a step on or off by a press, a stroke, a
 * key or the agent, each change one step of undo, and the velocities of the
 * pad chosen, the last one a person struck on the pads, under its row. The
 * agent strikes the pads and edits the pattern, not their views, so it does
 * with the views gone too.
 */
export function DrumMachineBench({
  confirm,
  onChange,
  onOptionsChange,
  settings,
}: BenchProps) {
  const kit = useMemo(() => createKit(confirm), [confirm]);
  const { chosen, history, pads, pattern, velocity } = kit;
  const layout = useKeyboardLayout();
  const sound = useMemo(() => createKitSound(KIT), []);
  useEffect(() => () => sound.dispose(), [sound]);
  // Heard as it is struck.
  useEffect(() => pads.onNote(sound.play), [pads, sound]);
  // The pad a person strikes on the pads is the one chosen.
  useEffect(() => choosePadsStruck({ chosen, pads }), [chosen, pads]);
  // The page's MIDI devices, every one or one alone, as the settings choose: the browser asks for them first.
  const { device, listening, midi } = useMidiDevices(settings, onOptionsChange);
  useEffect(
    () =>
      listening ? bindMidiKeys(midi, { device, trigger: pads }) : undefined,
    [device, listening, midi, pads]
  );

  useEffect(() => {
    const agent = getAgent();
    const tell = (details: { cancel: () => void; source: string }) => {
      onChange({ cancel: details.cancel, source: details.source });
    };
    const stops = [
      agent.register(pads),
      agent.register(velocity),
      agent.register(pattern),
      agent.register(chosen),
      pads.guard((_, details) => tell(details)),
      pattern.guard((_, details) => tell(details)),
      chosen.guard((_, details) => tell(details)),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [chosen, onChange, pads, pattern, velocity]);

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
        <Pads chosen={chosen} layout={layout} pads={pads} velocity={velocity} />
      </div>
      <div className={GRID_AREA_CLASS}>
        <Grid chosen={chosen} pattern={pattern} />
      </div>
    </div>
  );
  if (settings.offscreen) {
    bar = <span className={KIT_NAME_CLASS}>{KIT_NAME}</span>;
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the pads, the velocity, the pattern and the pad chosen are
        still there for the agent, and the kit still sounds.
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
        <HistoryButtons history={history} />
      </div>
      <div className="min-h-0 flex-1">{views}</div>
    </div>
  );
}
