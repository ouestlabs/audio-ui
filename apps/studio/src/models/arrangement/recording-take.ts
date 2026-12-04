import { UNIT_PROPERTY } from "@/components/audio-ui/timeline/core/layout";
import { attachTake } from "@/components/audio-ui/waveform/core/paint-take";
import { drawNotes, noteBars } from "@/models/arrangement/clip-content";
import type { Recording } from "@/models/recording";

/** The take being recorded over a lane, in the recording colour, over what it records over. */
export const RECORDING_TAKE_CLASS =
  "pointer-events-none absolute inset-y-0 z-10 bg-destructive/15 text-destructive";

/** What a take is drawn with over one lane: its sound or its notes. */
interface Drawn {
  box: HTMLElement;
  draw: () => void;
  kind: "audio" | "midi";
  stop: () => void;
}

/**
 * Draws the take being recorded over the lane of each track it goes into,
 * the same in every view: from where it starts to where it has come
 * (`data-recording-take`), a frame after more came, its sound drawn as it
 * comes by the waveform's take painter, or its notes as a MIDI clip's are,
 * one held growing until it is let go. The lanes are found by `data-track`
 * in `root`; a lane drawn again gets the take again. Returns how to stop.
 */
export function bindRecordingTake(
  root: HTMLElement,
  recording: Pick<Recording, "notes" | "subscribe" | "take">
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

  /** The take's box over a lane, a canvas in it. */
  const boxIn = (lane: HTMLElement) => {
    const box = document.createElement("div");
    box.className = RECORDING_TAKE_CLASS;
    box.setAttribute("aria-hidden", "true");
    box.setAttribute("data-recording-take", "");
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 size-full";
    box.append(canvas);
    lane.append(box);
    return { box, canvas };
  };

  /** The notes coming, drawn as a MIDI clip's, over the beats they have come. */
  const makeNotes = (lane: HTMLElement): Drawn => {
    const { box, canvas } = boxIn(lane);
    const draw = () => {
      const notes = recording.notes();
      const { height, width } = box.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      drawNotes(
        canvas,
        notes && notes.length > 0
          ? noteBars(
              notes.notes,
              [0, notes.length],
              width / notes.length,
              height
            )
          : []
      );
    };
    return { box, draw, kind: "midi", stop: () => undefined };
  };

  const make = (lane: HTMLElement): Drawn => {
    const { box, canvas } = boxIn(lane);
    const painter = attachTake(canvas, () => {
      const take = recording.take();
      return {
        levels: [-1, 1],
        range: take ? [take.at, take.at + take.length / take.rate] : [0, 0],
        recording: take,
        rows: (height) => [[0, 0, height]],
      };
    });
    return { box, draw: painter.draw, kind: "audio", stop: painter.destroy };
  };

  /** Each track drawn over: where its take starts, its beats so far, sound or notes. */
  const wantedOf = () => {
    const take = recording.take();
    const notes = recording.notes();
    const wanted = new Map<
      string,
      { at: number; beats: number; kind: Drawn["kind"] }
    >();
    if (take) {
      const beats = take.length / take.rate;
      for (const track of take.tracks) {
        wanted.set(track, { at: take.at, beats, kind: "audio" });
      }
    }
    if (notes) {
      for (const track of notes.tracks) {
        wanted.set(track, { at: notes.at, beats: notes.length, kind: "midi" });
      }
    }
    return wanted;
  };

  const paint = () => {
    frame = 0;
    const wanted = wantedOf();
    for (const [track, each] of drawn) {
      if (!(wanted.get(track)?.kind === each.kind && each.box.isConnected)) {
        drop(track);
      }
    }
    for (const [track, { at, beats, kind }] of wanted) {
      const lane = laneOf(track);
      if (!lane) {
        continue;
      }
      let each = drawn.get(track);
      if (each?.box.parentElement !== lane) {
        drop(track);
        each = kind === "midi" ? makeNotes(lane) : make(lane);
        drawn.set(track, each);
      }
      each.box.style.left = `calc(var(${UNIT_PROPERTY}) * ${at})`;
      each.box.style.width = `calc(var(${UNIT_PROPERTY}) * ${beats})`;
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
