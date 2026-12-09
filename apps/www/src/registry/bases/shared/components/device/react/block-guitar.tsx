import { useCallback } from "react";
import { midiToHz } from "@/engine/pitch";
import {
  type GuitarNote,
  guitarDevice,
} from "@/registry/bases/shared/devices/guitar/device";
import { createGuitarEngine } from "@/registry/bases/shared/devices/guitar/engine";
import { GuitarPanel } from "@/registry/bases/shared/devices/guitar/panel";
import { useDeviceControls } from "@/registry/bases/shared/hooks/devices/use-device-controls";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";
import { usePolyphony } from "@/registry/bases/shared/hooks/devices/use-polyphony";
import { useMidiInput } from "@/registry/bases/shared/hooks/input/use-midi-input";

/** The note the panel's keyboard holds: one at a time, under its own name. */
const PANEL_NOTE = "panel";

/**
 * A plucked guitar you can plug in: its state, a panel that draws and plays
 * it, and a Web Audio engine that makes the sound, each its own file. The
 * engine plays one string; eight of them play chords. Play the keyboard, or
 * connect a MIDI keyboard and play chords on it.
 */
export default function BlockGuitar() {
  const [state, setState] = useDeviceControls(guitarDevice);
  const master = useMasterBus(1);
  const { noteOff, noteOn } = usePolyphony({
    create: createGuitarEngine,
    destination: master,
    state,
    // How many strings sound at once: a ninth takes the voice held longest.
    voices: 8,
  });

  const playKey = useCallback(
    (note: GuitarNote) => noteOn(note, PANEL_NOTE),
    [noteOn]
  );
  const releaseKey = useCallback(() => noteOff(PANEL_NOTE), [noteOff]);
  const midi = useMidiInput({
    onNoteOff: (pitch: number) => noteOff(`midi-${pitch}`),
    onNoteOn: (pitch: number) =>
      noteOn({ frequency: midiToHz(pitch) }, `midi-${pitch}`),
  });

  return (
    <div className="cn-audio-panel h-full w-full min-w-0">
      <GuitarPanel
        activeNotes={midi.activeNotes}
        onNoteOff={releaseKey}
        onNoteOn={playKey}
        onValueChange={setState}
        value={state}
      />
    </div>
  );
}
