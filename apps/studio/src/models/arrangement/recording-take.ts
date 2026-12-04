import { matchesShortcut } from "@ui-sdk/core";
import { UNIT_PROPERTY } from "@/components/audio-ui/timeline/core/layout";
import { attachTake } from "@/components/audio-ui/waveform/core/paint-take";
import { sayKeys } from "@/models/arrangement/gestures";
import type { Recording } from "@/models/recording";

/** The take being recorded over a lane, in the recording colour, over what it records over. */
export const RECORDING_TAKE_CLASS =
  "pointer-events-none absolute inset-y-0 z-10 bg-destructive/15 text-destructive";

/** F9 starts and stops recording, wherever the keys are in the arrangement. */
export const recordingShortcuts = { record: "F9" } as const;

/** What a take is drawn with over one lane. */
interface Drawn {
  box: HTMLElement;
  draw: () => void;
  stop: () => void;
}

/**
 * Draws the take being recorded over the lane of each track it goes into,
 * the same in every view: from where it starts to where it has come, its
 * sound drawn as it comes by the waveform's take painter (`data-recording-take`),
 * a frame after more came. The lanes are found by `data-track` in `root`; a
 * lane drawn again gets the take again. Returns how to stop.
 */
export function bindRecordingTake(
  root: HTMLElement,
  recording: Pick<Recording, "subscribe" | "take">
) {
  const drawn = new Map<string, Drawn>();
  let frame = 0;

  const laneOf = (track: string) =>
    root.querySelector<HTMLElement>(
      `[data-timeline-lane][data-track="${CSS.escape(track)}"]`
    );

  const drop = (track: string) => {
    const each = drawn.get(track);
    each?.stop();
    each?.box.remove();
    drawn.delete(track);
  };

  const make = (lane: HTMLElement): Drawn => {
    const box = document.createElement("div");
    box.className = RECORDING_TAKE_CLASS;
    box.setAttribute("aria-hidden", "true");
    box.setAttribute("data-recording-take", "");
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 size-full";
    box.append(canvas);
    lane.append(box);
    const painter = attachTake(canvas, () => {
      const take = recording.take();
      return {
        levels: [-1, 1],
        range: take ? [take.at, take.at + take.length / take.rate] : [0, 0],
        recording: take,
        rows: (height) => [[0, 0, height]],
      };
    });
    return { box, draw: painter.draw, stop: painter.destroy };
  };

  const paint = () => {
    frame = 0;
    const take = recording.take();
    const tracks = new Set(take?.tracks ?? []);
    for (const [track, each] of drawn) {
      if (!(tracks.has(track) && each.box.isConnected)) {
        drop(track);
      }
    }
    if (!take) {
      return;
    }
    for (const track of tracks) {
      const lane = laneOf(track);
      if (!lane) {
        continue;
      }
      let each = drawn.get(track);
      if (each?.box.parentElement !== lane) {
        drop(track);
        each = make(lane);
        drawn.set(track, each);
      }
      each.box.style.left = `calc(var(${UNIT_PROPERTY}) * ${take.at})`;
      each.box.style.width = `calc(var(${UNIT_PROPERTY}) * ${take.length / take.rate})`;
      each.draw();
    }
  };

  const paintSoon = () => {
    if (!frame) {
      frame = requestAnimationFrame(paint);
    }
  };
  const stop = recording.subscribe(paintSoon);
  paintSoon();
  return () => {
    stop();
    cancelAnimationFrame(frame);
    for (const track of [...drawn.keys()]) {
      drop(track);
    }
  };
}

/** Whether a key is for a field, which keeps its own keys. */
const inField = (target: EventTarget | null) =>
  target instanceof HTMLInputElement
    ? !["checkbox", "radio", "range", "button"].includes(target.type)
    : target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable);

/**
 * F9 starts and stops recording anywhere in the page `root` is in, a field
 * typed in keeping it, as the record button does; `root` says the key.
 * Returns how to stop.
 */
export function bindRecordKey(
  root: HTMLElement,
  recording: Pick<Recording, "record">
) {
  sayKeys(root, recordingShortcuts);
  const page = root.ownerDocument;
  const down = (event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      inField(event.target) ||
      !matchesShortcut(event, recordingShortcuts.record)
    ) {
      return;
    }
    event.preventDefault();
    recording.record({ reason: "keyboard", source: "keyboard" });
  };
  page.addEventListener("keydown", down);
  return () => page.removeEventListener("keydown", down);
}

/** Calls `then` when the recording starts, stops or writes a take: not for each block of the take, which `bindRecordingTake` draws. Returns how to stop. */
export function whenRecordingChanges(
  recording: Pick<Recording, "get" | "subscribe">,
  then: () => void
) {
  let held = recording.get();
  return recording.subscribe(() => {
    if (recording.get() !== held) {
      held = recording.get();
      then();
    }
  });
}
