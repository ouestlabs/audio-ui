import { sectionsOf } from "@/registry/primitives/timeline/meter";
import type { Meter } from "../meter";
import { clicksBefore } from "../player/playback";
import { type Recording, waitsToBegin } from "../recording";
import { playerOfTransport, type Transport } from "../transport";

type Details = { cancel: () => void; reason: string; source?: string };

/** The loop the bar shows: where it runs, in beats, and whether it does. */
interface BarLoop {
  end: number;
  on: boolean;
  start: number;
}

/**
 * The Transport primitive's options over the models: the transport as its
 * player, positions named and timed by the meter, and the loop and the punch
 * held by the transport, which a press asks to change, its metronome, its
 * count-in and its automation arm, the count going on in the position; the arrangement's length is
 * the meter's. With a `recording`, the record button starts and stops it. The
 * same in React, Vue and the web; `held` reads the loop, the punch, the
 * metronome, the count-in, the automation arm, whether it records and
 * whether the recording waits to begin, to show on each draw.
 */
export function transportOptionsOf(
  transport: Transport,
  meter: Meter,
  recording?: Pick<Recording, "get" | "record" | "stop">
) {
  const bpm = () => transport.tempo.get() as number;
  const origin = (details: Details) => ({
    reason: details.reason,
    source: details.source,
  });
  const options = {
    beatsAt: (seconds: number) => meter.beatAtSeconds(seconds, bpm()),
    // The count-in a recording waits for, its beats left in the position.
    countdown: transport.countdown,
    // The metronome's needle swings on its clicks: the eighths in 6/8.
    metronomeBeats: (beats: number) => {
      const { signatures } = meter.get();
      const first = signatures[0] ?? { beatUnit: 4, beatsPerBar: 4 };
      return clicksBefore(sectionsOf(first, signatures), beats);
    },
    nameOf: meter.nameOf,
    onAutomationArmChange: (on: boolean, details: Details) => {
      if (!transport.automationArm(on, origin(details)).ok) {
        details.cancel();
      }
    },
    onCountInChange: (on: boolean, details: Details) => {
      if (!transport.countIn(on, origin(details)).ok) {
        details.cancel();
      }
    },
    onLoopChange: (loop: BarLoop | null, details: Details) => {
      const done = loop?.on
        ? transport.loop(loop.start, loop.end, origin(details))
        : transport.loop(false, undefined, origin(details));
      if (!done.ok) {
        details.cancel();
      }
    },
    onMetronomeChange: (on: boolean, details: Details) => {
      if (!transport.metronome(on, origin(details)).ok) {
        details.cancel();
      }
    },
    onPunchChange: (punch: { in: boolean; out: boolean }, details: Details) => {
      const held = transport.state().punch;
      for (const edge of ["in", "out"] as const) {
        if (punch[edge] !== held[edge]) {
          transport.punch(edge, punch[edge], origin(details));
        }
      }
    },
    onRecordingChange: (on: boolean, details: Details) => {
      const done = on
        ? recording?.record(origin(details))
        : recording?.stop(origin(details));
      if (!done?.ok) {
        details.cancel();
      }
    },
    player: playerOfTransport(transport, { length: meter.length, meter }),
    secondsAt: (beats: number) => meter.secondsAt(beats, bpm()),
    // A transport that goes back to its start marker stops, and does not pause.
    stops: transport.returns === true,
  };
  return {
    held: () => {
      const { automationArm, countIn, loop, metronome, punch } =
        transport.state();
      return {
        automationArm,
        countIn: countIn.on,
        loop,
        metronome,
        punch,
        recording: recording?.get().recording ?? false,
        // Asked and not begun: its input starting, its count-in, the punch in.
        recordWaiting: waitsToBegin(recording?.get().phase ?? "idle"),
      };
    },
    options,
  };
}
