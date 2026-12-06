import type { MidiInput } from "@/lib/engine/midi";
import type { Parameter } from "@/models/parameter";
import type { Trigger } from "@/models/trigger";

/** The controller a sustain pedal sends. */
const SUSTAIN_PEDAL = 64;

/**
 * Plays `trigger` from the page's MIDI devices: a note on strikes its key
 * with its velocity and a note off lets it go, each with the source
 * `"midi"`; the sustain pedal (controller 64) presses and lets go of the
 * toggle `hold`, if there is one. A note the trigger has no key or pad for
 * stays silent. Given a `device`, only the device of that name plays: the
 * others are switched off, those plugged later too. Returns how to stop,
 * letting go of the notes the devices hold and switching the others on again.
 */
export function bindMidiKeys(
  midi: MidiInput,
  {
    device,
    hold,
    trigger,
  }: { device?: string; hold?: Parameter; trigger: Trigger }
): () => void {
  const origin = { reason: "midi", source: "midi" } as const;
  const held = new Set<number>();
  // The devices this switched off, to switch on again.
  const others = new Set<string>();
  const solo = () => {
    for (const name of midi.getSnapshot().inputs) {
      if (name !== device && !others.has(name)) {
        others.add(name);
        midi.setInputEnabled(name, false);
      }
    }
  };
  if (device !== undefined) {
    midi.setInputEnabled(device, true);
    solo();
  }
  const unsolo = device === undefined ? undefined : midi.subscribe(solo);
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
      hold?.set(message.value >= 0.5, origin);
    }
  });
  return () => {
    stop();
    unsolo?.();
    for (const name of others) {
      midi.setInputEnabled(name, true);
    }
    for (const note of held) {
      trigger.release(note, origin);
    }
    held.clear();
  };
}
