import { saturatorDevice } from "@/registry/bases/shared/devices/saturator/device";
import { createSaturatorEngine } from "@/registry/bases/shared/devices/saturator/engine";
import { SaturatorPanel } from "@/registry/bases/shared/devices/saturator/panel";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";
import { useDeviceLoop } from "@/registry/bases/shared/hooks/devices/use-device-loop";
import { useDeviceSignal } from "@/registry/bases/shared/hooks/devices/use-device-signal";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";
import { useDemoSound } from "@/registry/bases/shared/hooks/use-demo-source";

const MASTER_VOLUME = 0.7;

/**
 * A saturator you can plug in: its state, a panel that draws its transfer
 * curve and an engine that plays it, each its own file and none knowing the
 * others. Play the loop, pick a curve and turn the drive: the curve bends as
 * the sound does.
 */
export default function BlockSaturator() {
  const [state, setState] = useDeviceControls(saturatorDevice);
  const master = useMasterBus(MASTER_VOLUME);
  const sound = useDemoSound("groove");
  const { engine } = useDeviceLoop({
    create: createSaturatorEngine,
    destination: master,
    sound,
    state,
  });
  const signal = useDeviceSignal(engine, saturatorDevice);
  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <SaturatorPanel onValueChange={setState} signal={signal} value={state} />
    </div>
  );
}
