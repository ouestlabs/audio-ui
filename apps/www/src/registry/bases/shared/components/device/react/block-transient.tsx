import { transientDevice } from "@/registry/bases/shared/devices/transient/device";
import { createTransientEngine } from "@/registry/bases/shared/devices/transient/engine";
import { TransientPanel } from "@/registry/bases/shared/devices/transient/panel";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";
import { useDeviceLoop } from "@/registry/bases/shared/hooks/devices/use-device-loop";
import { useDeviceSignal } from "@/registry/bases/shared/hooks/devices/use-device-signal";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";
import { useDemoSound } from "@/registry/bases/shared/hooks/use-demo-source";

const MASTER_VOLUME = 0.7;

/**
 * A transient shaper you can plug in: its state, a panel with a handle for
 * the attack and the sustain and an engine that plays it, each its own file
 * and none knowing the others. Play the loop and drag the handle: up for more
 * click, down to soften it, left to shorten what rings.
 */
export default function BlockTransient() {
  const [state, setState] = useDeviceControls(transientDevice);
  const master = useMasterBus(MASTER_VOLUME);
  const sound = useDemoSound("groove");
  const { engine } = useDeviceLoop({
    create: createTransientEngine,
    destination: master,
    sound,
    state,
  });
  const signal = useDeviceSignal(engine, transientDevice);
  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <TransientPanel onValueChange={setState} signal={signal} value={state} />
    </div>
  );
}
