import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { Device, DeviceState, ParameterDescriptor } from "@/engine/device";
import { pageAgent } from "@/models/agent";
import { createDeviceControls, type DeviceControls } from "@/models/device";

/**
 * A device's state held by its controls as models, where a `useState` would
 * hold it: the state for its panel's `value` and its engine, and the setter
 * for the panel's `onValueChange`, which sets every control, to its default
 * where the state names none. The controls are made once, from the
 * device's description, at `state` or its defaults (`createDeviceControls`),
 * and the page's agent reaches the panel and each control by name while the
 * component is mounted, so what an agent sets moves the panel and the sound
 * as a hand does. The third value is the controls themselves, for a preset
 * menu or a view of a single control.
 */
export function useDeviceControls<
  const Parameters extends readonly ParameterDescriptor[],
>(
  device: Device<Parameters>,
  options: { state?: Partial<DeviceState<Parameters>> } = {}
): readonly [
  DeviceState<Parameters>,
  (state: Partial<DeviceState<Parameters>>) => void,
  DeviceControls<DeviceState<Parameters>>,
] {
  const [store] = useState(() => {
    const controls = createDeviceControls(device, { state: options.state });
    const listeners = new Set<() => void>();
    // One state object per change, so a render reads the same one until the next.
    let current = controls.state();
    controls.subscribe((next) => {
      current = next;
      for (const listener of listeners) {
        listener();
      }
    });
    return {
      controls,
      get: () => current,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  });
  const state = useSyncExternalStore(store.subscribe, store.get, store.get);
  const setState = useCallback(
    (next: Partial<DeviceState<Parameters>>) => {
      store.controls.load(next);
    },
    [store]
  );
  useEffect(() => {
    const agent = pageAgent();
    const stops = [store.controls.panel, ...store.controls.parameters].map(
      (model) => agent.register(model)
    );
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [store]);
  return [state, setState, store.controls];
}
