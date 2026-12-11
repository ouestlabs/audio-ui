import { chorusDevice } from "@/registry/bases/devices/chorus/device";
import { createChorusEngine } from "@/registry/bases/devices/chorus/engine";
import { ChorusPanel } from "@/registry/bases/devices/chorus/panel";
import { useDeviceControls } from "@/registry/bases/hooks/devices/use-device-controls";
import { useDeviceLoop } from "@/registry/bases/hooks/devices/use-device-loop";
import { useDeviceSignal } from "@/registry/bases/hooks/devices/use-device-signal";
import { useMasterBus } from "@/registry/bases/hooks/devices/use-master-bus";
import { useDemoSound } from "@/registry/bases/hooks/use-demo-source";

const MASTER_VOLUME = 0.7;

/**
 * A chorus you can plug in: its state, a panel that draws the sweep of its
 * delay and an engine that plays it, each its own file and none knowing the
 * others. Play the loop and turn the rate and the depth.
 */
export default function BlockChorus() {
  const [state, setState] = useDeviceControls(chorusDevice);
  const master = useMasterBus(MASTER_VOLUME);
  const sound = useDemoSound("groove");
  const { engine, tempo } = useDeviceLoop({
    create: createChorusEngine,
    destination: master,
    sound,
    state,
  });
  const signal = useDeviceSignal(engine, chorusDevice);
  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <ChorusPanel
        onValueChange={setState}
        signal={signal}
        tempo={tempo}
        value={state}
      />
    </div>
  );
}
