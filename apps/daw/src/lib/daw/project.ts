import type { ArrangementData } from "@/lib/arrangement-session";
import { describeDevice } from "@/lib/device-library";
import type { TrackDevice } from "@/lib/models/chain/rack";

/** What a new MIDI track plays through. */
export const NEW_INSTRUMENT = "audioui.pocket-synth";

/** A new project's length: 64 bars of 4/4. */
const START_BEATS = 64 * 4;

/** A device of the library on a chain, at its own defaults. */
export function deviceAt(id: string, device: string): TrackDevice {
  const described = describeDevice(device);
  return {
    device,
    id,
    ...(described?.instrument ? { instrument: true } : {}),
    state: described?.defaults() ?? {},
  };
}

/** What a new project holds (ARR-009): two MIDI tracks with a synth, then two audio tracks, a reverb return and a delay return. */
export function newProject(): ArrangementData {
  return {
    bpm: 120,
    length: START_BEATS,
    // The loop waits on the first four bars, off, as the brace of a new arrangement does.
    loop: { end: 16, on: false, start: 0 },
    tracks: [
      {
        devices: [deviceAt("device-1", NEW_INSTRUMENT)],
        id: "track-1",
        kind: "midi",
        name: "1 MIDI",
      },
      {
        devices: [deviceAt("device-2", NEW_INSTRUMENT)],
        id: "track-2",
        kind: "midi",
        name: "2 MIDI",
      },
      { id: "track-3", kind: "audio", name: "3 Audio" },
      { id: "track-4", kind: "audio", name: "4 Audio" },
      {
        devices: [deviceAt("device-3", "audioui.reverb")],
        id: "return-1",
        kind: "return",
        name: "A Reverb",
      },
      {
        devices: [deviceAt("device-4", "audioui.delay")],
        id: "return-2",
        kind: "return",
        name: "B Delay",
      },
    ],
  };
}
