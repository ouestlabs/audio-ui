import type { DeviceControls } from "@/models/device";
import type { ModelHistory } from "@/models/history";
import type {
  Model,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";

/** A sound to start from: its name, and what it changes from the device's defaults. */
export interface DevicePreset<State> {
  name: string;
  state: Partial<State>;
}

/** The preset every device has before its own: its defaults. */
export const INIT_PRESET = "Init";

/** A device's presets as a model: the one loaded, whether a control moved since, and how to load another. */
export interface DevicePresets extends Model {
  /** Whether a control moved since the preset was loaded: the controls no longer make its sound. */
  edited: () => boolean;
  /** The preset loaded last, by its name. */
  get: () => string;
  /** Loads the preset `name`, in any case: every control to its sound, the defaults where it names none, one step of undo. Refused with the names there are. */
  load: (name: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Init, then the device's presets, in their order. */
  readonly names: readonly string[];
}

/**
 * A device's presets as a model, over its controls: Init, its defaults, then
 * its own. Loading one sets every control to its sound as one step of
 * `history`, whose undo puts the name back with the controls; a control moved
 * since marks it edited, and moved back, no more. `value` is the one the
 * controls start at. The agent lists them, loads one by its name and reads
 * which is loaded, edited or not.
 */
export function createDevicePresets<State>(
  controls: DeviceControls<State>,
  presets: readonly DevicePreset<State>[],
  options: { confirm?: string; history?: ModelHistory; value?: string } = {}
): DevicePresets {
  const sounds = new Map<string, Partial<State>>([
    [INIT_PRESET, {}],
    ...presets.map((preset): [string, Partial<State>] => [
      preset.name,
      preset.state,
    ]),
  ]);
  const names = [...sounds.keys()];
  const id = `${controls.panel.id}.presets`;
  const listeners = new Set<(change: ModelChange) => void>();
  const batch = options.history?.batch ?? (<T>(change: () => T): T => change());
  let name =
    options.value !== undefined && sounds.has(options.value)
      ? options.value
      : INIT_PRESET;
  let edited = !controls.matches(sounds.get(name) ?? {});
  /** True while a preset sets the controls: edited is read once, at the end. */
  let loading = false;

  const emit = (change: ModelChange) => {
    for (const listener of listeners) {
      listener(change);
    }
  };
  /** Reads again whether the controls make the preset's sound, and tells it when that changed. */
  const recheck = (source: Source) => {
    const now = !controls.matches(sounds.get(name) ?? {});
    if (now !== edited) {
      edited = now;
      emit({
        gesture: false,
        previous: name,
        reason: "edit",
        source,
        type: "change",
        value: name,
      });
    }
  };
  /** The name, now `next`: a commit, the one a history records. */
  const rename = (next: string, origin: { reason: string; source: Source }) => {
    const change = { ...origin, previous: name, value: next };
    name = next;
    emit({ ...change, gesture: false, type: "change" });
    emit({ ...change, type: "commit" });
  };
  for (const parameter of controls.parameters) {
    parameter.subscribe((change) => {
      if (change.type === "change" && !loading) {
        recheck(change.source);
      }
    });
  }

  const load = (asked: unknown, origin: ChangeOrigin = {}): ModelCallResult => {
    const next =
      typeof asked === "string"
        ? names.find(
            (each) => each.toLowerCase() === asked.trim().toLowerCase()
          )
        : undefined;
    if (next === undefined) {
      return {
        error: `${controls.panel.label} has no preset ${JSON.stringify(asked)}: it has ${names.join(", ")}.`,
        ok: false,
      };
    }
    if (next === name && !edited) {
      return { edited, ok: true, preset: name };
    }
    const full = {
      reason: origin.reason ?? "load",
      source: origin.source ?? "programmatic",
    };
    return batch(() => {
      loading = true;
      let result: ModelCallResult;
      try {
        result = controls.load(sounds.get(next) ?? {}, full);
      } finally {
        loading = false;
      }
      if (result.ok) {
        rename(next, full);
      }
      recheck(full.source);
      return result.ok ? { edited, ok: true, preset: name } : result;
    });
  };

  const model: DevicePresets = {
    agent: {
      actions: ["load"],
      call: (_action, args, origin) => load(args[0], origin),
      component: "presets",
      read: () => ({ edited, presets: names, value: name }),
    },
    confirm: options.confirm,
    edited: () => edited,
    get: () => name,
    id,
    label: "Presets",
    load,
    names,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  options.history?.track({
    get: () => name,
    id,
    label: model.label,
    // An undo or a redo puts the name back, the history putting the controls back with it.
    set: (value, origin) => {
      if (typeof value === "string" && sounds.has(value) && value !== name) {
        rename(value, origin);
        recheck(origin.source);
      }
    },
    subscribe: model.subscribe,
  });
  return model;
}
