import { useCallback } from "react";
import { midiToHz } from "@/engine/pitch";
import {
  type FmSynthNote,
  fmSynthDevice,
} from "@/registry/bases/shared/devices/fm-synth/device";
import { createFmSynthEngine } from "@/registry/bases/shared/devices/fm-synth/engine";
import { FmSynthPanel } from "@/registry/bases/shared/devices/fm-synth/panel";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";
import { usePolyphony } from "@/registry/bases/shared/hooks/devices/use-polyphony";
import { useMidiInput } from "@/registry/bases/shared/hooks/input/use-midi-input";

/** The note the panel's keyboard holds: one at a time, under its own name. */
const PANEL_NOTE = "panel";

/**
 * An eighties four-operator FM synth you can plug in: its state, a panel that
 * draws and plays it, and a Web Audio engine that makes the sound, each its
 * own file. The engine plays one voice; eight of them play chords. Play the
 * keyboard, or connect a MIDI keyboard and play chords on it.
 */
export default function BlockFmSynth() {
  const [state, setState] = useDeviceControls(fmSynthDevice);
  const master = useMasterBus(1);
  const { noteOff, noteOn } = usePolyphony({
    create: createFmSynthEngine,
    destination: master,
    state,
    // How many notes sound at once: a ninth takes the voice held longest.
    voices: 8,
  });

  const playKey = useCallback(
    (note: FmSynthNote) => noteOn(note, PANEL_NOTE),
    [noteOn]
  );
  const releaseKey = useCallback(() => noteOff(PANEL_NOTE), [noteOff]);
  const midi = useMidiInput({
    onNoteOff: (pitch: number) => noteOff(`midi-${pitch}`),
    onNoteOn: (pitch: number, velocity: number) =>
      noteOn({ frequency: midiToHz(pitch), velocity }, `midi-${pitch}`),
  });

  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <FmSynthPanel
        activeNotes={midi.activeNotes}
        onNoteOff={releaseKey}
        onNoteOn={playKey}
        onValueChange={setState}
        value={state}
      />
    </div>
  );
}
