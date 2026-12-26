import { describe, expect, it } from "bun:test";
import type { MidiInput, MidiMessage } from "@/engine/midi";
import type { NoteEvent } from "@/models/recording";
import { createDeviceNotes } from "@/registry/lib/input/note-input";

/** A page's MIDI devices, `names` of them connected. */
function devices(...names: string[]) {
  let inputs = names;
  let muted: string[] = [];
  const handlers = new Set<(message: MidiMessage) => void>();
  const listeners = new Set<() => void>();
  const midi = {
    getSnapshot: () => ({ inputs, muted }),
    listen: (handler: (message: MidiMessage) => void) => {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  } as unknown as MidiInput;
  const told = () => {
    for (const listener of listeners) {
      listener();
    }
  };
  return {
    connect: (...next: string[]) => {
      inputs = next;
      told();
    },
    listened: () => handlers.size + listeners.size,
    midi,
    mute: (...next: string[]) => {
      muted = next;
      told();
    },
    tell: (type: "noteoff" | "noteon", note: number) => {
      for (const handler of handlers) {
        handler({ channel: 0, note, type, velocity: 0.8 } as MidiMessage);
      }
    },
  };
}

/** What is heard of `page`'s keys, as "on 60". */
function listening(page: ReturnType<typeof devices>) {
  const heard: string[] = [];
  const stop = createDeviceNotes(page.midi).listen((event: NoteEvent) =>
    heard.push(`${event.on ? "on" : "off"} ${event.pitch}`)
  );
  return { heard, stop };
}

describe("createDeviceNotes", () => {
  it("tells each key pressed and let go", () => {
    const page = devices("Keys");
    const { heard } = listening(page);
    page.tell("noteon", 60);
    page.tell("noteoff", 60);
    expect(heard).toEqual(["on 60", "off 60"]);
  });

  it("lets go of the keys held on a device unplugged or switched off", () => {
    const page = devices("Keys", "Pads");
    const { heard } = listening(page);
    page.tell("noteon", 60);
    page.tell("noteon", 64);
    page.tell("noteoff", 64);
    page.connect("Pads");
    expect(heard).toEqual(["on 60", "on 64", "off 64", "off 60"]);
    page.tell("noteon", 36);
    page.mute("Pads");
    expect(heard.slice(4)).toEqual(["on 36", "off 36"]);
  });

  it("a device plugged in leaves the keys held", () => {
    const page = devices("Keys");
    const { heard } = listening(page);
    page.tell("noteon", 60);
    page.connect("Keys", "Pads");
    expect(heard).toEqual(["on 60"]);
  });

  it("stopped, it listens to nothing", () => {
    const page = devices("Keys");
    const { stop } = listening(page);
    stop();
    expect(page.listened()).toBe(0);
  });
});
