import { lofiDevice } from "@/registry/bases/shared/devices/lofi/device";
import { createLofiEngine } from "@/registry/bases/shared/devices/lofi/engine";
import { LofiPanel } from "@/registry/bases/shared/devices/lofi/panel";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";
import { useDeviceLoop } from "@/registry/bases/shared/hooks/devices/use-device-loop";
import { useDeviceSignal } from "@/registry/bases/shared/hooks/devices/use-device-signal";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";
import { useDemoSound } from "@/registry/bases/shared/hooks/use-demo-source";

const MASTER_VOLUME = 0.7;

/**
 * A lo-fi you can plug in: its state, a panel that draws the band it leaves
 * and an engine that plays it, each its own file and none knowing the others.
 * Play the loop and turn up the wow and the crackle: it ages like a worn tape.
 */
export default function BlockLofi() {
  const [state, setState] = useDeviceControls(lofiDevice);
  const master = useMasterBus(MASTER_VOLUME);
  const sound = useDemoSound("groove");
  const { engine } = useDeviceLoop({
    create: createLofiEngine,
    destination: master,
    sound,
    state,
  });
  const signal = useDeviceSignal(engine, lofiDevice);
  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <LofiPanel onValueChange={setState} signal={signal} value={state} />
    </div>
  );
}
