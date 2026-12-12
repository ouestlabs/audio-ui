import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { createMidiInput, type MidiInput } from "@/engine/midi";
import { pageAgent } from "@/models/agent";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/models/arrangement/transport-keys";
import { followChoice, type Parameter } from "@/models/parameter";
import {
  useChoice,
  useKeyboardLayout,
  useParameter,
  useSequence,
  useTrigger,
} from "@/models/react";
import { bindRecordingSteps } from "@/models/sequence/recording-steps";
import {
  bindPadKeys,
  padKeyLetters,
  padKeysOf,
} from "@/models/trigger/computer-keys";
import { bindMidiKeys } from "@/models/trigger/midi-keys";
import { sayNotes } from "@/models/trigger/said";
import { Pad, PadItem } from "@/registry/bases/audio-ui/elements/pad";
import { ParameterField } from "@/registry/bases/audio-ui/elements/parameter-field";
import { Sequencer } from "@/registry/bases/audio-ui/elements/sequencer";
import { ChoiceMenu } from "@/registry/bases/audio-ui/panels/choice-menu";
import { HistoryButtons } from "@/registry/bases/audio-ui/panels/history-buttons";
import { MidiToggle } from "@/registry/bases/audio-ui/panels/midi-toggle";
import {
  ChoiceControl,
  NumberControl,
  VolumeControl,
} from "@/registry/bases/audio-ui/panels/panel-controls";
import { TransportBar } from "@/registry/bases/audio-ui/panels/transport-bar";
import {
  choosePadsStruck,
  createKit,
  type Kit,
  PAD_COLUMNS,
  panelOf,
  playheadOf,
  type RowControls,
  recordedStepsOf,
} from "@/registry/lib/drums/drum-machine";
import {
  createKitSound,
  followRows,
  playPattern,
} from "@/registry/lib/drums/drum-machine-sound";
import { webAudio } from "@/registry/lib/web-audio";

