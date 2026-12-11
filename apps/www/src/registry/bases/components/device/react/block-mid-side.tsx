import { midSideDevice } from "@/registry/bases/devices/mid-side/device";
import { createMidSideEngine } from "@/registry/bases/devices/mid-side/engine";
import { MidSidePanel } from "@/registry/bases/devices/mid-side/panel";
import { useDeviceControls } from "@/registry/bases/hooks/devices/use-device-controls";
import { useDeviceLoop } from "@/registry/bases/hooks/devices/use-device-loop";
import { useDeviceSignal } from "@/registry/bases/hooks/devices/use-device-signal";
import { useMasterBus } from "@/registry/bases/hooks/devices/use-master-bus";
import { useDemoSound } from "@/registry/bases/hooks/use-demo-source";

const MASTER_VOLUME = 0.7;

/**
 * A mid/side device you can plug in: its state, a panel with a handle for the
 * mid and the side and an engine that plays it, each its own file and none
 * knowing the others. It plays a loop: take the side down and the image closes in on the
 * centre, turn Bass mono up and the low end leaves the sides.
 */
export default function BlockMidSide() {
  const [state, setState] = useDeviceControls(midSideDevice);
  const master = useMasterBus(MASTER_VOLUME);
  const sound = useDemoSound("groove");
  const { engine } = useDeviceLoop({
    create: createMidSideEngine,
    destination: master,
    sound,
    state,
  });
  const signal = useDeviceSignal(engine, midSideDevice);
  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <MidSidePanel onValueChange={setState} signal={signal} value={state} />
    </div>
  );
}
