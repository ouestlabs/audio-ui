import type {
  Device,
  DeviceState,
  ParameterDescriptor,
} from "@/lib/engine/device";
import type { Model, ModelCallResult } from "@/models/model";
import {
  type ChangeOrigin,
  createParameter,
  type Parameter,
} from "@/models/parameter";

/** A group of a device's controls as its panel draws them: its label, and its controls in the device's order. */
export interface ControlGroup {
  label: string;
  parameters: readonly Parameter[];
}

/** A device's controls as models, with no sound and no view. */
export interface DeviceControls<State> {
  /** The panel's groups, as the device declares them. */
  readonly groups: readonly ControlGroup[];
  /** Sets every control to `state`, its default where `state` names none, as `origin`: a preset's sound. Refused at a control, it says why, the ones before it moved (a history's `batch` puts them back). */
  load: (state: Partial<State>, origin?: ChangeOrigin) => ModelCallResult;
  /** Whether every control is at `state`, its default where `state` names none: a preset's sound, not moved since. */
  matches: (state: Partial<State>) => boolean;
  /** The panel as an agent reads it: what each control shows, group by group. It takes no action: each control is set by its own name. */
  readonly panel: Model;
  /** The control of the device's parameter `id`. */
  parameter: (id: string) => Parameter;
  /** Every control, in the device's order. */
  readonly parameters: readonly Parameter[];
  /** The state the controls make, for the device's engine. */
  state: () => State;
  /** Calls `listener` with the state at each change of a control, a gesture's too. Returns how to stop. */
  subscribe: (listener: (state: State) => void) => () => void;
}

/**
 * A device's controls as models: a `Parameter` for each of its parameters,
 * from its description (its range, its default, its step, and what it writes,
 * `1.2 kHz` or `250 ms`, read back in that unit), gathered by its groups; the
 * state they make for its engine, as they move; and the panel as an agent
 * reads it, group by group; `state` is where they start, the defaults where it
 * names none. A control's id is the device's and its own
 * (`audioui.poly-synth.cutoff`), so two devices, or a device and the keys that
 * play it, never share one; two of the same device, as a kit's pads, each take
 * an `id` of their own (`kit-snare.tune`), and their panel a `label`.
 */
export function createDeviceControls<
  const Parameters extends readonly ParameterDescriptor[],
>(
  device: Device<Parameters>,
  options: {
    confirm?: string;
    /** What the controls' ids start with, and the panel's id. @default the device's id */
    id?: string;
    /** The panel's name, as an agent reads it. @default the device's name */
    label?: string;
    locale?: string;
    state?: Partial<DeviceState<Parameters>>;
  } = {}
): DeviceControls<DeviceState<Parameters>> {
  const {
    id: prefix = device.id,
    label = device.name,
    state: start,
    ...shared
  } = options;
  const first = device.sanitize(start ?? {}) as Record<string, unknown>;
  const byId = new Map<string, Parameter>(
    device.parameters.map((descriptor) => [
      descriptor.id,
      createParameter(
        { ...descriptor, id: `${prefix}.${descriptor.id}` },
        { ...shared, value: first[descriptor.id] }
      ),
    ])
  );
  const parameters = [...byId.values()];
  const groups = device.groups.map((group) => ({
    label: group.label,
    parameters: group.parameters.flatMap((id) => {
      const parameter = byId.get(id);
      return parameter ? [parameter] : [];
    }),
  }));
  const grouped = new Set(groups.flatMap((group) => group.parameters));
  const others = parameters.filter((parameter) => !grouped.has(parameter));

  const state = () =>
    device.sanitize(
      Object.fromEntries(
        [...byId].map(([id, parameter]) => [id, parameter.get()])
      )
    );
  const shown = (controls: readonly Parameter[]) =>
    Object.fromEntries(
      controls.map((control) => [control.label, control.display()])
    );
  const each = (subscribe: (parameter: Parameter) => () => void) => {
    const stops = parameters.map(subscribe);
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  };

  const panel: Model = {
    agent: {
      actions: [],
      call: () => ({
        error: `${device.name} takes no action: set each of its controls by its name.`,
        ok: false,
      }),
      component: "device",
      read: () => ({
        groups: Object.fromEntries(
          groups.map((group) => [group.label, shown(group.parameters)])
        ),
        ...(others.length > 0 ? { others: shown(others) } : {}),
      }),
    },
    id: prefix,
    label,
    subscribe: (listener) => each((parameter) => parameter.subscribe(listener)),
  };

  return {
    groups,
    load: (wanted, origin) => {
      const full = device.sanitize(wanted) as Record<string, unknown>;
      for (const [id, parameter] of byId) {
        const result = parameter.set(full[id], origin);
        if (!result.ok) {
          return { error: result.error, ok: false };
        }
      }
      return { ok: true };
    },
    matches: (wanted) => {
      const full = device.sanitize(wanted) as Record<string, unknown>;
      return [...byId].every(([id, parameter]) =>
        Object.is(parameter.get(), full[id])
      );
    },
    panel,
    parameter: (id) => {
      const found = byId.get(id);
      if (!found) {
        throw new Error(`${device.name} has no parameter ${id}.`);
      }
      return found;
    },
    parameters,
    state,
    subscribe: (listener) =>
      each((parameter) =>
        parameter.subscribe((change) => {
          if (change.type === "change") {
            listener(state());
          }
        })
      ),
  };
}
