import {
  type ReactNode,
  Suspense,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ParameterDescriptor, ParameterValue } from "@/engine/device";
import type { Tempo } from "@/engine/time";
import { valueOfNumber } from "@/models/automation/line";
import type { Played } from "@/models/automation/played";
import { type DeviceChains, findDevice } from "@/models/chain";
import { deviceParameterId } from "@/models/chain/parameters";
import {
  type ChainZone,
  DRUM_RACK_DEVICE,
  type DrumSound,
  INSTRUMENT_RACK_DEVICE,
  type Rack,
  rackDevices,
  type TrackDevice,
} from "@/models/chain/rack";
import type { Hold } from "@/models/gesture";
import { useHold } from "@/models/react";
import { devicePanel } from "@/registry/bases/audio-ui/device-panels";
import {
  DeviceChain,
  DeviceChainSlot,
  DeviceChainSlotControls,
  type DeviceWindowPlace,
} from "@/registry/bases/audio-ui/elements/device-chain";
import { MenuCaret } from "@/registry/bases/audio-ui/panels/choice-menu";
import { DrumRackPanel } from "@/registry/bases/audio-ui/panels/drum-rack-panel";
import {
  type LiveValues,
  LiveValuesProvider,
} from "@/registry/bases/audio-ui/panels/live-values";
import {
  RackPanel,
  type RackParameter,
} from "@/registry/bases/audio-ui/panels/rack-panel";
import { libraryDevice } from "@/registry/lib/devices/device-library";

/** What every part of the chain is told: the chains, the track, the tempo a time parameter syncs to, how a pad plays a note, and what makes a control's turn one step. */
interface ChainContext {
  chains: DeviceChains;
  /** Makes what a control changes while it is held one step of undo. */
  oneStep: Hold["change"];
  onNoteOff?: (pitch: number) => void;
  onNoteOn?: (pitch: number, velocity: number) => void;
  /** Files dropped on a drum rack's pad, or picked with its Sample button: the drum rack by its id, the pad's note. */
  onPadFiles?: (rack: string, note: number, files: File[]) => void;
  played?: Played;
  tempo?: Tempo;
  track: string;
}

/** How often a panel is drawn again as its automation plays, in milliseconds: its knobs follow each frame, its curves and what else it draws this often. */
const DRAWN_EVERY = 125;

type State = Readonly<Record<string, ParameterValue>>;
const NOTHING: State = {};
const NO_PARAMETERS: readonly ParameterDescriptor[] = [];

/** What the automation plays of a device, by its own parameters' ids: none while nothing is followed. */
function useLiveDevice(
  played: Played | undefined,
  track: string,
  device: string,
  parameters: readonly ParameterDescriptor[]
): LiveValues | undefined {
  return useMemo(
    () =>
      played && {
        get: (id) => {
          const number = played.get(track, deviceParameterId(device, id));
          const parameter = parameters.find((each) => each.id === id);
          return number === undefined || !parameter
            ? number
            : valueOfNumber(parameter, number);
        },
        subscribe: played.subscribe,
      },
    [device, parameters, played, track]
  );
}

/** A device's state with what its automation plays over it, read again now and then, in a transition: what its panel draws besides its controls. */
function useDrawnState(
  state: State,
  live: LiveValues | undefined,
  parameters: readonly ParameterDescriptor[]
): State {
  const [over, setOver] = useState(NOTHING);
  useEffect(() => {
    if (!live) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      timer = undefined;
      const next = Object.fromEntries(
        parameters.flatMap(({ id }) => {
          const value = live.get(id);
          return value === undefined ? [] : [[id, value]];
        })
      );
      startTransition(() =>
        setOver((now) =>
          Object.keys({ ...now, ...next }).every((id) => now[id] === next[id])
            ? now
            : next
        )
      );
    };
    const stop = live.subscribe(() => {
      timer ??= setTimeout(look, DRAWN_EVERY);
    });
    look();
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [live, parameters]);
  return useMemo(
    () => (over === NOTHING ? state : { ...state, ...over }),
    [over, state]
  );
}

/** Where a chain is: the track's own, or a rack's chain, which takes an instrument when it is an instrument rack's or a drum rack's. */
type ChainPlace =
  | { chain: string; instruments: boolean; rack: string }
  | undefined;

/** What a rack's macros can turn: the parameters of every device inside it, by device. */
function parametersOf(devices: readonly TrackDevice[]): RackParameter[] {
  return devices.flatMap((device) => {
    const entry = device.rack ? undefined : libraryDevice(device.device);
    return entry
      ? entry.device.parameters.map((parameter) => ({
          device: device.id,
          deviceName: entry.device.name,
          label: parameter.label,
          parameter: parameter.id,
        }))
      : [];
  });
}

