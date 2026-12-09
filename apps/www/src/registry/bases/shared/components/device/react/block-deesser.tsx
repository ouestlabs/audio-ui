import { deesserDevice } from "@/registry/bases/shared/devices/deesser/device";
import { createDeesserEngine } from "@/registry/bases/shared/devices/deesser/engine";
import { DeesserPanel } from "@/registry/bases/shared/devices/deesser/panel";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";
import { useDeviceLoop } from "@/registry/bases/shared/hooks/devices/use-device-loop";
import { useDeviceSignal } from "@/registry/bases/shared/hooks/devices/use-device-signal";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";
import { useDemoSound } from "@/registry/bases/shared/hooks/use-demo-source";

const MASTER_VOLUME = 0.7;

/**
 * A de-esser you can plug in: its state, a panel that draws what it does at
 * each frequency and an engine that plays it, each its own file and none
 * knowing the others. It plays a loop: lower
 * the threshold and the highs sit back, switch Listen on to hear the highs alone.
 */
export default function BlockDeesser() {
  const [state, setState] = useDeviceControls(deesserDevice);
  const master = useMasterBus(MASTER_VOLUME);
  const sound = useDemoSound("groove");
  const { engine } = useDeviceLoop({
    create: createDeesserEngine,
    destination: master,
    sound,
    state,
  });
  const signal = useDeviceSignal(engine, deesserDevice);
  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <DeesserPanel onValueChange={setState} signal={signal} value={state} />
    </div>
  );
}
