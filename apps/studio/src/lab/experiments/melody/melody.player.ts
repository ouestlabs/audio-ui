import { createArrangementPlayer } from "@/lab/experiments/arrangement/arrangement-player";
import type { Meter } from "@/models/meter";
import type { NoteEvent } from "@/models/recording";
import type { Sequence } from "@/models/sequence";
import { notesIn } from "@/models/sources/played";
import type { Track } from "@/models/tracks";
import type { Transport } from "@/models/transport";

/** The melody's one track, as the arrangement's player hears a MIDI track. */
const TRACK: Track = { id: "melody", kind: "midi", name: "Melody" };

const unchanging = () => () => undefined;

/**
 * What the melody is heard through: the arrangement's player, given the
 * melody as one MIDI track holding one clip as long as its meter, so its notes
 * play through the electric piano on the audio clock as the transport plays,
 * round the loop, with the metronome's clicks and the count-in's. A key
 * played live is heard through the same instrument (`play`). The page's audio
 * starts at the first key played or the first play. Returns how to play a key
 * and how to stop.
 */
export function createMelodyPlayer({
  meter,
  notes,
  transport,
}: {
  meter: Meter;
  notes: Sequence;
  transport: Transport;
}) {
  const clip = () => ({
    id: "melody-clip",
    lane: TRACK.id,
    length: meter.length(),
    source: notes.id,
    start: 0,
  });
  const player = createArrangementPlayer({
    automation: {
      held: () => undefined,
      points: () => [],
      subscribe: unchanging,
    },
    meter,
    sequence: { get: () => [clip()], subscribe: meter.subscribe },
    sources: {
      notesOf: () =>
        notesIn(notes.get(), {
          at: 0,
          length: meter.length(),
          offset: 0,
          reversed: false,
          source: notes.id,
        }),
      source: () => undefined,
      subscribe: notes.subscribe,
    },
    tracks: {
      get: () => [TRACK],
      heard: () => true,
      parameters: () => [],
      subscribe: unchanging,
    },
    transport,
  });
  return {
    dispose: player.dispose,
    play: (event: NoteEvent) => player.monitor([TRACK.id], event),
  };
}