/** The note of a drum rack's lowest pad, or C2 when it has none. */
const lowestPad = (rack: Rack) =>
  Math.min(
    ...rack.chains.flatMap((item) => (item.pad ? [item.pad.note] : [])),
    rack.chains.some((item) => item.pad) ? 127 : 36
  );

/** What the Key list holds for a device's own sound. */
const OWN_KEY = "own";

/**
 * The track a device that takes a sidechain listens to, in its title bar
 * (MIX-026): its own sound, or another track of clips, that track's sound
 * after its devices and before its volume, so a muted kick still keys it.
 */
function KeyFrom({
  chains,
  device,
  track,
}: {
  chains: DeviceChains;
  device: TrackDevice;
  track: string;
}) {
  // It reads the other tracks and their names, which change in place: the React Compiler would keep the first ones.
  "use no memo";

  const keys = chains.keys(track);
  const chosen = keys.find((each) => each.id === device.key)?.name;
  const pick = useCallback(
    (value: string) =>
      chains.keyFrom(track, device.id, value === OWN_KEY ? undefined : value, {
        source: "pointer",
      }),
    [chains, device.id, track]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Key from: ${chosen ?? "its own sound"}`}
        className="h-6 max-w-28 px-1.5 text-xs"
        data-agent-hidden=""
        data-part="key-from"
        render={<Button size="xs" variant="outline" />}
      >
        <span className="text-muted-foreground">Key</span>
        <span className="truncate">{chosen ?? "own"}</span>
        <MenuCaret />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="Key from" data-agent-hidden="">
        <DropdownMenuRadioGroup
          onValueChange={pick}
          value={device.key ?? OWN_KEY}
        >
          <DropdownMenuRadioItem closeOnSelect value={OWN_KEY}>
            Its own sound
          </DropdownMenuRadioItem>
          {keys.map((each) => (
            <DropdownMenuRadioItem closeOnSelect key={each.id} value={each.id}>
              {each.name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A device of the library on a chain: its own panel, its switch and fold, its key when it takes a sidechain, and its state set as it is turned. */
function Slot({ device, ...context }: ChainContext & { device: TrackDevice }) {
  const { chains, oneStep, tempo, track } = context;
  const face = devicePanel(device.device);
  const entry = libraryDevice(device.device);
  const [folded, setFolded] = useState(false);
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
  const parameters = entry?.device.parameters ?? NO_PARAMETERS;
  const live = useLiveDevice(context.played, track, device.id, parameters);
  const drawn = useDrawnState(shown, live, parameters);
  const change = useCallback(
    (state: State) =>
      // What was turned alone: what the automation plays of the others is not theirs to keep.
      oneStep(() =>
        chains.set(
          track,
          device.id,
          Object.fromEntries(
            Object.entries(state).filter(([id, value]) => value !== drawn[id])
          ),
          { source: "pointer" }
        )
      ),
    [chains, device.id, drawn, oneStep, track]
  );
  const toggle = useCallback(
    () => chains.toggle(track, device.id, undefined, { source: "pointer" }),
    [chains, device.id, track]
  );
  // The square of the title bar is the device's own `enabled` switch when it has one, else the device's switch on the chain.
  const hasEnabled = entry?.device.parameters.some(
    (parameter) => parameter.id === "enabled" && parameter.kind === "toggle"
  );
  const setEnabled = useCallback(
    (on: boolean) => change({ ...drawn, enabled: on }),
    [change, drawn]
  );
  if (!(face && entry)) {
    return null;
  }
  return (
    <DeviceChainSlot
      className={face.width}
      enabled={hasEnabled ? drawn.enabled !== false : device.on !== false}
      folded={folded}
      glyph={entry.device.glyph}
      onEnabledChange={hasEnabled ? setEnabled : toggle}
      onFoldedChange={setFolded}
      title={entry.device.name}
      value={device.id}
    >
      {/* Its panel loads the first time a device of its kind is drawn: the slot holds its width until then. */}
      <Suspense fallback={null}>
        <LiveValuesProvider value={live}>
          <face.Panel onValueChange={change} tempo={tempo} value={drawn}>
            {entry.device.sidechain ? (
              <KeyFrom chains={chains} device={device} track={track} />
            ) : null}
            <DeviceChainSlotControls />
          </face.Panel>
        </LiveValuesProvider>
      </Suspense>
    </DeviceChainSlot>
  );
}

/** The macros, the chains' mixes, and the switch of a rack on a track, as the chains change them. */
function useRack({ chains, oneStep, track }: ChainContext, rack: string) {
  return useMemo(() => {
    const by = { source: "pointer" };
    return {
      map: (index: number, parameter: RackParameter) =>
        chains.map(
          track,
          rack,
          index,
          { device: parameter.device, parameter: parameter.parameter },
          by
        ),
      mix: (
        chain: string,
        mix: Partial<{
          gain: number;
          muted: boolean;
          pan: number;
          soloed: boolean;
        }>
      ) => oneStep(() => chains.setChain(track, rack, chain, { mix }, by)),
      removeChain: (chain: string) =>
        chains.removeChain(track, rack, chain, by),
      toggle: () => chains.toggle(track, rack, undefined, by),
      turn: (index: number, value: number) =>
        oneStep(() => chains.macro(track, rack, index, value, by)),
      unmap: (index: number, mapping: { device: string; parameter: string }) =>
        chains.unmap(track, rack, index, mapping.device, mapping.parameter, by),
    };
  }, [chains, oneStep, rack, track]);
}

/** A rack on a chain: its macros and chains, and the picked chain's devices. */
function RackSlot({
  device,
  ...context
}: ChainContext & { device: TrackDevice }) {
  const { chains, oneStep, track } = context;
  const live = useLiveDevice(context.played, track, device.id, NO_PARAMETERS);
  const rack = device.rack ?? { chains: [], macros: [] };
  // An instrument rack's chains each start with an instrument, played in layers by their zones.
  const layered = device.device === INSTRUMENT_RACK_DEVICE;
  const [folded, setFolded] = useState(false);
  const [picked, setPicked] = useState("");
  const [macrosShown, setMacrosShown] = useState(false);
  const [zonesShown, setZonesShown] = useState(false);
  const selected =
    rack.chains.find((item) => item.id === picked) ?? rack.chains[0];
  const parameters = useMemo(() => parametersOf(rackDevices(rack)), [rack]);
  const { map, mix, removeChain, toggle, turn, unmap } = useRack(
    context,
    device.id
  );
  const addChain = useCallback(
    () => chains.addChain(track, device.id, { source: "pointer" }),
    [chains, device.id, track]
  );
  const zone = useMemo(
    () =>
      layered
        ? (chain: string, patch: Partial<ChainZone>) =>
            oneStep(() =>
              chains.setChain(
                track,
                device.id,
                chain,
                { zone: patch },
                { source: "pointer" }
              )
            )
        : undefined,
    [chains, device.id, layered, oneStep, track]
  );
  const place = useMemo(
    () =>
      selected
        ? { chain: selected.id, instruments: layered, rack: device.id }
        : undefined,
    [device.id, layered, selected]
  );
  const title = layered ? "Instrument rack" : "Rack";
  return (
    <DeviceChainSlot
      enabled={device.on !== false}
      folded={folded}
      onEnabledChange={toggle}
      onFoldedChange={setFolded}
      title={title}
      value={device.id}
    >
      <LiveValuesProvider value={live}>
        <RackPanel
          controls={<DeviceChainSlotControls />}
          enabled={device.on !== false}
          macrosShown={macrosShown}
          onAddChain={addChain}
          onChainMix={mix}
          onEnabledChange={toggle}
          onMacroChange={turn}
          onMacrosShownChange={setMacrosShown}
          onMapMacro={map}
          onRemoveChain={removeChain}
          onSelectChain={setPicked}
          onUnmapMacro={unmap}
          onZoneChange={zone}
          onZonesShownChange={setZonesShown}
          parameters={parameters}
          rack={rack}
          selectedChain={selected?.id ?? null}
          title={title}
          zonesShown={zonesShown}
        >
          {selected ? (
            <Chain
              className="min-h-0"
              devices={selected.devices}
              end={
                selected.devices.length === 0 ? (
                  <p className="self-center px-2 text-muted-foreground text-xs">
                    {layered
                      ? `Drag an instrument, then effects, from the library into ${selected.name}.`
                      : `Drag a device from the library into ${selected.name}.`}
                  </p>
                ) : null
              }
              place={place}
              {...context}
            />
          ) : null}
        </RackPanel>
      </LiveValuesProvider>
    </DeviceChainSlot>
  );
}

/** A drum rack, the track's instrument: its macros, its pads, and the picked pad's devices. */
function DrumSlot({
  device,
  ...context
}: ChainContext & { device: TrackDevice }) {
  const { chains, oneStep, onNoteOff, onNoteOn, onPadFiles, track } = context;
  const live = useLiveDevice(context.played, track, device.id, NO_PARAMETERS);
  const rack = device.rack ?? { chains: [], macros: [] };
  const dropped = useCallback(
    (at: number, files: File[]) => onPadFiles?.(device.id, at, files),
    [device.id, onPadFiles]
  );
  const [folded, setFolded] = useState(false);
  const [note, setNote] = useState(() => lowestPad(rack));
  // Striking a pad picks it: its devices are drawn in a transition, after the pad has answered the strike.
  const pick = useCallback(
    (next: number) => startTransition(() => setNote(next)),
    []
  );
  const [macrosShown, setMacrosShown] = useState(false);
  const pad = rack.chains.find((item) => item.pad?.note === note);
  const parameters = useMemo(() => parametersOf(rackDevices(rack)), [rack]);
  const { map, mix, removeChain, toggle, turn, unmap } = useRack(
    context,
    device.id
  );
  const pads = useMemo(() => {
    const by = { source: "pointer" };
    return {
      change: (chain: string, change: { decay?: number; tune?: number }) =>
        oneStep(() => chains.changePad(track, device.id, chain, change, by)),
      choke: (chain: string, choke: number | null) =>
        chains.choke(track, device.id, chain, choke ?? undefined, by),
      rename: (chain: string, name: string) =>
        chains.setChain(track, device.id, chain, { name }, by),
      sound: (at: number, sound: DrumSound, name: string) =>
        chains.pad(track, device.id, at, sound, name, by),
    };
  }, [chains, device.id, oneStep, track]);
  const padPlace = useMemo(
    () =>
      pad ? { chain: pad.id, instruments: true, rack: device.id } : undefined,
    [device.id, pad]
  );
  return (
    <DeviceChainSlot
      enabled={device.on !== false}
      folded={folded}
      onEnabledChange={toggle}
      onFoldedChange={setFolded}
      title="Drum rack"
      value={device.id}
    >
      <LiveValuesProvider value={live}>
        <DrumRackPanel
          controls={<DeviceChainSlotControls />}
          enabled={device.on !== false}
          macrosShown={macrosShown}
          onChainMix={mix}
          onDropFiles={onPadFiles ? dropped : undefined}
          onEnabledChange={toggle}
          onMacroChange={turn}
          onMacrosShownChange={setMacrosShown}
          onMapMacro={map}
          onPadChange={pads.change}
          onPadChoke={pads.choke}
          onPadOff={onNoteOff}
          onPadOn={onNoteOn}
          onPadSound={pads.sound}
          onRemovePad={removeChain}
          onRenamePad={pads.rename}
          onSelectNote={pick}
          onUnmapMacro={unmap}
          parameters={parameters}
          rack={rack}
          selectedNote={note}
        >
          {pad ? (
            <Chain
              className="min-h-0 [&_[data-slot=drum-synth-panel]>[data-slot=pad]]:hidden"
              devices={pad.devices}
              end={
                pad.devices.length === 0 ? (
                  <p className="self-center px-2 text-muted-foreground text-xs">
                    Drag a device from the library onto {pad.name}.
                  </p>
                ) : null
              }
              place={padPlace}
              {...context}
            />
          ) : null}
        </DrumRackPanel>
      </LiveValuesProvider>
    </DeviceChainSlot>
  );
}

/** The devices in their own window, by their id, with where each window is. */
export type DeviceWindows = Readonly<Record<string, DeviceWindowPlace>>;
const NO_WINDOWS: DeviceWindows = {};

/** A chain of devices in a row, the track's or a rack's: each moved, removed or added from the library where it is. */
function Chain({
  className,
  devices,
  end,
  onWindowChange,
  place,
  windows,
  ...context
}: ChainContext & {
  className?: string;
  devices: readonly TrackDevice[];
  /** What closes the chain, after its last device. */
  end?: ReactNode;
  onWindowChange?: (id: string, place: DeviceWindowPlace | null) => void;
  place: ChainPlace;
  windows?: DeviceWindows;
}) {
  const { chains, track } = context;
  const order = useMemo(() => devices.map((device) => device.id), [devices]);
  const { add, canReceive, move, receive, remove } = useMemo(() => {
    const by = { source: "pointer" };
    return {
      // A device of another chain of the track: a rack not into itself, an instrument only where it plays.
      canReceive: (id: string) => {
        const device = findDevice(chains.devices(track), id);
        if (!device || (device.instrument && place && !place.instruments)) {
          return false;
        }
        return !(place && findDevice([device], place.rack));
      },
      receive: (id: string, index: number) =>
        chains.move(
          track,
          id,
          place ? { chain: place.chain, index, rack: place.rack } : { index },
          by
        ),
      add: (device: string, index: number) => {
        // An effect rack's chain takes no instrument.
        if (
          place &&
          !place.instruments &&
          libraryDevice(device)?.device.kind === "instrument"
        ) {
          return;
        }
        chains.add(
          track,
          device,
          place ? { chain: place.chain, index, rack: place.rack } : index,
          by
        );
      },
      move: (id: string, index: number) => chains.move(track, id, index, by),
      remove: (id: string) => chains.remove(track, id, by),
    };
  }, [chains, place, track]);
  return (
    <DeviceChain
      canReceive={canReceive}
      className={className}
      flat
      onAdd={add}
      onMove={move}
      onReceive={receive}
      onRemove={remove}
      onWindowChange={onWindowChange}
      order={order}
      windows={windows}
    >
      {devices.map((device) => {
        if (device.rack && device.device === DRUM_RACK_DEVICE) {
          return <DrumSlot device={device} key={device.id} {...context} />;
        }
        if (device.rack) {
          return <RackSlot device={device} key={device.id} {...context} />;
        }
        return <Slot device={device} key={device.id} {...context} />;
      })}
      {end}
    </DeviceChain>
  );
}

/**
 * A track's device chain over the models: its devices in a row, in the
 * order its sound goes through them, each its own panel; a rack's macros
 * and chains, the picked chain's devices inside it; a drum rack's pads. A
 * device dragged from the library onto it is added there, a slot moved or
 * removed by its header, and a control turned sets the device's state, a
 * whole turn one step of undo, all through the chains (`createDeviceChains`),
 * so an undo or an agent moves it too. `onNoteOn` and `onNoteOff` play a drum rack's pads; `onPadFiles`
 * takes the recordings dropped on one, for the app to read and put there.
 * A device or a whole rack goes in its own window, and one the chain is too
 * short for opens there, so none is ever cut off: `windows` and
 * `onWindowsChange` keep them past an unmount or a reload.
 */
export function TrackChain({
  chains,
  end,
  onNoteOff,
  onNoteOn,
  onPadFiles,
  onWindowsChange,
  played,
  tempo,
  track,
  windows: windowsProp,
}: {
  chains: DeviceChains;
  /** What closes the track's chain, after its last device: a button that adds a rack. */
  end?: ReactNode;
  onNoteOff?: (pitch: number) => void;
  onNoteOn?: (pitch: number, velocity: number) => void;
  /** Files dropped on a drum rack's pad, or picked with its Sample button: the drum rack by its id, the pad's note. Without it, a pad takes no file. */
  onPadFiles?: (rack: string, note: number, files: File[]) => void;
  /** A device was put in its own window, moved in it, or put back in the chain: every window there is now. */
  onWindowsChange?: (windows: DeviceWindows) => void;
  /** What the automation plays (`createPlayed`), which the controls follow: without it, they stay where they are set. */
  played?: Played;
  /** The tempo a time parameter syncs to. */
  tempo?: Tempo;
  /** The track, by its id. */
  track: string;
  /** The devices in their own window, controlled. Leave it out and the chain keeps them itself. */
  windows?: DeviceWindows;
}) {
  const devices = useSyncExternalStore(
    chains.subscribe,
    () => chains.devices(track),
    () => chains.devices(track)
  );
  const oneStep = useHold(chains);
  const [ownWindows, setOwnWindows] = useState(NO_WINDOWS);
  const windows = windowsProp ?? ownWindows;
  const changeWindow = useCallback(
    (id: string, place: DeviceWindowPlace | null) => {
      const { [id]: _was, ...others } = windows;
      const next = place ? { ...others, [id]: place } : others;
      setOwnWindows(next);
      onWindowsChange?.(next);
    },
    [onWindowsChange, windows]
  );
  return (
    <Chain
      chains={chains}
      className="h-full"
      devices={devices}
      end={end}
      oneStep={oneStep}
      onNoteOff={onNoteOff}
      onNoteOn={onNoteOn}
      onPadFiles={onPadFiles}
      onWindowChange={changeWindow}
      place={undefined}
      played={played}
      tempo={tempo}
      track={track}
      windows={windows}
    />
  );
}
