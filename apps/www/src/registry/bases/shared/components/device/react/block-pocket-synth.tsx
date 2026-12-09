import { useCallback } from "react";
import {
  type PocketSynthNote,
  pocketSynthDevice,
} from "@/registry/bases/shared/devices/pocket-synth/device";
import { createPocketSynthEngine } from "@/registry/bases/shared/devices/pocket-synth/engine";
import { PocketSynthPanel } from "@/registry/bases/shared/devices/pocket-synth/panel";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";
import { useDeviceEngines } from "@/registry/bases/shared/hooks/devices/use-device-engines";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";

/**
 * A synth you can plug in: its state, a panel that draws and plays it and an
 * engine that makes the sound, each its own file and none knowing the others.
 * Press the pad and move: pitch goes across, the filter cutoff up.
 */
export default function BlockPocketSynth() {
  const [state, setState] = useDeviceControls(pocketSynthDevice);
  const master = useMasterBus(1);
  const [engine] = useDeviceEngines({
    create: createPocketSynthEngine,
    destination: master,
    state,
  });

  const play = useCallback(
    (note: PocketSynthNote) => engine?.noteOn(note),
    [engine]
  );
  const release = useCallback(() => engine?.noteOff(), [engine]);

  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <PocketSynthPanel
        onNoteOff={release}
        onNoteOn={play}
        onValueChange={setState}
        value={state}
      />
    </div>
  );
}
