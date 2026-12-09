import { useCallback } from "react";
import {
  type WaveShaperNote,
  waveShaperDevice,
} from "@/registry/bases/shared/devices/wave-shaper/device";
import { createWaveShaperEngine } from "@/registry/bases/shared/devices/wave-shaper/engine";
import { WaveShaperPanel } from "@/registry/bases/shared/devices/wave-shaper/panel";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";
import { useDeviceEngines } from "@/registry/bases/shared/hooks/devices/use-device-engines";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";

/**
 * A wave shaper synth you can plug in: its state, a panel that draws and plays
 * it and an engine that makes the sound, each its own file and none knowing
 * the others. Press the pad and move: pitch goes across, the resonance up.
 */
export default function BlockWaveShaper() {
  const [state, setState] = useDeviceControls(waveShaperDevice);
  const master = useMasterBus(1);
  const [engine] = useDeviceEngines({
    create: createWaveShaperEngine,
    destination: master,
    state,
  });

  const play = useCallback(
    (note: WaveShaperNote) => engine?.noteOn(note),
    [engine]
  );
  const release = useCallback(() => engine?.noteOff(), [engine]);

  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <WaveShaperPanel
        onNoteOff={release}
        onNoteOn={play}
        onValueChange={setState}
        value={state}
      />
    </div>
  );
}
