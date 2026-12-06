import type { MidiInput } from "@/lib/engine/midi";
import type { Parameter } from "@/models/parameter";
import type { Trigger } from "@/models/trigger";

/** The controller a sustain pedal sends. */
const SUSTAIN_PEDAL = 64;

/**
 * Plays `trigger` from the page's MIDI devices: a note on strikes its key
 * with its velocity and a note off lets it go, each with the source
 * `"midi"`; the sustain pedal (controller 64) presses and lets go of the
 * toggle `hold`. A note the trigger has no key for stays silent. Returns how
 * to stop, letting go of the notes the devices hold.
 */
export function bindMidiKeys(
  midi: MidiInput,
  { hold, trigger }: { hold: Parameter; trigger: Trigger }
): () => void {
  const origin = { reason: "midi", source: "midi" } as const;
  const held = new Set<number>();
  const stop = midi.listen((message) => {
    if (message.type === "noteon") {
      if (trigger.press(message.note, message.velocity, origin).ok) {
        held.add(message.note);
      }
    } else if (message.type === "noteoff") {
      if (held.delete(message.note)) {
        trigger.release(message.note, origin);
      }
    } else if (
      message.type === "controlchange" &&
      message.controller === SUSTAIN_PEDAL
    ) {
      hold.set(message.value >= 0.5, origin);
    }
  });
  return () => {
    stop();
    for (const note of held) {
      trigger.release(note, origin);
    }
    held.clear();
  };
}
