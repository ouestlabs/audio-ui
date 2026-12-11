import { tiltEqDevice } from "@/registry/bases/devices/tilt-eq/device";
import { createTiltEqEngine } from "@/registry/bases/devices/tilt-eq/engine";
import { TiltEqPanel } from "@/registry/bases/devices/tilt-eq/panel";
import { useDeviceControls } from "@/registry/bases/hooks/devices/use-device-controls";
import { useDeviceLoop } from "@/registry/bases/hooks/devices/use-device-loop";
import { useDeviceSignal } from "@/registry/bases/hooks/devices/use-device-signal";
import { useMasterBus } from "@/registry/bases/hooks/devices/use-master-bus";
import { useDemoSound } from "@/registry/bases/hooks/use-demo-source";

const MASTER_VOLUME = 0.7;

/**
 * A tilt EQ you can plug in: its state, a panel that draws the curve it tilts
 * and an engine that plays it, each its own file and none knowing the others.
 * Play the loop and turn the tilt: brighter one way, darker the other.
 */
export default function BlockTiltEq() {
  const [state, setState] = useDeviceControls(tiltEqDevice);
  const master = useMasterBus(MASTER_VOLUME);
  const sound = useDemoSound("groove");
  const { engine } = useDeviceLoop({
    create: createTiltEqEngine,
    destination: master,
    sound,
    state,
  });
  const signal = useDeviceSignal(engine, tiltEqDevice);
  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <TiltEqPanel onValueChange={setState} signal={signal} value={state} />
    </div>
  );
}
