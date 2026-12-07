import { describe, expect, it } from "bun:test";
import {
  bindMonitor,
  createCodeNotes,
  createDeviceNotes,
  noteInputOf,
} from "@/lab/experiments/arrangement/note-input";
import type { MidiInput, MidiMessage } from "@/lib/engine/midi";
import type { NoteEvent } from "@/models/recording";
import type { Track } from "@/models/tracks";

const ticks = (milliseconds = 60) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

/** A transport the test moves: where it is and whether it plays. */
function fakeTransport() {
  let beat = 0;
  let playing = true;
  return {
    move: (to: number, plays = true) => {
      beat = to;
      playing = plays;
    },
    transport: {
      beat: () => beat,
      state: () => ({ playing }) as never,
    },
  };
}

/** Tracks the test arms. */
function fakeTracks(initial: Partial<Track>[]) {
  let tracks = initial as Track[];
  const listeners = new Set<() => void>();
  return {
    arm: (id: string, armed: boolean) => {
      tracks = tracks.map((track) =>
        track.id === id ? { ...track, armed } : track
      );
      for (const listener of listeners) {
        listener();
      }
    },
    tracks: {
      get: () => tracks,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    } as never,
  };
}

describe("notes made in code", () => {
  it("play a note of the arpeggio on each beat while the transport plays, held half a beat, and only while heard", async () => {
    const { move, transport } = fakeTransport();
    const notes = createCodeNotes(transport);
    const heard: NoteEvent[] = [];
    const stop = notes.listen((event) => heard.push(event));
    await ticks();
    expect(heard).toEqual([{ on: true, pitch: 60, velocity: 0.9 }]);
    move(0.6);
    await ticks();
    move(1.1);
    await ticks();
    expect(heard.slice(1)).toEqual([
      { on: false, pitch: 60, velocity: 0 },
      { on: true, pitch: 64, velocity: 0.7 },
    ]);
    // Stopped, the key held is let go.
    move(1.2, false);
    await ticks();
    expect(heard.at(-1)).toEqual({ on: false, pitch: 64, velocity: 0 });
    stop();
    move(2);
    await ticks();
    expect(heard).toHaveLength(4);
  });
});

describe("the MIDI devices", () => {
  it("give their keys pressed and let go, and refuse to open with no device, saying why", async () => {
    let handler: ((message: MidiMessage) => void) | undefined;
    let connected = false as boolean;
    const midi = {
      connect: () => Promise.resolve(),
      getSnapshot: () =>
        connected
          ? { connected, error: null }
          : { connected, error: "No MIDI device found." },
      listen: (each: (message: MidiMessage) => void) => {
        handler = each;
        return () => {
          handler = undefined;
        };
      },
    } as unknown as MidiInput;
    const notes = createDeviceNotes(midi);
    expect(notes.open()).rejects.toThrow("No MIDI device found.");
    const input = noteInputOf(() => notes);
    expect(input.start()).rejects.toThrow("No MIDI device found.");
    connected = true;
    const stream = await input.start();
    const heard: NoteEvent[] = [];
    stream.listen((event) => heard.push(event));
    handler?.({ channel: 0, note: 62, type: "noteon", velocity: 0.5 });
    handler?.({ channel: 0, controller: 64, type: "controlchange", value: 1 });
    handler?.({ channel: 0, note: 62, type: "noteoff", velocity: 0 });
    expect(heard).toEqual([
      { on: true, pitch: 62, velocity: 0.5 },
      { on: false, pitch: 62, velocity: 0 },
    ]);
    stream.stop();
    expect(handler).toBeUndefined();
  });
});

describe("monitoring", () => {
  it("plays the notes on the armed MIDI tracks while one is armed, a key held let go when none is", () => {
    let tell: ((event: NoteEvent) => void) | undefined;
    let opened = 0;
    const source = {
      listen: (note: (event: NoteEvent) => void) => {
        tell = note;
        return () => {
          tell = undefined;
        };
      },
      open: () => {
        opened += 1;
        return Promise.resolve();
      },
    };
    const { arm, tracks } = fakeTracks([
      { armed: true, id: "drums" },
      { armed: false, id: "keys", kind: "midi" },
    ]);
    const played: [readonly string[], NoteEvent][] = [];
    const stop = bindMonitor({
      monitor: (into, event) => played.push([into, event]),
      source,
      tracks,
    });
    // An armed audio track hears no notes.
    expect(tell).toBeUndefined();
    arm("keys", true);
    expect(opened).toBe(1);
    tell?.({ on: true, pitch: 60, velocity: 0.8 });
    expect(played).toEqual([
      [["keys"], { on: true, pitch: 60, velocity: 0.8 }],
    ]);
    arm("keys", false);
    expect(tell).toBeUndefined();
    expect(played.at(-1)).toEqual([[], { on: false, pitch: 60, velocity: 0 }]);
    stop();
  });
});
