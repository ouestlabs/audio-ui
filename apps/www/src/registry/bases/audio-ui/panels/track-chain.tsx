import {
  type ReactNode,
  Suspense,
  startTransition,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { ParameterValue } from "@/engine/device";
import type { Tempo } from "@/engine/time";
import type { DeviceChains } from "@/models/chain";
import {
  type ChainZone,
  DRUM_RACK_DEVICE,
  type DrumSound,
  INSTRUMENT_RACK_DEVICE,
  type Rack,
  rackDevices,
  type TrackDevice,
} from "@/models/chain/rack";
import { devicePanel } from "@/registry/bases/audio-ui/device-panels";
import {
  DeviceChain,
  DeviceChainSlot,
  DeviceChainSlotControls,
} from "@/registry/bases/audio-ui/elements/device-chain";
import { DrumRackPanel } from "@/registry/bases/audio-ui/panels/drum-rack-panel";
import {
  RackPanel,
  type RackParameter,
} from "@/registry/bases/audio-ui/panels/rack-panel";
import { libraryDevice } from "@/registry/lib/devices/device-library";

/** What every part of the chain is told: the chains, the track, the tempo a time parameter syncs to, and how a pad plays a note. */
interface ChainContext {
  chains: DeviceChains;
  onNoteOff?: (pitch: number) => void;
  onNoteOn?: (pitch: number, velocity: number) => void;
  tempo?: Tempo;
  track: string;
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

/** A device of the library on a chain: its own panel, its switch and fold, and its state set as it is turned. */
function Slot({ device, ...context }: ChainContext & { device: TrackDevice }) {
  const { chains, tempo, track } = context;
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
  const change = useCallback(
    (state: Readonly<Record<string, ParameterValue>>) =>
      chains.set(track, device.id, state, { source: "pointer" }),
    [chains, device.id, track]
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
    (on: boolean) => change({ ...shown, enabled: on }),
    [change, shown]
  );
  if (!(face && entry)) {
    return null;
  }
  return (
    <DeviceChainSlot
      className={face.width}
      enabled={hasEnabled ? shown.enabled !== false : device.on !== false}
      folded={folded}
      glyph={entry.device.glyph}
      onEnabledChange={hasEnabled ? setEnabled : toggle}
      onFoldedChange={setFolded}
      title={entry.device.name}
      value={device.id}
    >
      {/* Its panel loads the first time a device of its kind is drawn: the slot holds its width until then. */}
      <Suspense fallback={null}>
        <face.Panel onValueChange={change} tempo={tempo} value={shown}>
          <DeviceChainSlotControls />
        </face.Panel>
      </Suspense>
    </DeviceChainSlot>
  );
}

/** The macros, the chains' mixes, and the switch of a rack on a track, as the chains change them. */
function useRack(chains: DeviceChains, track: string, rack: string) {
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
      ) => chains.setChain(track, rack, chain, { mix }, by),
      removeChain: (chain: string) =>
        chains.removeChain(track, rack, chain, by),
      toggle: () => chains.toggle(track, rack, undefined, by),
      turn: (index: number, value: number) =>
        chains.macro(track, rack, index, value, by),
      unmap: (index: number, mapping: { device: string; parameter: string }) =>
        chains.unmap(track, rack, index, mapping.device, mapping.parameter, by),
    };
  }, [chains, rack, track]);
}

/** A rack on a chain: its macros and chains, and the picked chain's devices. */
function RackSlot({
  device,
  ...context
}: ChainContext & { device: TrackDevice }) {
  const { chains, track } = context;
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
    chains,
    track,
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
            chains.setChain(
              track,
              device.id,
              chain,
              { zone: patch },
              {
                source: "pointer",
              }
            )
        : undefined,
    [chains, device.id, layered, track]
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
    </DeviceChainSlot>
  );
}

/** A drum rack, the track's instrument: its macros, its pads, and the picked pad's devices. */
function DrumSlot({
  device,
  ...context
}: ChainContext & { device: TrackDevice }) {
  const { chains, onNoteOff, onNoteOn, track } = context;
  const rack = device.rack ?? { chains: [], macros: [] };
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
    chains,
    track,
    device.id
  );
  const pads = useMemo(() => {
    const by = { source: "pointer" };
    return {
      change: (chain: string, change: { decay?: number; tune?: number }) =>
        chains.changePad(track, device.id, chain, change, by),
      choke: (chain: string, choke: number | null) =>
        chains.choke(track, device.id, chain, choke ?? undefined, by),
      rename: (chain: string, name: string) =>
        chains.setChain(track, device.id, chain, { name }, by),
      sound: (at: number, sound: DrumSound, name: string) =>
        chains.pad(track, device.id, at, sound, name, by),
    };
  }, [chains, device.id, track]);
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
      <DrumRackPanel
        controls={<DeviceChainSlotControls />}
        enabled={device.on !== false}
        macrosShown={macrosShown}
        onChainMix={mix}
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
    </DeviceChainSlot>
  );
}

/** A chain of devices in a row, the track's or a rack's: each moved, removed or added from the library where it is. */
function Chain({
  className,
  devices,
  end,
  place,
  ...context
}: ChainContext & {
  className?: string;
  devices: readonly TrackDevice[];
  /** What closes the chain, after its last device. */
  end?: ReactNode;
  place: ChainPlace;
}) {
  const { chains, track } = context;
  const order = useMemo(() => devices.map((device) => device.id), [devices]);
  const { add, move, remove } = useMemo(() => {
    const by = { source: "pointer" };
    return {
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
      className={className}
      flat
      onAdd={add}
      onMove={move}
      onRemove={remove}
      order={order}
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
 * removed by its header, and a control turned sets the device's state, all
 * through the chains (`createDeviceChains`), so an undo or an agent moves
 * it too. `onNoteOn` and `onNoteOff` play a drum rack's pads.
 */
export function TrackChain({
  chains,
  end,
  onNoteOff,
  onNoteOn,
  tempo,
  track,
}: {
  chains: DeviceChains;
  /** What closes the track's chain, after its last device: a button that adds a rack. */
  end?: ReactNode;
  onNoteOff?: (pitch: number) => void;
  onNoteOn?: (pitch: number, velocity: number) => void;
  /** The tempo a time parameter syncs to. */
  tempo?: Tempo;
  /** The track, by its id. */
  track: string;
}) {
  const devices = useSyncExternalStore(
    chains.subscribe,
    () => chains.devices(track),
    () => chains.devices(track)
  );
  return (
    <Chain
      chains={chains}
      className="h-full"
      devices={devices}
      end={end}
      onNoteOff={onNoteOff}
      onNoteOn={onNoteOn}
      place={undefined}
      tempo={tempo}
      track={track}
    />
  );
}
