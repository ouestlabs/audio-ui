import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { HistoryButtons } from "@/components/audio-ui/history-buttons";
import { Pad, PadItem } from "@/components/audio-ui/pad";
import {
  ChoiceControl,
  NumberControl,
  VolumeControl,
} from "@/components/audio-ui/panel-controls";
import { ParameterField } from "@/components/audio-ui/parameter-field/react";
import { Sequencer } from "@/components/audio-ui/sequencer";
import { TransportBar } from "@/components/audio-ui/transport-bar";
import { getAgent } from "@/lab/agent/bridge";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@/lab/elements/segmented-control";
import {
  FIELD_AREA_CLASS,
  GRID_AREA_CLASS,
  GRID_CLASS,
  PAD_CLASS,
  PAD_GRID_CLASS,
  PAD_GROUP_CLASS,
  PAD_PANEL_CLASS,
  PADS_AREA_CLASS,
  PADS_CLASS,
  PATTERN_HEAD_CLASS,
  TRANSPORT_AREA_CLASS,
} from "@/lab/experiments/drum-machine/drum-machine.look";
import {
  BEAT_IDS,
  chooseLength,
  KIT_IDS,
  LENGTHS_LABEL,
  PAD_KEYS,
  rowOf,
} from "@/lab/experiments/drum-machine/drum-machine.model";
import { Mounted } from "@/lab/experiments/mounted";
import { useKeyboardLayout } from "@/lab/experiments/use-keyboard-layout";
import { useMidiDevices } from "@/lab/experiments/use-midi-devices";
import { choose, chosen as chosenIn } from "@/lab/lib/search";
import type { BenchProps } from "@/lab/types";
import {
  choosePadsStruck,
  createKit,
  type Kit,
  LENGTHS,
  PAD_COLUMNS,
  PADS,
  panelOf,
  playheadOf,
  type RowControls,
  recordedStepsOf,
} from "@/lib/drum-machine";
import {
  createKitSound,
  followRows,
  playPattern,
} from "@/lib/drum-machine-sound";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/lib/models/arrangement/transport-keys";
import { followChoice, type Parameter } from "@/lib/models/parameter";
import { useParameter, useSequence, useTrigger } from "@/lib/models/react";
import { bindRecordingSteps } from "@/lib/models/recording/recording-steps";
import { bindPadKeys, padKeyLetters } from "@/lib/models/trigger/computer-keys";
import { bindMidiKeys } from "@/lib/models/trigger/midi-keys";
import { sayNotes } from "@/lib/models/trigger/said";
import { webAudio } from "@/lib/web-audio";

/** The pad chosen, as a view follows it. */
function useChosen(chosen: Parameter) {
  return useSyncExternalStore(chosen.subscribe, chosen.get, chosen.get);
}

