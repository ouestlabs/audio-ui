import { createParts, wrappedButton, wrappedChild } from "@ui-sdk/web";
import { transport } from "@/primitives/transport";

const jsonAttribute = (value: string | null) =>
  value ? JSON.parse(value) : undefined;

/** A button part: its tag wraps the `<button>` the page writes in it. */
const button = (tag: string) => ({
  display: "contents" as const,
  tag,
  target: wrappedButton,
});

/**
 * The whole web adapter of the transport: a tag for each part, and how
 * attributes read. The player, and the functions that count the time
 * through an app's own meter, are properties.
 */
export const parts = createParts(transport, {
  "automation-arm": button("audio-ui-transport-automation-arm"),
  "count-in": button("audio-ui-transport-count-in"),
  loop: button("audio-ui-transport-loop"),
  metronome: button("audio-ui-transport-metronome"),
  play: button("audio-ui-transport-play"),
  position: { display: "block", tag: "audio-ui-transport-position" },
  "punch-in": button("audio-ui-transport-punch-in"),
  "punch-out": button("audio-ui-transport-punch-out"),
  record: button("audio-ui-transport-record"),
  rewind: button("audio-ui-transport-rewind"),
  root: {
    display: "block",
    events: {
      onAutomationArmChange: "automationarmchange",
      onCountInChange: "countinchange",
      onLoopChange: "loopchange",
      onMetronomeChange: "metronomechange",
      onPunchChange: "punchchange",
      onRecordingChange: "recordingchange",
    },
    kinds: {
      defaultLoop: jsonAttribute,
      defaultPunch: jsonAttribute,
      loop: jsonAttribute,
      punch: jsonAttribute,
    },
    properties: [
      "beatsAt",
      "countdown",
      "defaultLoop",
      "defaultPunch",
      "loop",
      "metronomeBeats",
      "nameOf",
      "player",
      "punch",
      "secondsAt",
    ],
    tag: "audio-ui-transport",
  },
  seek: {
    display: "contents",
    tag: "audio-ui-transport-seek",
    target: wrappedChild("input"),
  },
  time: { display: "block", tag: "audio-ui-transport-time" },
});
