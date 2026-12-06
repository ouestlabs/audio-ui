import { useEffect, useMemo, useSyncExternalStore } from "react";
import { choiceOn, nameOfSetting, settingValueOf } from "@/lab/lib/search";
import type { BenchProps, Settings } from "@/lab/types";
import { createMidiInput } from "@/lib/engine/midi";

/**
 * The page's MIDI devices as the settings' `midi` choice picks them: none,
 * every one, or one alone by its name, the browser asked for them first. The
 * devices the page reaches are listed in that choice, the one chosen too while
 * it is not connected. Gives the input, whether it listens, and the device
 * chosen, `undefined` for every one.
 */
export function useMidiDevices(
  settings: Settings,
  onOptionsChange: BenchProps["onOptionsChange"]
) {
  const midi = useMemo(() => createMidiInput(), []);
  const midiChoice = choiceOn(settings, "midi");
  const listening = midiChoice !== undefined;
  const device =
    midiChoice === undefined || midiChoice === "all"
      ? undefined
      : nameOfSetting(midiChoice);
  useEffect(() => {
    if (!listening) {
      return;
    }
    midi.connect().catch(() => undefined);
    return () => midi.disconnect();
  }, [listening, midi]);
  const { inputs } = useSyncExternalStore(
    midi.subscribe,
    midi.getSnapshot,
    midi.getServerSnapshot
  );
  useEffect(() => {
    const names =
      device === undefined || inputs.includes(device)
        ? inputs
        : [...inputs, device];
    onOptionsChange?.(
      "midi",
      names.map((name) => ({
        label: inputs.includes(name) ? name : `${name} (not connected)`,
        value: settingValueOf(name),
      }))
    );
  }, [device, inputs, onOptionsChange]);
  useEffect(() => () => onOptionsChange?.("midi", []), [onOptionsChange]);
  return { device, listening, midi };
}
