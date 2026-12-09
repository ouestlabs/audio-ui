import { useCallback, useEffect, useState } from "react";
import { SpectrumAnalyzer } from "@/registry/bases/shared/audio-ui/elements/spectrum-analyzer";
import { useSpectrum } from "@/registry/bases/shared/hooks/analysis/use-spectrum";
import { useMasterBus } from "@/registry/bases/shared/hooks/devices/use-master-bus";
import { usePlaySwitch } from "@/registry/bases/shared/hooks/devices/use-play-switch";
import { useMidiInput } from "@/registry/bases/shared/hooks/input/use-midi-input";
import {
  createKeysPlayer,
  type KeysPlayer,
} from "@/registry/lib/devices/keys-instrument";
import { webAudio } from "@/registry/lib/web-audio";

const VOLUME = 0.4;
/** A, E, A and E again: a fifth, so the harmonics of the notes meet on the spectrum. */
const CHORD = [45, 52, 57, 64];

/** Press play, in the bar above, or play a MIDI keyboard connected from it, to hold a chord on the poly synth and watch the spectrum: each note lights its pitch and every harmonic above it, and the peaks hold a moment after you stop. */
export default function SpectrumAnalyzerDemo() {
  const master = useMasterBus(VOLUME);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [keys, setKeys] = useState<KeysPlayer | null>(null);
  const { playing } = usePlaySwitch();
  const spectrum = useSpectrum(analyser);

  // The poly synth plays into the master bus, and the analyzer listens to it alongside the speakers.
  useEffect(() => {
    const ctx = webAudio.getContext();
    if (!(ctx && master)) {
      return;
    }
    const node = ctx.createAnalyser();
    node.fftSize = 8192;
    node.smoothingTimeConstant = 0.75;
    master.connect(node);
    setAnalyser(node);
    const player = createKeysPlayer(ctx, "poly-synth", master);
    setKeys(player);
    // No disconnect of the analyzer here: the master bus drops all its outputs when it goes, and may already have.
    return () => {
      player.dispose();
      setKeys(null);
      setAnalyser(null);
    };
  }, [master]);

  const noteOn = useCallback(
    (pitch: number, velocity: number) => {
      const ctx = webAudio.resume();
      if (ctx) {
        keys?.noteOn({ pitch, velocity }, String(pitch), ctx.currentTime);
      }
    },
    [keys]
  );
  const noteOff = useCallback(
    (pitch: number) => {
      const ctx = webAudio.getContext();
      if (ctx) {
        keys?.noteOff(String(pitch), ctx.currentTime);
      }
    },
    [keys]
  );

  // The page's play switch, in the preview's bar, holds the chord.
  useEffect(() => {
    if (!playing) {
      return;
    }
    for (const pitch of CHORD) {
      noteOn(pitch, 0.6);
    }
    return () => {
      for (const pitch of CHORD) {
        noteOff(pitch);
      }
    };
  }, [noteOff, noteOn, playing]);

  // A MIDI keyboard, connected from the bar, plays the same synth.
  useMidiInput({ onNoteOff: noteOff, onNoteOn: noteOn });

  return <SpectrumAnalyzer aria-label="Spectrum" source={spectrum} />;
}
