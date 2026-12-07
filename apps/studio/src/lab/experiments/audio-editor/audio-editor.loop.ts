import type { TransportLoop } from "@/components/audio-ui/transport/core";

/** The tempo the loop's beats are counted at: the sample's own tempo is not known, so a steady 120. */
export const TEMPO = 120;

/** Beats as seconds, at the tempo. */
export const secondsOf = (beats: number) => (beats * 60) / TEMPO;

/** Seconds as beats, at the tempo. */
export const beatsOf = (seconds: number) => (seconds * TEMPO) / 60;

/** The loop to start from: beats 4 to 8, off. */
export const FIRST_LOOP: TransportLoop = { end: 8, on: false, start: 4 };

/** The loop the transport bar and the waveform's region both show, held once: a change to either is the other's. */
export interface LoopStore {
  get: () => TransportLoop;
  set: (next: TransportLoop) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createLoopStore(first: TransportLoop = FIRST_LOOP): LoopStore {
  let loop = first;
  const listeners = new Set<() => void>();
  return {
    get: () => loop,
    set: (next) => {
      loop = next;
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
