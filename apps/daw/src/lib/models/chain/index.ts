import type { ParameterDescriptor, ParameterValue } from "@/lib/engine/device";
import type { AgentFace, Model, ModelCallResult, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import { playsNotes } from "../sources";
import type { Track, Tracks } from "../tracks";
import {
  type ChainZone,
  DRUM_RACK_DEVICE,
  type DrumSound,
  FULL_ZONE,
  INSTRUMENT_RACK_DEVICE,
  MACRO_COUNT,
  newDrumRack,
  newRack,
  RACK_DEVICE,
  RACKS,
  type Rack,
  type RackChain,
  type RackMacro,
  rackDevices,
  type TrackDevice,
} from "./rack";

/** What the chains know of a device of a library: its name, whether it is an instrument, its state at rest, and the state it keeps of one asked for. */
export interface ChainDeviceDescription {
  defaults: () => Readonly<Record<string, ParameterValue>>;
  /** An instrument comes first on a MIDI track, and only there. */
  instrument: boolean;
  name: string;
  /** Its parameters, which its track's automation can be of (`createTracks`'s `describe`). */
  parameters?: readonly ParameterDescriptor[];
  /** A state asked for, brought into range, the defaults where it names none. */
  sanitize: (
    state: Readonly<Record<string, unknown>>
  ) => Readonly<Record<string, ParameterValue>>;
  /** Whether it takes a sidechain: it can listen to another track (`keyFrom`). @default false */
  sidechain?: boolean;
}

/** The chain of a track with no devices, the same each time, so a view reading it again finds nothing changed. */
const NONE: readonly TrackDevice[] = [];

const refuse = (error: string) => ({ error, ok: false as const });

/** Whether two lists hold the same items, in the same order. */
const sameItems = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

/** `prefix-n`, the first `n` from 1 that `taken` does not hold, which it then holds. */
function freshId(prefix: string, taken: Set<string>): string {
  let n = 1;
  while (taken.has(`${prefix}-${n}`)) {
    n += 1;
  }
  const id = `${prefix}-${n}`;
  taken.add(id);
  return id;
}

/** A name's number at its end, as in "Kick 2". */
const TRAILING_NUMBER = /\s+\d+$/;

/** A copy's name: the first of "Name 2", "Name 3"... that no chain of `chains` has. */
function copyName(name: string, chains: readonly RackChain[]) {
  const names = new Set(chains.map((chain) => chain.name));
  const base = name.replace(TRAILING_NUMBER, "");
  let count = 2;
  while (names.has(`${base} ${count}`)) {
    count += 1;
  }
  return `${base} ${count}`;
}

/** The first note after `note` that no pad of `rack` answers, round past 127 to 0; none once all 128 have a pad. */
function freeNote(rack: Rack, note: number): number | undefined {
  const used = new Set(
    rack.chains.flatMap((chain) => (chain.pad ? [chain.pad.note] : []))
  );
  for (let step = 1; step < 128; step += 1) {
    const candidate = (note + step) % 128;
    if (!used.has(candidate)) {
      return candidate;
    }
  }
}

/**
 * A copy of `devices` whose devices and chains have ids none of `taken` has,
 * which it then holds, down the racks within; `renamed` gathers each old id's
 * new one, which a rack's macros follow to the copies of the devices they map.
 */
function copiedDevices(
  devices: readonly TrackDevice[],
  taken: Set<string>,
  renamed: Map<string, string>
): TrackDevice[] {
  return devices.map((device) => {
    const id = freshId(device.device.split(".").at(-1) ?? "device", taken);
    renamed.set(device.id, id);
    if (!device.rack) {
      return { ...device, id };
    }
    const chains = device.rack.chains.map((chain) => ({
      ...chain,
      devices: copiedDevices(chain.devices, taken, renamed),
      id: freshId("chain", taken),
    }));
    const macros = device.rack.macros.map((macro) => ({
      ...macro,
      mappings: macro.mappings.map((mapping) => ({
        ...mapping,
        device: renamed.get(mapping.device) ?? mapping.device,
      })),
    }));
    return { ...device, id, rack: { chains, macros } };
  });
}

/** The device `id` of a chain, wherever it is, down the racks within. */
export function findDevice(
  devices: readonly TrackDevice[],
  id: string
): TrackDevice | undefined {
  for (const device of devices) {
    if (device.id === id) {
      return device;
    }
    const inside = device.rack
      ? device.rack.chains
          .map((chain) => findDevice(chain.devices, id))
          .find(Boolean)
      : undefined;
    if (inside) {
      return inside;
    }
  }
}

/** A chain of devices with the device `id` changed, wherever it is, down the racks within; the same chain when nothing changed. */
export function mapDevice(
  devices: readonly TrackDevice[],
  id: string,
  change: (device: TrackDevice) => TrackDevice
): readonly TrackDevice[] {
  const next = devices.map((device) => {
    if (device.id === id) {
      return change(device);
    }
    if (!device.rack) {
      return device;
    }
    const chains = device.rack.chains.map((chain) => {
      const inside = mapDevice(chain.devices, id, change);
      return inside === chain.devices ? chain : { ...chain, devices: inside };
    });
    return sameItems(chains, device.rack.chains)
      ? device
      : { ...device, rack: { ...device.rack, chains } };
  });
  return sameItems(next, devices) ? devices : next;
}

/** A chain of devices without the device `id`, wherever it is; the same chain when it was not there. */
export function dropDevice(
  devices: readonly TrackDevice[],
  id: string
): readonly TrackDevice[] {
  let changed = false;
  const kept: TrackDevice[] = [];
  for (const device of devices) {
    if (device.id === id) {
      changed = true;
    } else if (device.rack) {
      const chains = device.rack.chains.map((chain) => {
        const inside = dropDevice(chain.devices, id);
        return inside === chain.devices ? chain : { ...chain, devices: inside };
      });
      const same = sameItems(chains, device.rack.chains);
      changed ||= !same;
      kept.push(
        same ? device : { ...device, rack: { ...device.rack, chains } }
      );
    } else {
      kept.push(device);
    }
  }
  return changed ? kept : devices;
}

/**
 * A chain with `device` at `index`, or at its end: an instrument goes first,
 * in place of the one there was, and no effect goes before it.
 */
export function placeDevice(
  chain: readonly TrackDevice[],
  device: TrackDevice,
  index?: number
): TrackDevice[] {
  const others = chain.filter(
    (item) => item.id !== device.id && !(device.instrument && item.instrument)
  );
  if (device.instrument) {
    return [device, ...others];
  }
  const first = others[0]?.instrument ? 1 : 0;
  const at = Math.min(others.length, Math.max(first, index ?? others.length));
  return [...others.slice(0, at), device, ...others.slice(at)];
}

/** A chain with the device `id` moved to `to` in the list that holds it, a rack's chain too; the same chain when it is not there. */
export function moveDevice(
  devices: readonly TrackDevice[],
  id: string,
  to: number
): readonly TrackDevice[] {
  const here = devices.find((device) => device.id === id);
  if (here) {
    const next = placeDevice(devices, here, to);
    return sameItems(next, devices) ? devices : next;
  }
  const next = devices.map((device) => {
    if (!device.rack) {
      return device;
    }
    const chains = device.rack.chains.map((chain) => {
      const inside = moveDevice(chain.devices, id, to);
      return inside === chain.devices ? chain : { ...chain, devices: inside };
    });
    return sameItems(chains, device.rack.chains)
      ? device
      : { ...device, rack: { ...device.rack, chains } };
  });
  return sameItems(next, devices) ? devices : next;
}

/** A chain whose racks' macros turn only the devices in them: a device moved out of a rack is no longer turned by its macros. */
function mappedWithin(devices: readonly TrackDevice[]): readonly TrackDevice[] {
  return mapRacks(devices, (rack) => {
    const inside = new Set(rackDevices(rack).map((each) => each.id));
    const macros = rack.macros.map((macro) => {
      const mappings = macro.mappings.filter((each) => inside.has(each.device));
      return mappings.length === macro.mappings.length
        ? macro
        : { ...macro, mappings };
    });
    return sameItems(macros, rack.macros) ? rack : { ...rack, macros };
  });
}

/** A chain with every rack in it changed, down the racks within; the same chain when none changed. */
function mapRacks(
  devices: readonly TrackDevice[],
  change: (rack: Rack) => Rack
): readonly TrackDevice[] {
  const next = devices.map((device) => {
    if (!device.rack) {
      return device;
    }
    const chains = device.rack.chains.map((chain) => {
      const inside = mapRacks(chain.devices, change);
      return inside === chain.devices ? chain : { ...chain, devices: inside };
    });
    const within = sameItems(chains, device.rack.chains)
      ? device.rack
      : { ...device.rack, chains };
    const rack = change(within);
    return rack === device.rack ? device : { ...device, rack };
  });
  return sameItems(next, devices) ? devices : next;
}

/** A rack with the chain `id` changed. */
export const withChain = (
  rack: Rack,
  id: string,
  change: (chain: RackChain) => RackChain
): Rack => ({
  ...rack,
  chains: rack.chains.map((chain) => (chain.id === id ? change(chain) : chain)),
});

/** A rack with its macro `index` changed. */
export const withMacro = (
  rack: Rack,
  index: number,
  change: (macro: RackMacro) => RackMacro
): Rack => ({
  ...rack,
  macros: rack.macros.map((macro, at) =>
    at === index ? change(macro) : macro
  ),
});

/** A range kept within `low` and `high`, its ends in order. */
const within = (
  [from, to]: readonly [number, number],
  low: number,
  high: number
): [number, number] => {
  const held = (value: number) => Math.min(high, Math.max(low, value));
  return [held(Math.min(from, to)), held(Math.max(from, to))];
};

/** A chain's zone with `patch` over it: its keys whole notes from 0 to 127, its velocities from 0 to 1. */
export function zoned(
  zone: ChainZone | undefined,
  patch: Partial<ChainZone>
): ChainZone {
  const next = { ...FULL_ZONE, ...zone, ...patch };
  const [low, high] = within(next.keys, 0, 127);
  return {
    keys: [Math.round(low), Math.round(high)],
    velocity: within(next.velocity, 0, 1),
  };
}

/** The sound of `note`'s pad put on: on the chain that answers it, an instrument at its head giving way, or on a new chain `id`. */
export function setPad(
  rack: Rack,
  note: number,
  sound: DrumSound,
  id: string,
  name = "Pad"
): Rack {
  const at = Math.round(Math.min(127, Math.max(0, note)));
  const there = rack.chains.find((chain) => chain.pad?.note === at);
  if (there) {
    return withChain(rack, there.id, (chain) => ({
      ...chain,
      devices: chain.devices[0]?.instrument
        ? chain.devices.slice(1)
        : chain.devices,
      name: name.trim() || chain.name,
      pad: { ...chain.pad, note: at, sound },
    }));
  }
  return {
    ...rack,
    chains: [
      ...rack.chains,
      { devices: [], id, name: name.trim() || "Pad", pad: { note: at, sound } },
    ],
  };
}

/** A pad moved to `note`, and the pad there, if any, to the note the first had. */
export function movePad(rack: Rack, id: string, note: number): Rack {
  const moved = rack.chains.find((chain) => chain.id === id)?.pad;
  const to = Math.round(Math.min(127, Math.max(0, note)));
  if (!moved || moved.note === to) {
    return rack;
  }
  return {
    ...rack,
    chains: rack.chains.map((chain) => {
      if (chain.id === id) {
        return { ...chain, pad: { ...moved, note: to } };
      }
      return chain.pad?.note === to
        ? { ...chain, pad: { ...chain.pad, note: moved.note } }
        : chain;
    }),
  };
}

/** A device of the kind `kind` made at rest, its ids among none of `taken`'s: a rack with its first chain, a drum rack with its starting kit. */
function madeDevice(
  kind: string,
  instrument: boolean,
  description: ChainDeviceDescription | undefined,
  taken: Set<string>
): TrackDevice {
  const chains = () =>
    [
      freshId("chain", taken),
      freshId("chain", taken),
      freshId("chain", taken),
    ] as const;
  let rack: Rack | undefined;
  if (kind === DRUM_RACK_DEVICE) {
    rack = newDrumRack(chains());
  } else if (kind === RACK_DEVICE || kind === INSTRUMENT_RACK_DEVICE) {
    rack = newRack(freshId("chain", taken));
  }
  return {
    device: kind,
    id: freshId(kind.split(".").at(-1) ?? "device", taken),
    ...(instrument ? { instrument: true } : {}),
    ...(rack ? { rack } : {}),
    state: description?.defaults() ?? {},
  };
}

/** A chain's mix at unity, for one that had none. */
const UNITY = { gain: 1, muted: false, pan: 0, soloed: false };

/** What a change of a rack's chain sets: its name, its mix, its zone. */
export interface ChainPatch {
  mix?: Partial<NonNullable<RackChain["mix"]>>;
  name?: string;
  zone?: Partial<ChainZone>;
}

/** A track's device chains as a model: devices added, removed, moved, switched and set, racks and what they hold, each one step. */
export interface DeviceChains extends Model {
  /** Adds the device `device` (an id of the library, or a rack's) at rest: at the index `at` on the track's chain, or at its end, or into a rack's chain (`{ rack, chain, index }`). An instrument goes first, only on a MIDI track or into an instrument rack's or a drum rack's chain. */
  add: (
    track: unknown,
    device: unknown,
    at?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Adds an empty chain to a rack, an effect rack's or an instrument rack's. */
  addChain: (
    track: unknown,
    rack: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Opens a gesture, such as a knob's drag: its changes are one step, at `end`. */
  begin: (origin?: ChangeOrigin) => boolean;
  /** Closes the gesture with no commit, what it changed put back. */
  cancel: () => void;
  /** Changes the sound of a drum rack's pad: how far it is tuned, in semitones, and how long it rings, in seconds. */
  changePad: (
    track: unknown,
    rack: unknown,
    chain: unknown,
    patch: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Sets the choke group of a drum rack's pad, or none: a hit on a pad of the group cuts the others short. */
  choke: (
    track: unknown,
    rack: unknown,
    chain: unknown,
    group?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** The devices on a track's chain, in order. */
  devices: (track: unknown) => readonly TrackDevice[];
  /** Copies a rack's chain right after it, its devices with ids of their own: a drum rack's pad on the next note no pad answers, named "Kick 2" after "Kick". */
  duplicateChain: (
    track: unknown,
    rack: unknown,
    chain: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  end: () => void;
  /** Puts the effects named on a track's chain into a new rack, one chain of them, where the first of them was. */
  group: (
    track: unknown,
    ids: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Makes a device that takes a sidechain listen to the track `from`, its sound after its devices and before its volume, or to its own sound again with none. */
  keyFrom: (
    track: unknown,
    id: unknown,
    from?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** The tracks a device on `track` can listen to: every other track of clips, never a group, a return or its own, whose sound would feed itself. */
  keys: (track: unknown) => readonly Pick<Track, "id" | "name">[];
  /** Sets a rack's macro `index`, 0 to 1: what it turns follows. */
  macro: (
    track: unknown,
    rack: unknown,
    index: unknown,
    value: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Maps a parameter of a device inside the rack to its macro `index`, over the stretch of its travel from `min` to `max` (0 to 1, the whole travel unless told). */
  map: (
    track: unknown,
    rack: unknown,
    index: unknown,
    mapping: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Moves a device to `to` in the chain that holds it, the track's or a rack's: an effect stays after the instrument. With `{ rack, chain, index }` it goes into a rack's chain, and with `{ index }` onto the track's chain, out of the rack it was in, keeping its automation; a rack does not go inside itself, and only an instrument rack or a drum rack takes an instrument. */
  move: (
    track: unknown,
    id: unknown,
    to: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Moves a rack's chain to the place `to` among its chains, from 0. */
  moveChain: (
    track: unknown,
    rack: unknown,
    chain: unknown,
    to: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Moves a drum rack's pad to the note `note`, the pad there to the note it had. */
  movePad: (
    track: unknown,
    rack: unknown,
    chain: unknown,
    note: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Puts a sound on a drum rack's pad for `note`: on the pad that answers it, or on a new one, named `name` when it is given. */
  pad: (
    track: unknown,
    rack: unknown,
    note: unknown,
    sound: unknown,
    name?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Removes a device, wherever it is on the track's chain. */
  remove: (
    track: unknown,
    id: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Removes a chain of a rack. */
  removeChain: (
    track: unknown,
    rack: unknown,
    chain: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Sets a device's state, the values `state` names over the ones it has, kept in range. */
  set: (
    track: unknown,
    id: unknown,
    state: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Sets a rack's chain's name, mix or zone. */
  setChain: (
    track: unknown,
    rack: unknown,
    chain: unknown,
    patch: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Switches a device on or off, the other way when it says neither: off, the sound passes it by. */
  toggle: (
    track: unknown,
    id: unknown,
    on?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Takes a parameter off a rack's macro `index`. */
  unmap: (
    track: unknown,
    rack: unknown,
    index: unknown,
    device: unknown,
    parameter: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
}

/**
 * The device chains of `tracks` as a model: on each track, the devices its
 * sound goes through, in order, an instrument first on a MIDI track; racks
 * of parallel chains with their macros, an instrument rack's zones, a drum
 * rack's pads. Each change is one step of the tracks (`tracks.setDevices`),
 * or a change of a gesture open (`begin`, `end`). What a device of the
 * library is comes from `describe`, which the host gives: its name, whether
 * it is an instrument, its state at rest and the state it keeps.
 */
export function createDeviceChains(options: {
  confirm?: string;
  describe: (device: string) => ChainDeviceDescription | undefined;
  id?: string;
  label?: string;
  tracks: Tracks;
}): DeviceChains {
  const { describe, tracks } = options;

  const toldAs = (origin: ChangeOrigin, reason: string) => ({
    reason: origin.reason ?? reason,
    source: origin.source ?? ("programmatic" as Source),
  });
  const nameOf = (device: string) =>
    RACKS[device]?.name ?? describe(device)?.name ?? device;

  /** Every id a device or a chain has, on every track, so a new one takes none of them. */
  const taken = () =>
    new Set(
      tracks.get().flatMap((track) =>
        (track.devices ?? []).flatMap((device) => {
          const inside = device.rack ? rackDevices(device.rack) : [];
          const racks = [device, ...inside].flatMap((each) =>
            each.rack ? each.rack.chains.map((chain) => chain.id) : []
          );
          return [device.id, ...inside.map((each) => each.id), ...racks];
        })
      )
    );

  type Found = { error: string; ok: false } | { ok: true; track: Track };
  const trackFor = (asked: unknown): Found => {
    const track = tracks.trackOf(asked);
    return track
      ? { ok: true, track }
      : refuse(`No track is ${JSON.stringify(asked)}.`);
  };

  /** Puts the chain `next` on the track, one step or a change of the gesture open, unless it is the same. */
  const write = (
    track: Track,
    next: readonly TrackDevice[],
    origin: ChangeOrigin,
    reason: string,
    done: Record<string, unknown> = {}
  ): ModelCallResult => {
    if (next !== (track.devices ?? [])) {
      tracks.setDevices(track.id, next, toldAs(origin, reason));
    }
    return { ok: true, track: track.name, ...done };
  };

  /** Changes the device `id` on a track, or says there is none. */
  const changing = (
    asked: unknown,
    id: unknown,
    origin: ChangeOrigin,
    reason: string,
    change: (device: TrackDevice) => TrackDevice | { error: string }
  ): ModelCallResult => {
    const found = trackFor(asked);
    if (!found.ok) {
      return found;
    }
    const devices = found.track.devices ?? [];
    const device = findDevice(devices, String(id));
    if (!device) {
      return refuse(`${found.track.name} has no device ${JSON.stringify(id)}.`);
    }
    const changed = change(device);
    if ("error" in changed) {
      return refuse(changed.error);
    }
    return write(
      found.track,
      mapDevice(devices, device.id, () => changed),
      origin,
      reason,
      { device: nameOf(device.device) }
    );
  };

  /** Changes the rack `id` on a track, or says there is none. */
  const changingRack = (
    asked: unknown,
    id: unknown,
    origin: ChangeOrigin,
    reason: string,
    change: (rack: Rack, device: TrackDevice) => Rack | { error: string }
  ) =>
    changing(asked, id, origin, reason, (device) => {
      if (!device.rack) {
        return { error: `${nameOf(device.device)} is no rack.` };
      }
      const rack = change(device.rack, device);
      if ("error" in rack) {
        return rack;
      }
      // The same rack: nothing changed, and no step is made.
      return rack === device.rack ? device : { ...device, rack };
    });

  /** Adds `made` into a rack's chain, `{ rack, chain, index }`: an instrument only into an instrument rack's or a drum rack's. */
  const addInto = (
    asked: unknown,
    made: TrackDevice,
    instrument: boolean,
    at: object,
    origin: ChangeOrigin
  ): ModelCallResult => {
    const into = at as { chain?: unknown; index?: unknown; rack?: unknown };
    const done = changingRack(
      asked,
      into.rack,
      origin,
      "add",
      (inside, holder) => {
        if (!inside.chains.some((each) => each.id === into.chain)) {
          return {
            error: `The rack has no chain ${JSON.stringify(into.chain)}.`,
          };
        }
        if (instrument && holder.device === RACK_DEVICE) {
          return {
            error: `${nameOf(made.device)} plays notes: an effect rack's chains take effects.`,
          };
        }
        return withChain(inside, String(into.chain), (each) => ({
          ...each,
          devices: placeDevice(
            each.devices,
            made,
            typeof into.index === "number" ? into.index : undefined
          ),
        }));
      }
    );
    return done.ok
      ? { ...done, device: nameOf(made.device), id: made.id }
      : done;
  };

  const add: DeviceChains["add"] = (asked, device, at, origin = {}) => {
    const found = trackFor(asked);
    if (!found.ok) {
      return found;
    }
    const kind = typeof device === "string" ? device : "";
    const rack = RACKS[kind];
    const description = rack ? undefined : describe(kind);
    if (!(rack || description)) {
      return refuse(`No device is ${JSON.stringify(device)}.`);
    }
    const instrument = rack?.instrument ?? description?.instrument ?? false;
    const made = madeDevice(kind, instrument, description, taken());
    if (typeof at === "object" && at !== null) {
      return addInto(asked, made, instrument, at, origin);
    }
    if (instrument && !playsNotes(found.track.kind)) {
      return refuse(
        `${nameOf(kind)} plays notes: ${found.track.name} is no track of notes.`
      );
    }
    const index = typeof at === "number" ? at : undefined;
    return write(
      found.track,
      placeDevice(found.track.devices ?? [], made, index),
      origin,
      "add",
      { device: nameOf(kind), id: made.id }
    );
  };

  const remove: DeviceChains["remove"] = (asked, id, origin = {}) => {
    const found = trackFor(asked);
    if (!found.ok) {
      return found;
    }
    const devices = found.track.devices ?? [];
    const next = dropDevice(devices, String(id));
    if (next === devices) {
      return refuse(`${found.track.name} has no device ${JSON.stringify(id)}.`);
    }
    return write(found.track, next, origin, "remove");
  };

  /** A track's chain `without` the device, with it in the chain `chain` of the rack `rack` at `index`, or why it cannot go there. */
  const intoRack = (
    track: Track,
    without: readonly TrackDevice[],
    device: TrackDevice,
    at: { chain?: unknown; rack?: unknown },
    index: number | undefined
  ): readonly TrackDevice[] | { error: string } => {
    const name = nameOf(device.device);
    const holder = findDevice(without, String(at.rack));
    if (!holder?.rack) {
      return {
        error:
          at.rack === device.id || findDevice([device], String(at.rack))
            ? `${name} does not go inside itself.`
            : `${track.name} has no rack ${JSON.stringify(at.rack)}.`,
      };
    }
    if (!holder.rack.chains.some((each) => each.id === at.chain)) {
      return { error: `The rack has no chain ${JSON.stringify(at.chain)}.` };
    }
    if (device.instrument && holder.device === RACK_DEVICE) {
      return {
        error: `${name} plays notes: an effect rack's chains take effects.`,
      };
    }
    return mapDevice(without, holder.id, (each) => ({
      ...each,
      rack: withChain(each.rack as Rack, String(at.chain), (chain) => ({
        ...chain,
        devices: placeDevice(chain.devices, device, index),
      })),
    }));
  };

  /** Moves the device `device` into a rack's chain, `{ rack, chain, index }`, or onto the track's, `{ index }`. */
  const moveAcross = (
    track: Track,
    device: TrackDevice,
    to: object,
    origin: ChangeOrigin
  ): ModelCallResult => {
    const at = to as { chain?: unknown; index?: unknown; rack?: unknown };
    const index =
      typeof at.index === "number" && Number.isFinite(at.index)
        ? Math.round(at.index)
        : undefined;
    const without = dropDevice(track.devices ?? [], device.id);
    const name = nameOf(device.device);
    if (at.rack === undefined && device.instrument && !playsNotes(track.kind)) {
      return refuse(`${name} plays notes: ${track.name} is no track of notes.`);
    }
    const next =
      at.rack === undefined
        ? placeDevice(without, device, index)
        : intoRack(track, without, device, at, index);
    if ("error" in next) {
      return refuse(next.error);
    }
    return write(track, mappedWithin(next), origin, "move", { device: name });
  };

  const move: DeviceChains["move"] = (asked, id, to, origin = {}) => {
    const found = trackFor(asked);
    if (!found.ok) {
      return found;
    }
    const devices = found.track.devices ?? [];
    const device = findDevice(devices, String(id));
    if (!device) {
      return refuse(
        `${found.track.name}'s chain has no device ${JSON.stringify(id)}.`
      );
    }
    if (typeof to === "object" && to !== null) {
      return moveAcross(found.track, device, to, origin);
    }
    if (typeof to !== "number" || !Number.isFinite(to)) {
      return refuse(
        `A place on the chain is a number. ${JSON.stringify(to)} is not.`
      );
    }
    return write(
      found.track,
      moveDevice(devices, String(id), Math.round(to)),
      origin,
      "move"
    );
  };

  const keys: DeviceChains["keys"] = (asked) => {
    const own = tracks.trackOf(asked);
    return tracks
      .get()
      .filter(
        (track) =>
          track.id !== own?.id &&
          (track.kind === "audio" ||
            playsNotes(track.kind) ||
            track.kind === undefined)
      );
  };

  const keyFrom: DeviceChains["keyFrom"] = (asked, id, from, origin = {}) =>
    changing(asked, id, origin, "key", (device) => {
      if (!describe(device.device)?.sidechain) {
        return { error: `${nameOf(device.device)} takes no sidechain.` };
      }
      if (from === undefined || from === null || from === "") {
        const { key: _, ...own } = device;
        return device.key === undefined ? device : own;
      }
      const track = keys(asked).find(
        (each) => each.id === from || each.name === from
      );
      if (!track) {
        return {
          error: `${nameOf(device.device)} listens to another track of clips, not ${JSON.stringify(from)}.`,
        };
      }
      return device.key === track.id ? device : { ...device, key: track.id };
    });

  const toggle: DeviceChains["toggle"] = (asked, id, on, origin = {}) =>
    changing(asked, id, origin, "toggle", (device) => {
      const now = typeof on === "boolean" ? on : device.on === false;
      return now === (device.on !== false) ? device : { ...device, on: now };
    });

  const set: DeviceChains["set"] = (asked, id, state, origin = {}) =>
    changing(asked, id, origin, "set", (device) => {
      if (typeof state !== "object" || state === null) {
        return { error: "A device's state is an object of its parameters." };
      }
      const asks = { ...device.state, ...(state as Record<string, unknown>) };
      const kept = describe(device.device)?.sanitize(asks) ?? device.state;
      return Object.keys(kept).every((key) =>
        Object.is(kept[key], device.state[key])
      )
        ? device
        : { ...device, state: kept };
    });

  const group: DeviceChains["group"] = (asked, ids, origin = {}) => {
    const found = trackFor(asked);
    if (!found.ok) {
      return found;
    }
    const wanted = Array.isArray(ids) ? ids.map(String) : [];
    const chain = found.track.devices ?? [];
    const grouped = chain.filter(
      (device) => wanted.includes(device.id) && !device.instrument
    );
    if (grouped.length === 0) {
      return refuse("Name the effects of the chain to put in a rack.");
    }
    const inUse = taken();
    const rack: TrackDevice = {
      device: RACK_DEVICE,
      id: freshId("rack", inUse),
      rack: newRack(freshId("chain", inUse), grouped),
      state: {},
    };
    const first = chain.indexOf(grouped[0] as TrackDevice);
    const rest = chain.filter((device) => !grouped.includes(device));
    const at = rest.filter((device) => chain.indexOf(device) < first).length;
    return write(
      found.track,
      [...rest.slice(0, at), rack, ...rest.slice(at)],
      origin,
      "group",
      { id: rack.id }
    );
  };

  const addChain: DeviceChains["addChain"] = (asked, rack, origin = {}) =>
    changingRack(asked, rack, origin, "add chain", (inside, device) =>
      device.device === DRUM_RACK_DEVICE
        ? { error: "A drum rack's chains are its pads: put a sound on a note." }
        : {
            ...inside,
            chains: [
              ...inside.chains,
              {
                devices: [],
                id: freshId("chain", taken()),
                name: `Chain ${inside.chains.length + 1}`,
              },
            ],
          }
    );

  const removeChain: DeviceChains["removeChain"] = (
    asked,
    rack,
    chain,
    origin = {}
  ) =>
    changingRack(asked, rack, origin, "remove chain", (inside) =>
      inside.chains.some((each) => each.id === chain)
        ? {
            ...inside,
            chains: inside.chains.filter((each) => each.id !== chain),
          }
        : { error: `The rack has no chain ${JSON.stringify(chain)}.` }
    );

  const duplicateChain: DeviceChains["duplicateChain"] = (
    asked,
    rack,
    chain,
    origin = {}
  ) => {
    let copy: RackChain | undefined;
    const done = changingRack(
      asked,
      rack,
      origin,
      "duplicate chain",
      (inside) => {
        const at = inside.chains.findIndex((each) => each.id === chain);
        const original = inside.chains[at];
        if (!original) {
          return { error: `The rack has no chain ${JSON.stringify(chain)}.` };
        }
        const note = original.pad
          ? freeNote(inside, original.pad.note)
          : undefined;
        if (original.pad && note === undefined) {
          return { error: "Every note of the drum rack has a pad already." };
        }
        const inUse = taken();
        copy = {
          ...original,
          devices: copiedDevices(original.devices, inUse, new Map()),
          id: freshId("chain", inUse),
          name: copyName(original.name, inside.chains),
          ...(original.pad && note !== undefined
            ? { pad: { ...original.pad, note } }
            : {}),
        };
        return {
          ...inside,
          chains: [
            ...inside.chains.slice(0, at + 1),
            copy,
            ...inside.chains.slice(at + 1),
          ],
        };
      }
    );
    return done.ok && copy
      ? { ...done, chain: copy.id, name: copy.name }
      : done;
  };

  const moveChain: DeviceChains["moveChain"] = (
    asked,
    rack,
    chain,
    to,
    origin = {}
  ) =>
    changingRack(asked, rack, origin, "move chain", (inside) => {
      const from = inside.chains.findIndex((each) => each.id === chain);
      const moved = inside.chains[from];
      if (!moved) {
        return { error: `The rack has no chain ${JSON.stringify(chain)}.` };
      }
      if (typeof to !== "number" || !Number.isFinite(to)) {
        return {
          error: `A place among the rack's chains is a number from 0. ${JSON.stringify(to)} is not.`,
        };
      }
      const place = Math.min(
        inside.chains.length - 1,
        Math.max(0, Math.round(to))
      );
      if (place === from) {
        return inside;
      }
      const rest = inside.chains.filter((each) => each.id !== chain);
      return {
        ...inside,
        chains: [...rest.slice(0, place), moved, ...rest.slice(place)],
      };
    });

  const setChain: DeviceChains["setChain"] = (
    asked,
    rack,
    chain,
    patch,
    origin = {}
  ) =>
    changingRack(asked, rack, origin, "chain", (inside) => {
      if (!inside.chains.some((each) => each.id === chain)) {
        return { error: `The rack has no chain ${JSON.stringify(chain)}.` };
      }
      const asks = (patch ?? {}) as ChainPatch;
      return withChain(inside, String(chain), (each) => ({
        ...each,
        ...(typeof asks.name === "string" && asks.name.trim()
          ? { name: asks.name.trim() }
          : {}),
        ...(asks.mix ? { mix: { ...UNITY, ...each.mix, ...asks.mix } } : {}),
        ...(asks.zone ? { zone: zoned(each.zone, asks.zone) } : {}),
      }));
    });

  const macroIndex = (index: unknown) =>
    typeof index === "number" &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < MACRO_COUNT
      ? index
      : undefined;

  const macro: DeviceChains["macro"] = (
    asked,
    rack,
    index,
    value,
    origin = {}
  ) =>
    changingRack(asked, rack, origin, "macro", (inside) => {
      const at = macroIndex(index);
      if (at === undefined || typeof value !== "number") {
        return {
          error: `A macro is one of 0 to ${MACRO_COUNT - 1}, set from 0 to 1.`,
        };
      }
      const level = Math.min(1, Math.max(0, value));
      return inside.macros[at]?.value === level
        ? inside
        : withMacro(inside, at, (each) => ({ ...each, value: level }));
    });

  const map: DeviceChains["map"] = (asked, rack, index, mapping, origin = {}) =>
    changingRack(asked, rack, origin, "map", (inside) => {
      const at = macroIndex(index);
      const asks = (mapping ?? {}) as Record<string, unknown>;
      const device = String(asks.device ?? "");
      const parameter = String(asks.parameter ?? "");
      if (at === undefined) {
        return { error: `A macro is one of 0 to ${MACRO_COUNT - 1}.` };
      }
      if (!rackDevices(inside).some((each) => each.id === device)) {
        return { error: `The rack holds no device ${JSON.stringify(device)}.` };
      }
      const min = typeof asks.min === "number" ? asks.min : 0;
      const max = typeof asks.max === "number" ? asks.max : 1;
      return withMacro(inside, at, (each) => ({
        ...each,
        mappings: [
          ...each.mappings.filter(
            (item) => !(item.device === device && item.parameter === parameter)
          ),
          {
            device,
            max: Math.min(1, Math.max(0, max)),
            min: Math.min(1, Math.max(0, min)),
            parameter,
          },
        ],
      }));
    });

  const unmap: DeviceChains["unmap"] = (
    asked,
    rack,
    index,
    device,
    parameter,
    origin = {}
  ) =>
    changingRack(asked, rack, origin, "unmap", (inside) => {
      const at = macroIndex(index);
      if (at === undefined) {
        return { error: `A macro is one of 0 to ${MACRO_COUNT - 1}.` };
      }
      return withMacro(inside, at, (each) => ({
        ...each,
        mappings: each.mappings.filter(
          (item) => !(item.device === device && item.parameter === parameter)
        ),
      }));
    });

  const pad: DeviceChains["pad"] = (
    asked,
    rack,
    note,
    sound,
    name,
    origin = {}
  ) =>
    changingRack(asked, rack, origin, "pad", (inside, device) => {
      if (device.device !== DRUM_RACK_DEVICE) {
        return { error: "Pads are a drum rack's." };
      }
      if (typeof note !== "number" || typeof sound !== "object" || !sound) {
        return { error: "A pad is a note, 0 to 127, and the sound it plays." };
      }
      return setPad(
        inside,
        note,
        sound as DrumSound,
        freshId("chain", taken()),
        typeof name === "string" ? name : undefined
      );
    });

  const movePadOn: DeviceChains["movePad"] = (
    asked,
    rack,
    chain,
    note,
    origin = {}
  ) =>
    changingRack(asked, rack, origin, "move pad", (inside) =>
      typeof note === "number" &&
      inside.chains.some((each) => each.id === chain)
        ? movePad(inside, String(chain), note)
        : { error: "Name a pad of the rack and the note to move it to." }
    );

  const changePad: DeviceChains["changePad"] = (
    asked,
    rack,
    chain,
    patch,
    origin = {}
  ) =>
    changingRack(asked, rack, origin, "pad", (inside) => {
      const there = inside.chains.find((each) => each.id === chain);
      const sound = there?.pad?.sound;
      if (!(there?.pad && sound)) {
        return {
          error: `The rack has no pad ${JSON.stringify(chain)} with a sound.`,
        };
      }
      const asks = (patch ?? {}) as { decay?: unknown; tune?: unknown };
      const next: DrumSound = {
        ...sound,
        ...(typeof asks.decay === "number"
          ? { decay: Math.min(10, Math.max(0.01, asks.decay)) }
          : {}),
        ...(typeof asks.tune === "number"
          ? { tune: Math.min(48, Math.max(-48, asks.tune)) }
          : {}),
      };
      const { pad: held } = there;
      return withChain(inside, there.id, (each) => ({
        ...each,
        pad: { ...held, sound: next },
      }));
    });

  const choke: DeviceChains["choke"] = (
    asked,
    rack,
    chain,
    choked,
    origin = {}
  ) =>
    changingRack(asked, rack, origin, "choke", (inside) => {
      const there = inside.chains.find((each) => each.id === chain);
      if (!there?.pad) {
        return { error: `The rack has no pad ${JSON.stringify(chain)}.` };
      }
      const { choke: _choke, ...unchoked } = there.pad;
      return withChain(inside, there.id, (each) => ({
        ...each,
        pad:
          typeof choked === "number"
            ? { ...unchoked, choke: choked }
            : unchoked,
      }));
    });

  /** A chain as an agent reads it: each device's name and whether it plays, a rack's chains within. */
  const read = (devices: readonly TrackDevice[]): unknown[] =>
    devices.map((device) => ({
      device: nameOf(device.device),
      id: device.id,
      on: device.on !== false,
      ...(device.key ? { key: tracks.trackOf(device.key)?.name } : {}),
      ...(device.rack
        ? {
            chains: device.rack.chains.map((chain) => ({
              devices: read(chain.devices),
              id: chain.id,
              name: chain.name,
              ...(chain.pad ? { note: chain.pad.note } : {}),
            })),
          }
        : {}),
    }));

  const agent: AgentFace = {
    actions: [
      "add",
      "remove",
      "move",
      "toggle",
      "set",
      "keyFrom",
      "group",
      "addChain",
      "removeChain",
      "duplicateChain",
      "moveChain",
      "setChain",
      "macro",
      "map",
      "unmap",
      "pad",
      "movePad",
      "changePad",
      "choke",
    ],
    call: (action, args, origin) => {
      const [a, b, c, d, e] = args;
      switch (action) {
        case "add":
          return add(a, b, c, origin);
        case "remove":
          return remove(a, b, origin);
        case "move":
          return move(a, b, c, origin);
        case "toggle":
          return toggle(a, b, c, origin);
        case "keyFrom":
          return keyFrom(a, b, c, origin);
        case "set":
          return set(a, b, typeof c === "string" ? { [c]: d } : c, origin);
        case "group":
          return group(a, b, origin);
        case "addChain":
          return addChain(a, b, origin);
        case "removeChain":
          return removeChain(a, b, c, origin);
        case "duplicateChain":
          return duplicateChain(a, b, c, origin);
        case "moveChain":
          return moveChain(a, b, c, d, origin);
        case "setChain":
          return setChain(a, b, c, d, origin);
        case "macro":
          return macro(a, b, c, d, origin);
        case "map":
          return map(a, b, c, d, origin);
        case "unmap":
          return unmap(a, b, c, d, e, origin);
        case "pad":
          return pad(a, b, c, d, e, origin);
        case "movePad":
          return movePadOn(a, b, c, d, origin);
        case "changePad":
          return changePad(a, b, c, d, origin);
        case "choke":
          return choke(a, b, c, d, origin);
        default:
          return refuse(`The device chains have no ${action}.`);
      }
    },
    component: "device-chains",
    read: () => ({
      tracks: tracks.get().map((track) => ({
        devices: read(track.devices ?? []),
        name: track.name,
      })),
    }),
  };

  return {
    add,
    addChain,
    agent,
    changePad,
    begin: (origin = {}) =>
      tracks.begin({ ...origin, reason: origin.reason ?? "drag" }),
    cancel: () => tracks.cancel(),
    choke,
    confirm: options.confirm,
    devices: (asked) => tracks.trackOf(asked)?.devices ?? NONE,
    duplicateChain,
    end: () => tracks.end(),
    group,
    id: options.id ?? "device-chains",
    keyFrom,
    keys,
    label: options.label ?? "Device chains",
    macro,
    map,
    move,
    moveChain,
    movePad: movePadOn,
    pad,
    remove,
    removeChain,
    set,
    setChain,
    subscribe: (listener) => tracks.subscribe(listener),
    toggle,
    unmap,
  };
}