/** The pad chosen, as a view follows it. */
function useChosen(chosen: Parameter) {
  return useSyncExternalStore(chosen.subscribe, chosen.get, chosen.get);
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
    <div className="flex items-center justify-between gap-2 px-3 pt-3">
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
  pads,
  velocity,
}: Pick<Kit, "chosen" | "pads" | "velocity"> & {
  layout?: ReadonlyMap<string, string>;
}) {
  const area = useRef<HTMLDivElement>(null);
  const { pads: bound } = useTrigger(pads);
  const picked = useChosen(chosen);
  const list = usePads(pads);
  const keys = useMemo(
    () =>
      padKeysOf(
        list.map((pad) => pad.id),
        PAD_COLUMNS
      ),
    [list]
  );
  const letters = useMemo(() => padKeyLetters(keys, layout), [keys, layout]);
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
        className="h-full"
        columns={PAD_COLUMNS}
        dir="ltr"
        style={{
          gridTemplateRows: `repeat(${Math.max(1, Math.ceil(list.length / PAD_COLUMNS))}, minmax(0, 1fr))`,
        }}
      >
        {list.map((pad) => (
          <PadItem
            aria-keyshortcuts={letters.get(pad.id)}
            className="relative aspect-auto after:pointer-events-none after:absolute after:end-2 after:top-2 after:font-mono after:text-[0.625rem] after:opacity-70 after:content-[attr(data-computer-key)] data-chosen:not-data-[selected]:border-foreground/50"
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

/** A row's panel: its instrument's controls by its groups, a knob each, a Drum Synth's voice by a detent per drum, then its pan and its volume, the row's meter beside the volume's dial. */
function PadControls({
  levels,
  sound,
}: Pick<Kit, "levels"> & { sound: RowControls }) {
  const groups = useMemo(() => panelOf(sound), [sound]);
  return (
    <div
      aria-label={sound.controls.panel.label}
      className="flex shrink-0 flex-wrap justify-around gap-x-1 gap-y-2 border-t px-2 py-2.5 [--audio-readout-ink:var(--muted-foreground)] [--audio-readout:transparent] [&_[data-slot$=-value]]:shadow-none"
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
function PadPanel({
  chosen,
  controlsOf,
  levels,
  tracks,
}: Pick<Kit, "chosen" | "controlsOf" | "levels" | "tracks">) {
  const picked = String(useChosen(chosen));
  const sound = useRowControls({ controlsOf, tracks }, picked);
  return sound ? (
    <PadControls key={sound.controls.panel.id} levels={levels} sound={sound} />
  ) : null;
}

/** The pattern's head over the grid: the beat by name as a menu of the beats, the pattern's length, 16 or 32 steps, its swing, and the velocity the computer's keys strike at. */
function PatternHead({
  beatPreset,
  length,
  swing,
  velocity,
}: Pick<Kit, "beatPreset" | "length" | "swing" | "velocity">) {
  const { options, segmented } = useChoice(length);
  const { field: swingField } = useParameter(swing);
  const { field: velocityField } = useParameter(velocity);
  const { onValueChange } = segmented;
  const choose = useCallback(
    (
      values: string[],
      details: { cancel: () => void; reason: string; source?: string }
    ) => onValueChange(values[0] ?? null, details),
    [onValueChange]
  );
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 pb-3">
      <ChoiceMenu parameter={beatPreset} />
      <ToggleGroup
        aria-label={segmented["aria-label"]}
        data-agent-hidden=""
        deselectable={false}
        onValueChange={choose}
        value={[segmented.value]}
        variant="outline"
      >
        {options.map((option) => (
          <ToggleGroupItem
            dir="auto"
            key={String(option.value)}
            value={String(option.value)}
          >
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="w-32 shrink-0" data-agent-hidden>
        <ParameterField {...swingField} />
      </div>
      <div className="w-32 shrink-0" data-agent-hidden>
        <ParameterField {...velocityField} />
      </div>
    </div>
  );
}

/** The pattern's grid, filling the room under its head: a row of steps per pad, the rows sharing its height, each step fainter the softer it plays, the velocities of the pad chosen under its row, the step the transport plays marked. */
function Grid({
  chosen,
  pattern,
  rows,
  tracks,
  transport,
}: Pick<Kit, "chosen" | "pattern" | "rows" | "tracks" | "transport">) {
  const { sequencer } = useSequence(pattern);
  const picked = useChosen(chosen);
  const row = useRows({ rows, tracks }).findIndex((each) => each.id === picked);
  const playhead = useMemo(() => playheadOf(transport), [transport]);
  return (
    // Its time runs left to right, right to left too.
    <Sequencer
      dir="ltr"
      {...sequencer}
      beatEvery={4}
      className="flex-1 [&_[data-recorded]]:bg-destructive/70! [&_[data-slot=sequencer-cell]]:h-auto [&_[data-slot=sequencer-cell]]:min-h-6 [&_[data-slot=sequencer-cells]]:auto-cols-[minmax(0.625rem,1fr)] [&_[data-slot=sequencer-cells]:first-child]:flex-1 [&_[data-slot=sequencer-steps]]:self-stretch [&_[data-slot=sequencer-velocity]]:h-6"
      shadeByVelocity
      size="sm"
      source={playhead}
      velocityRow={row}
    />
  );
}

/**
 * A drum machine: its rows are the chains of a drum rack, nine to start, each
 * a Drum Synth, struck as pads by a pointer, the computer's keys (three rows
 * of three from Q, by their place), a MIDI device (by the General MIDI notes)
 * and an agent, the hats cutting each other short; the panel of the row
 * chosen under them; beside them the pattern, a row of 16 or 32 steps per
 * row, a step on or off by a press, a stroke, a key or the agent, the
 * velocities of the row chosen under it, played in a loop by the transport
 * with its swing, and recorded from the pads struck while it plays. A kit or
 * a beat chosen by name loads it; every change is a step of undo. Space plays
 * and stops, L switches the loop, F9 records. An agent strikes the pads,
 * edits the pattern, adds, copies, moves and sets the rows through the chains,
 * and runs the transport through the page's agent.
 */
export default function BlockDrumMachine() {
  const kit = useMemo(() => createKit(), []);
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
  // The rack the rows start as: the sound follows it from there.
  const sound = useMemo(
    () =>
      createKitSound(kit.rack(), {
        context: () => webAudio.getContext(),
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
      agent.register(chosen),
      agent.register(kitPreset),
      agent.register(beatPreset),
      agent.register(length),
      agent.register(swing),
      agent.register(transport),
      agent.register(recording),
      agent.register(levels),
      // The rows, which the agent adds, copies, moves and sets as it does a track's chain.
      agent.register(kit.chains),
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
    <div className="cn-audio-panel flex h-full min-h-68 w-full min-w-0 flex-col overflow-hidden border bg-card">
      <div className="@container/bar flex shrink-0 items-center justify-between gap-6 border-b px-3 py-2 @max-2xl/bar:gap-2">
        <div className="min-w-0 flex-1" data-agent-hidden>
          <TransportBar
            meter={meter}
            recording={recording}
            shortcuts={transportSwitchKeys}
            transport={transport}
          />
        </div>
        <HistoryButtons history={history} />
      </div>
      {/* The pads beside the pattern, or over it where the block is narrow. */}
      <div className="@container/views flex min-h-0 flex-1 flex-col">
        <div
          className="flex min-h-0 flex-1 @max-xl/views:flex-col @max-xl/views:overflow-y-auto"
          ref={panel}
        >
          <div className="flex w-76 shrink-0 flex-col overflow-y-auto border-e @max-xl/views:w-full @max-xl/views:border-e-0 @max-xl/views:border-b">
            <KitHead
              kitPreset={kitPreset}
              listening={listening}
              midi={midi}
              onListeningChange={setListening}
            />
            <div className="min-h-32 shrink basis-76 p-3">
              <Pads
                chosen={chosen}
                layout={layout}
                pads={pads}
                velocity={velocity}
              />
            </div>
            <PadPanel
              chosen={chosen}
              controlsOf={kit.controlsOf}
              levels={levels}
              tracks={kit.tracks}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col overflow-auto p-3 @max-xl/views:flex-none">
            <PatternHead
              beatPreset={beatPreset}
              length={length}
              swing={swing}
              velocity={velocity}
            />
            <Grid
              chosen={chosen}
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
