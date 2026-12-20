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
 * What a styled element draws on a transport as it connects, and how it takes it
 * off: the styled custom element (`audio-ui/transport/element.ts`) sets it on
 * the transport's class, `Root.look`.
 */
type Look = (
  root: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) => () => void;

/**
 * Wears the transport's look, if a styled element gave it one, once the modules
 * that import this one have run, and takes it off with `stop` when the
 * transport leaves.
 */
function wearLook(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  },
  stop?: () => void
) {
  let off: (() => void) | undefined;
  let gone = false;
  queueMicrotask(() => {
    if (!gone) {
      off = (el.constructor as { look?: Look }).look?.(el, instance);
    }
    // A look that moved the element has seen it leave already.
    if (gone) {
      off?.();
    }
  });
  return () => {
    gone = true;
    stop?.();
    off?.();
  };
}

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
      "automationArm",
      "beatsAt",
      "countdown",
      "countIn",
      "defaultLoop",
      "defaultPunch",
      "loop",
      "metronome",
      "metronomeBeats",
      "nameOf",
      "player",
      "punch",
      "recording",
      "recordWaiting",
      "secondsAt",
    ],
    render: (el, instance) => wearLook(el, instance),
    tag: "audio-ui-transport",
  },
  seek: {
    display: "contents",
    tag: "audio-ui-transport-seek",
    target: wrappedChild("input"),
  },
  time: { display: "block", tag: "audio-ui-transport-time" },
});
