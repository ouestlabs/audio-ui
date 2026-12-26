import type { MidiInput } from "@/lib/engine/midi";
import type { NoteEvent, NoteInput } from "@/lib/models/recording";
import { playsNotes } from "@/lib/models/sources";
import type { Tracks } from "@/lib/models/tracks";
import type { Transport } from "@/lib/models/transport";

/** Notes as they come, to whoever listens: the page's MIDI devices, or notes made in code. */
export interface NoteSource {
  /** Hears each key pressed and let go. Returns how to stop listening. */
  listen: (note: (event: NoteEvent) => void) => () => void;
  /** Gets it ready, refused with why it cannot be: the browser asks for the devices first. */
  open: () => Promise<void>;
}

/** How often the notes made in code look where the transport is, in milliseconds. */
const EVERY = 20;
/** What they play: an arpeggio, a note a beat, the first of four louder. */
const ARPEGGIO = [60, 64, 67, 72] as const;

/**
 * Notes made in code, as a person would play them: while the transport plays,
 * a note of an arpeggio on each of its beats, held half a beat. What the bench
 * records and hears with no MIDI device. It plays only while it is listened to.
 */
export function createCodeNotes(
  transport: Pick<Transport, "beat" | "state">
): NoteSource {
  const heard = new Set<(event: NoteEvent) => void>();
  let timer: ReturnType<typeof setInterval> | undefined;
  let beat: number | undefined;
  let held: number | undefined;
  const tell = (event: NoteEvent) => {
    for (const note of heard) {
      note(event);
    }
  };
  const letGo = () => {
    if (held !== undefined) {
      tell({ on: false, pitch: held, velocity: 0 });
      held = undefined;
    }
  };
  const tick = () => {
    if (!transport.state().playing) {
      letGo();
      beat = undefined;
      return;
    }
    const now = transport.beat();
    const at = Math.floor(now);
    if (at !== beat) {
      letGo();
      beat = at;
      held = ARPEGGIO[at % ARPEGGIO.length];
      tell({ on: true, pitch: held, velocity: at % 4 === 0 ? 0.9 : 0.7 });
    } else if (now - at >= 0.5) {
      letGo();
    }
  };
  return {
    listen: (note) => {
      heard.add(note);
      timer ??= setInterval(tick, EVERY);
      return () => {
        heard.delete(note);
        if (heard.size === 0) {
          clearInterval(timer);
          timer = undefined;
          held = undefined;
          beat = undefined;
        }
      };
    },
    open: () => Promise.resolve(),
  };
}

/** The devices a MIDI input hears: those connected and not switched off. */
const heardOn = (midi: MidiInput) => {
  const { inputs, muted } = midi.getSnapshot();
  return inputs.filter((name) => !muted.includes(name));
};

/** The page's MIDI devices through the registry's MIDI input: each key pressed or let go on any of them. A device unplugged or switched off tells no more of its keys: those held are let go. */
export function createDeviceNotes(midi: MidiInput): NoteSource {
  return {
    listen: (note) => {
      const held = new Set<number>();
      const letGo = (pitch: number) => {
        held.delete(pitch);
        note({ on: false, pitch, velocity: 0 });
      };
      let heard = heardOn(midi);
      const stops = [
        midi.listen((message) => {
          if (message.type === "noteon") {
            held.add(message.note);
            note({ on: true, pitch: message.note, velocity: message.velocity });
          } else if (message.type === "noteoff") {
            letGo(message.note);
          }
        }),
        midi.subscribe(() => {
          const now = heardOn(midi);
          if (heard.some((name) => !now.includes(name))) {
            for (const pitch of held) {
              letGo(pitch);
            }
          }
          heard = now;
        }),
      ];
      return () => {
        for (const stop of stops) {
          stop();
        }
      };
    },
    open: async () => {
      if (!midi.getSnapshot().connected) {
        await midi.connect();
      }
      const { connected, error } = midi.getSnapshot();
      if (!connected) {
        throw new Error(error ?? "No MIDI device found.");
      }
    },
  };
}

/** What a recording takes its notes from: the source `chosen` gives when it starts. */
export function noteInputOf(chosen: () => NoteSource): NoteInput {
  return {
    start: async () => {
      const source = chosen();
      await source.open();
      let stop: (() => void) | undefined;
      return {
        listen: (note) => {
          stop?.();
          stop = source.listen(note);
        },
        stop: () => stop?.(),
      };
    },
  };
}

/**
 * Plays the notes of `source` on the armed MIDI tracks, recording or not, as
 * an instrument is heard while it is played: listened to while a MIDI track
 * is armed, the source got ready when one is (a refusal heard nothing).
 * Returns how to stop.
 */
export function bindMonitor({
  monitor,
  source,
  tracks,
}: {
  monitor: (tracks: readonly string[], event: NoteEvent) => void;
  source: NoteSource;
  tracks: Pick<Tracks, "get" | "subscribe">;
}) {
  const armed = () =>
    tracks
      .get()
      .filter((track) => track.armed && playsNotes(track.kind))
      .map((track) => track.id);
  let stop: (() => void) | undefined;
  // The keys held, let go when it stops listening, so none rings on.
  const held = new Set<number>();
  const follow = () => {
    const wanted = armed().length > 0;
    if (wanted === (stop !== undefined)) {
      return;
    }
    if (wanted) {
      source.open().catch(() => undefined);
      stop = source.listen((event) => {
        if (event.on) {
          held.add(event.pitch);
        } else {
          held.delete(event.pitch);
        }
        monitor(armed(), event);
      });
      return;
    }
    stop?.();
    stop = undefined;
    for (const pitch of held) {
      monitor([], { on: false, pitch, velocity: 0 });
    }
    held.clear();
  };
  follow();
  const unsubscribe = tracks.subscribe(follow);
  return () => {
    unsubscribe();
    stop?.();
    for (const pitch of held) {
      monitor([], { on: false, pitch, velocity: 0 });
    }
  };
}