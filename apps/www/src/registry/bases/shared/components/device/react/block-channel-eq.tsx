import { channelEqDevice } from "@/registry/bases/shared/devices/channel-eq/device";
import { createChannelEqEngine } from "@/registry/bases/shared/devices/channel-eq/engine";
import { ChannelEqPanel } from "@/registry/bases/shared/devices/channel-eq/panel";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";
import { useDeviceLoop } from "@/registry/bases/shared/hooks/devices/use-device-loop";
import { useDeviceSignal } from "@/registry/bases/shared/hooks/devices/use-device-signal";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";
import { useDemoSound } from "@/registry/bases/shared/hooks/use-demo-source";

const MASTER_VOLUME = 0.7;

/**
 * A channel EQ you can plug in: its state, a panel that draws the curve it
 * plays with a handle on the mid band and an engine that plays it, each its
 * own file and none knowing the others. Play the loop and drag the handle: the
 * spectrum behind is what comes out.
 */
export default function BlockChannelEq() {
  const [state, setState] = useDeviceControls(channelEqDevice);
  const master = useMasterBus(MASTER_VOLUME);
  const sound = useDemoSound("groove");
  const { engine } = useDeviceLoop({
    create: createChannelEqEngine,
    destination: master,
    sound,
    state,
  });
  const signal = useDeviceSignal(engine, channelEqDevice);
  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <ChannelEqPanel onValueChange={setState} signal={signal} value={state} />
    </div>
  );
}