/** The bar: the transport, play, the loop, record, the position and the tempo. */
function Bar({
  meter,
  recording,
  transport,
}: Pick<Kit, "meter" | "recording" | "transport">) {
  return (
    <div className={TRANSPORT_AREA_CLASS} data-agent-hidden>
      <TransportBar
        meter={meter}
        recording={recording}
        shortcuts={transportSwitchKeys}
        transport={transport}
      />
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
    <div className="h-full" ref={area}>
      {/* Laid out as the computer's keys that strike them, right to left too. */}
      <Pad
        {...bound}
        className={PAD_GRID_CLASS}
        columns={PAD_COLUMNS}
        dir="ltr"
      >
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

/** A pad's panel, as in Vue and on the web: its Drum Synth's controls by its groups, a knob each, its voice by a detent per drum, then its pan and its volume, the pad's meter beside the volume's dial. */
function PadControls({
  levels,
  sound,
}: Pick<Kit, "levels"> & { sound: RowControls }) {
  const groups = useMemo(() => panelOf(sound), [sound]);
  return (
    <div
      aria-label={sound.controls.panel.label}
      className={PAD_PANEL_CLASS}
      role="group"
    >
      {groups.map((group) => (
        <div
          aria-label={group.label}
          className={PAD_GROUP_CLASS}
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

/** The panel of the pad chosen, under the pads. */
function PadPanel({
  chosen,
  controlsOf,
  levels,
}: Pick<Kit, "chosen" | "controlsOf" | "levels">) {
  const picked = String(useChosen(chosen));
  const sound = controlsOf(picked);
  return sound ? (
    <PadControls key={picked} levels={levels} sound={sound} />
  ) : null;
}

/** The pattern's head over the grid, as in Vue and on the web: its length, the lengths at hand, its swing, and the velocity the computer's keys strike at. */
function PatternHead({
  length,
  swing,
  velocity,
}: Pick<Kit, "length" | "swing" | "velocity">) {
  const { field: lengthField } = useParameter(length);
  const { field: swingField } = useParameter(swing);
  const { field: velocityField } = useParameter(velocity);
  const chooseAtHand = useCallback(
    (
      value: string | null,
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      if (!chooseLength(length, value, details)) {
        details.cancel();
      }
    },
    [length]
  );
  return (
    <div className={PATTERN_HEAD_CLASS}>
      <div className={FIELD_AREA_CLASS} data-agent-hidden>
        <ParameterField {...lengthField} />
      </div>
      <SegmentedControl
        aria-label={LENGTHS_LABEL}
        data-agent-hidden=""
        onValueChange={chooseAtHand}
        value={String(lengthField.value)}
      >
        <SegmentedControlIndicator />
        {LENGTHS.map((each) => (
          <SegmentedControlItem dir="auto" key={each} value={String(each)}>
            {each}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <div className={FIELD_AREA_CLASS} data-agent-hidden>
        <ParameterField {...swingField} />
      </div>
      <div className={FIELD_AREA_CLASS} data-agent-hidden>
        <ParameterField {...velocityField} />
      </div>
    </div>
  );
}

/** The pattern's grid: a row of sixteen steps per pad, each fainter the softer it plays, the velocities of the pad chosen under its row, the step the transport plays marked. */
function Grid({
  chosen,
  pattern,
  transport,
}: Pick<Kit, "chosen" | "pattern" | "transport">) {
  const { sequencer } = useSequence(pattern);
  const picked = useChosen(chosen);
  const playhead = useMemo(() => playheadOf(transport), [transport]);
  return (
    // Its time runs left to right, right to left too.
    <Sequencer
      dir="ltr"
      {...sequencer}
      beatEvery={4}
      className={GRID_CLASS}
      shadeByVelocity
      size="sm"
      source={playhead}
      velocityRow={rowOf(picked)}
    />
  );
}

/** The pads, the panel of the pad chosen under them, and beside them the grid under its head, the steps being recorded marked, the transport's keys over the page: Space plays and stops, L switches the loop, F9 records. */
function Views({
  layout,
  ...kit
}: Pick<
  Kit,
  | "chosen"
  | "controlsOf"
  | "length"
  | "levels"
  | "meter"
  | "pads"
  | "pattern"
  | "recording"
  | "swing"
  | "transport"
  | "velocity"
> & {
  layout?: ReadonlyMap<string, string>;
}) {
  const {
    chosen,
    controlsOf,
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
  return (
    <div className="flex h-full" ref={panel}>
      <div className={PADS_AREA_CLASS}>
        <div className={PADS_CLASS}>
          <Pads
            chosen={chosen}
            layout={layout}
            pads={pads}
            velocity={velocity}
          />
        </div>
        <PadPanel chosen={chosen} controlsOf={controlsOf} levels={levels} />
      </div>
      <div className={GRID_AREA_CLASS}>
        <PatternHead length={length} swing={swing} velocity={velocity} />
        <Grid chosen={chosen} pattern={pattern} transport={transport} />
      </div>
    </div>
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
  onSettingsChange,
  settings,
}: BenchProps) {
  // The link's kit and beat are what the bench starts from, with nothing to undo.
  const [first] = useState(() => ({
    beat: chosenIn(settings, "beat", BEAT_IDS),
    kit: chosenIn(settings, "kit", KIT_IDS),
  }));
  const kit = useMemo(() => createKit(confirm, first), [confirm, first]);
  const {
    beatPreset,
    chosen,
    controlsOf,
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
  const sound = useMemo(
    () =>
      createKitSound(kit.rack(), {
        context: () => webAudio.getContext(),
        levels: kit.levels,
      }),
    [kit]
  );
  useEffect(() => () => sound.dispose(), [sound]);
  useEffect(() => () => recording.destroy(), [recording]);
  // The link's kit and beat, loaded once they change there; one chosen by the agent, or an undo, written there in turn.
  const linkedKit = chosenIn(settings, "kit", KIT_IDS);
  const linkedBeat = chosenIn(settings, "beat", BEAT_IDS);
  useEffect(() => {
    for (const [preset, linked] of [
      [kitPreset, linkedKit],
      [beatPreset, linkedBeat],
    ] as const) {
      if (preset.get() !== linked) {
        preset.set(linked, { reason: "settings", source: "user" });
      }
    }
  }, [beatPreset, kitPreset, linkedBeat, linkedKit]);
  useEffect(() => {
    const written = (key: string, values: readonly string[], value: unknown) =>
      onSettingsChange?.(choose(key, values, String(value)));
    const stops = [
      kitPreset.subscribe((change) => {
        if (change.type === "commit") {
          written("kit", KIT_IDS, kitPreset.get());
        }
      }),
      beatPreset.subscribe((change) => {
        if (change.type === "commit") {
          written("beat", BEAT_IDS, beatPreset.get());
        }
      }),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [beatPreset, kitPreset, onSettingsChange]);
  // Heard as it is struck, as the transport plays the pattern, and as each pad's controls set it; the pad chosen metered.
  useEffect(() => pads.onNote(sound.play), [pads, sound]);
  // What the agent strikes said to a screen reader, the pads struck together at once.
  useEffect(() => sayNotes(pads), [pads]);
  useEffect(() => followRows(sound, kit), [kit, sound]);
  useEffect(
    () =>
      followChoice(chosen, (id) => {
        sound.meter(id);
      }),
    [chosen, sound]
  );
  useEffect(
    () => playPattern(sound, { pattern, swing, transport }),
    [pattern, sound, swing, transport]
  );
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
      agent.register(kitPreset),
      agent.register(beatPreset),
      agent.register(length),
      agent.register(swing),
      agent.register(transport),
      agent.register(recording),
      agent.register(levels),
      // The panel and the controls of the pad chosen, as it is chosen: the next step of the same call reaches them.
      followChoice(chosen, (id) => {
        const padSound = controlsOf(id);
        if (!padSound) {
          return;
        }
        const { controls, pan } = padSound;
        const registered = [controls.panel, ...controls.parameters, pan].map(
          (model) => agent.register(model)
        );
        return () => {
          for (const stop of registered) {
            stop();
          }
        };
      }),
      pads.guard((_, details) => tell(details)),
      pattern.guard((_, details) => tell(details)),
      chosen.guard((_, details) => tell(details)),
      kitPreset.guard((_, details) => tell(details)),
      beatPreset.guard((_, details) => tell(details)),
      length.guard((_, details) => tell(details)),
      swing.guard((_, details) => tell(details)),
      // Each pad's, whoever is chosen: its controls are made as they are asked for, and kept.
      ...PADS.pads.flatMap(({ id }) => {
        const padSound = controlsOf(id);
        return padSound
          ? [...padSound.controls.parameters, padSound.pan].map((parameter) =>
              parameter.guard((_, details) => tell(details))
            )
          : [];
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
    controlsOf,
    kitPreset,
    length,
    levels,
    onChange,
    pads,
    pattern,
    recording,
    swing,
    transport,
    velocity,
  ]);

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

  let bar: ReactNode = (
    <Bar meter={meter} recording={recording} transport={transport} />
  );
  let views = (
    <Views
      chosen={chosen}
      controlsOf={controlsOf}
      layout={layout}
      length={length}
      levels={levels}
      meter={meter}
      pads={pads}
      pattern={pattern}
      recording={recording}
      swing={swing}
      transport={transport}
      velocity={velocity}
    />
  );
  if (settings.offscreen) {
    bar = null;
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the pads, the velocity, the pattern, its length and its swing,
        the pad chosen, its sound, the transport and the recording are still
        there for the agent, and the kit still sounds.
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
