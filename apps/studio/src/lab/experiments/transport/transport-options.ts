import type {
  TransportLoop,
  TransportPrimitiveOptions,
  TransportPunch,
} from "@/components/audio-ui/transport/core";
import type { Meter } from "@/models/meter";
import { playerOfTransport, type Transport } from "@/models/transport";

type Details = { cancel: () => void; reason: string; source?: string };

/** The room of the tempo in a transport bar: narrow, its number and its unit stay and its label goes. */
export const TEMPO_CLASS =
  "w-44 shrink-0 @max-2xl/transport:w-32 @max-2xl/transport:[&_[data-slot=number-input-scrub-area]:first-child]:hidden";

/**
 * The Transport primitive's options over the models: the transport as its
 * player, positions named and timed by the meter, and the loop and the punch
 * held by the transport, which a press asks to change. The same in React, Vue
 * and the web; `held` reads the loop and the punch to show, on each draw.
 */
export function transportOptionsOf(
  transport: Transport,
  meter: Meter,
  length: number
) {
  const bpm = () => transport.tempo.get() as number;
  const origin = (details: Details) => ({
    reason: details.reason,
    source: details.source,
  });
  const options = {
    beatsAt: (seconds: number) => meter.beatAtSeconds(seconds, bpm()),
    nameOf: meter.nameOf,
    onLoopChange: (loop: TransportLoop | null, details: Details) => {
      const done = loop?.on
        ? transport.loop(loop.start, loop.end, origin(details))
        : transport.loop(false, undefined, origin(details));
      if (!done.ok) {
        details.cancel();
      }
    },
    onPunchChange: (punch: TransportPunch, details: Details) => {
      const held = transport.state().punch;
      for (const edge of ["in", "out"] as const) {
        if (punch[edge] !== held[edge]) {
          transport.punch(edge, punch[edge], origin(details));
        }
      }
    },
    player: playerOfTransport(transport, { length, meter }),
    secondsAt: (beats: number) => meter.secondsAt(beats, bpm()),
  } satisfies TransportPrimitiveOptions;
  return {
    held: () => {
      const { loop, punch } = transport.state();
      return { loop, punch };
    },
    options,
  };
}
