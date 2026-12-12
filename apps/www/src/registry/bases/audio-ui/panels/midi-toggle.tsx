import { midi as midiGlyph } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import { type ComponentProps, useSyncExternalStore } from "react";
import { Toggle } from "@/components/ui/toggle";
import type { MidiInput } from "@/engine/midi";

/**
 * Whether the page listens to its MIDI devices, every one at once, on a
 * toggle: connect the input while `listening` is on (the browser asks for the
 * devices the first time). Its title names the devices heard, or why none
 * is; where the browser has no Web MIDI it is disabled and says so. What it
 * listens to is the caller's, so the toggle can move, into a popover and
 * back, without letting go of the devices.
 */
export function MidiToggle({
  listening,
  midi,
  onListeningChange,
  ...props
}: Omit<
  ComponentProps<typeof Toggle>,
  "children" | "onPressedChange" | "pressed"
> & {
  listening: boolean;
  midi: MidiInput;
  onListeningChange: (listening: boolean) => void;
}) {
  const state = useSyncExternalStore(
    midi.subscribe,
    midi.getSnapshot,
    midi.getServerSnapshot
  );
  let title: string | undefined;
  if (!state.supported) {
    title = "This browser has no Web MIDI.";
  } else if (listening) {
    title = state.inputs.join(", ") || state.error || undefined;
  }
  return (
    <Toggle
      className="shrink-0"
      disabled={!state.supported}
      onPressedChange={onListeningChange}
      pressed={listening && state.supported}
      title={title}
      variant="outline"
      {...props}
    >
      <GlyphIcon glyph={midiGlyph} />
      MIDI
    </Toggle>
  );
}
