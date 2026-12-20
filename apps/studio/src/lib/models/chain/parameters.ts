import type { ParameterDescriptor, ParameterValue } from "@/lib/engine/device";
import { RACKS, type Rack, type TrackDevice } from "./rack";

/**
 * The parameters of a track's devices as parameters of the track, which its
 * automation lanes can hold a line of: each device's own, down its racks, and
 * a rack's macros. Pure: it reads a chain and gives descriptors, or the chain
 * with some of their values in place of its own.
 */

/** What the parameters need of a device of a library: its name and its parameters. */
export interface DeviceParameters {
  name: string;
  parameters?: readonly ParameterDescriptor[];
}

/** Finds what a device is by the id a track device stores: `describeDevice` for the whole library. */
export type DescribeParameters = (
  device: string
) => DeviceParameters | undefined;

/** A device's parameters among its track's, under its name: what a menu of them lists together. */
export interface DeviceParameterGroup {
  /** The device's id on the track. */
  device: string;
  /** Its name, numbered when the track has several, after its chain's in a rack: `"Delay 2"`, `"Kick Drum Synth"`. */
  name: string;
  parameters: readonly ParameterDescriptor[];
  /** For a rack, the devices in it. */
  within: readonly DeviceParameterGroup[];
}

const PREFIX = "device:";
const MACRO = "macro-";

/** A device's parameter among its track's parameters. */
export const deviceParameterId = (device: string, parameter: string) =>
  `${PREFIX}${device}:${parameter}`;

/** The device and the parameter of it a track's parameter is, by its id; none for one of the track's own. */
export function ofDevice(
  id: string
): { device: string; parameter: string } | undefined {
  const at = id.lastIndexOf(":");
  return id.startsWith(PREFIX) && at > PREFIX.length
    ? { device: id.slice(PREFIX.length, at), parameter: id.slice(at + 1) }
    : undefined;
}

/** A rack's macros as parameters, in percent of their turn, at rest where each is turned to. */
const macrosOf = (rack: Rack): ParameterDescriptor[] =>
  rack.macros.map((macro, index) => ({
    default: macro.value * 100,
    id: `${MACRO}${index + 1}`,
    label: macro.name ?? `Macro ${index + 1}`,
    max: 100,
    min: 0,
    step: 1,
    unit: "%",
  }));

/**
 * The parameters of a chain's devices, a group each, a rack's holding those of
 * the devices in it: named after the device, so no two of a track have one
 * name, and at rest where the device has them, so a lane with no line shows
 * what plays.
 */
export function deviceParameters(
  devices: readonly TrackDevice[],
  describe: DescribeParameters,
  /** The chain the devices are in, for those of a rack. */
  chain = "",
  counts = new Map<string, number>()
): DeviceParameterGroup[] {
  return devices.flatMap((device) => {
    const described = describe(device.device);
    const kind = RACKS[device.device]?.name ?? described?.name;
    if (kind === undefined) {
      return [];
    }
    const base = chain ? `${chain} ${kind}` : kind;
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    const name = count === 1 ? base : `${base} ${count}`;
    const own = device.rack
      ? macrosOf(device.rack)
      : (described?.parameters ?? []);
    const parameters = own.map(
      (parameter) =>
        ({
          ...parameter,
          default: device.state[parameter.id] ?? parameter.default,
          id: deviceParameterId(device.id, parameter.id),
          label: `${name} ${parameter.label}`,
        }) as ParameterDescriptor
    );
    const within = (device.rack?.chains ?? []).flatMap((each) =>
      deviceParameters(each.devices, describe, each.name, counts)
    );
    return parameters.length > 0 || within.length > 0
      ? [{ device: device.id, name, parameters, within }]
      : [];
  });
}

/** The parameters of groups, those of the devices in a rack after its macros. */
export const parametersIn = (
  groups: readonly DeviceParameterGroup[]
): ParameterDescriptor[] =>
  groups.flatMap((group) => [
    ...group.parameters,
    ...parametersIn(group.within),
  ]);

/** The values of `values` that are a device's, by its own parameters' ids. */
const valuesOf = (
  device: string,
  values: ReadonlyMap<string, ParameterValue>
): [string, ParameterValue][] =>
  [...values].flatMap(([id, value]) => {
    const of = ofDevice(id);
    return of?.device === device ? [[of.parameter, value]] : [];
  });

/** A rack with its macros turned where `values` says. */
const turned = (
  rack: Rack,
  values: readonly [string, ParameterValue][]
): Rack => {
  const macros = rack.macros.map((macro, index) => {
    const asked = values.find(([id]) => id === `${MACRO}${index + 1}`)?.[1];
    return typeof asked === "number" && asked / 100 !== macro.value
      ? { ...macro, value: asked / 100 }
      : macro;
  });
  return macros.some((macro, index) => macro !== rack.macros[index])
    ? { ...rack, macros }
    : rack;
};

/**
 * A device with `values`, by their id among its track's parameters, in place
 * of its own, down its racks; the same device when none is its own, or they
 * are the ones it has.
 */
export function withValues(
  device: TrackDevice,
  values: ReadonlyMap<string, ParameterValue>
): TrackDevice {
  const own = valuesOf(device.id, values);
  if (!device.rack) {
    const changed = own.filter(([id, value]) => device.state[id] !== value);
    return changed.length > 0
      ? {
          ...device,
          state: { ...device.state, ...Object.fromEntries(changed) },
        }
      : device;
  }
  const rack = turned(device.rack, own);
  const chains = rack.chains.map((chain) => {
    const inside = chain.devices.map((each) => withValues(each, values));
    return inside.some((each, index) => each !== chain.devices[index])
      ? { ...chain, devices: inside }
      : chain;
  });
  if (chains.some((chain, index) => chain !== rack.chains[index])) {
    return { ...device, rack: { ...rack, chains } };
  }
  return rack === device.rack ? device : { ...device, rack };
}