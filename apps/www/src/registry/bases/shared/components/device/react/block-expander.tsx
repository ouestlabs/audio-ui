import { expanderDevice } from "@/registry/bases/shared/devices/expander/device";
import { createExpanderEngine } from "@/registry/bases/shared/devices/expander/engine";
import { ExpanderPanel } from "@/registry/bases/shared/devices/expander/panel";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";
import { useDeviceLoop } from "@/registry/bases/shared/hooks/devices/use-device-loop";
import { useDeviceSignal } from "@/registry/bases/shared/hooks/devices/use-device-signal";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";
import { useDemoSound } from "@/registry/bases/shared/hooks/use-demo-source";

const MASTER_VOLUME = 0.7;

/**
 * An expander you can plug in: its state, a panel that draws its curve and
 * an engine that plays it, each its own file and none knowing the others. Play
 * the loop: downward, what falls under the threshold is turned down; upward,
 * the peaks are lifted.
 */
export default function BlockExpander() {
  const [state, setState] = useDeviceControls(expanderDevice);
  const master = useMasterBus(MASTER_VOLUME);
  const sound = useDemoSound("groove");
  const { engine } = useDeviceLoop({
    create: createExpanderEngine,
    destination: master,
    sound,
    state,
  });
  const signal = useDeviceSignal(engine, expanderDevice);
  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <ExpanderPanel onValueChange={setState} signal={signal} value={state} />
    </div>
  );
}
