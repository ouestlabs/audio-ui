import { describe, expect, it } from "bun:test";
import {
  createMidiInput,
  type MidiInput,
  type MidiMessage,
} from "@/lib/engine/midi";
import { createParameter } from "@/models/parameter";
import { createTrigger, type TriggerEvent } from "@/models/trigger";
import { bindMidiKeys } from "@/models/trigger/midi-keys";

/** A MIDI input whose messages the test sends. */
function fakeMidi() {
  const handlers = new Set<(message: MidiMessage) => void>();
  const midi = {
    listen: (handler: (message: MidiMessage) => void) => {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
  } as unknown as MidiInput;
  const send = (message: MidiMessage) => {
    for (const handler of handlers) {
      handler(message);
    }
  };
  return { handlers, midi, send };
}

/** The keys and Hold a MIDI device plays. */
function played() {
  const trigger = createTrigger({
    id: "keys",
    kind: "notes",
    label: "Keys",
    max: 84,
    min: 36,
  });
  const hold = createParameter({
    default: false,
    id: "hold",
    kind: "toggle",
    label: "Hold",
  });
  const events: TriggerEvent[] = [];
  trigger.onNote((event) => events.push(event));
  return { events, hold, trigger };
}

function bound() {
  const { events, hold, trigger } = played();
  const { handlers, midi, send } = fakeMidi();
  const stop = bindMidiKeys(midi, { hold, trigger });
  return { events, handlers, hold, send, stop, trigger };
}

/** The page's MIDI with the devices named `names`, whose bytes the test sends, and how to plug one more. */
function fakeDevices(...names: string[]) {
  const inputs = new Map(
    names.map((name) => [
      name,
      {
        name,
        onmidimessage: null as ((event: { data: Uint8Array }) => void) | null,
      },
    ])
  );
  const access = { inputs, onstatechange: null as (() => void) | null };
  Object.defineProperty(navigator, "requestMIDIAccess", {
    configurable: true,
    value: () => Promise.resolve(access),
  });
  return {
    plug: (name: string) => {
      inputs.set(name, { name, onmidimessage: null });
      access.onstatechange?.();
    },
    remove: () => {
      Reflect.deleteProperty(navigator, "requestMIDIAccess");
    },
    send: (name: string, ...bytes: number[]) => {
      inputs.get(name)?.onmidimessage?.({ data: new Uint8Array(bytes) });
    },
  };
}

const on = (note: number, velocity = 0.5): MidiMessage => ({
  channel: 0,
  note,
  type: "noteon",
  velocity,
});
const off = (note: number): MidiMessage => ({
  channel: 0,
  note,
  type: "noteoff",
  velocity: 0,
});
const pedal = (value: number): MidiMessage => ({
  channel: 0,
  controller: 64,
  type: "controlchange",
  value,
});

describe("a MIDI device playing the keys", () => {
  it("strikes and lets go of a key with its velocity, from the source midi", () => {
    const { events, send, trigger } = bound();
    send(on(60, 0.5));
    expect(trigger.held()).toStrictEqual([{ target: 60, velocity: 0.5 }]);
    send(off(60));
    expect(trigger.held()).toStrictEqual([]);
    expect(events.map((event) => [event.type, event.source])).toStrictEqual([
      ["on", "midi"],
      ["off", "midi"],
    ]);
  });

  it("presses and lets go of Hold with the sustain pedal", () => {
    const { hold, send } = bound();
    send(pedal(1));
    expect(hold.get()).toBe(true);
    send(pedal(0));
    expect(hold.get()).toBe(false);
  });

  it("strikes a pad by its note, with no Hold for its pedal", () => {
    const trigger = createTrigger({
      id: "kit",
      kind: "pads",
      label: "Kit",
      pads: [{ id: "snare", label: "Snare", note: 38 }],
    });
    const { midi, send } = fakeMidi();
    const stop = bindMidiKeys(midi, { trigger });
    send(on(38, 0.9));
    send(pedal(1));
    expect(trigger.held()).toStrictEqual([{ target: "snare", velocity: 0.9 }]);
    stop();
    expect(trigger.held()).toStrictEqual([]);
  });

  it("leaves silent a note the keys have not, and its note off", () => {
    const { events, send } = bound();
    send(on(100));
    send(off(100));
    expect(events).toStrictEqual([]);
  });

  it("plays from the device it is given only, the others switched off, one plugged later too, and on again once it stops", async () => {
    const devices = fakeDevices("Keys", "Pads");
    try {
      const midi = createMidiInput();
      await midi.connect();
      const { hold, trigger } = played();
      const stop = bindMidiKeys(midi, { device: "Keys", hold, trigger });
      devices.send("Pads", 0x90, 60, 100);
      expect(trigger.held()).toStrictEqual([]);
      devices.send("Keys", 0x90, 62, 127);
      expect(trigger.held()).toStrictEqual([{ target: 62, velocity: 1 }]);
      devices.plug("Drums");
      expect(midi.getSnapshot().muted).toStrictEqual(["Pads", "Drums"]);
      stop();
      expect(midi.getSnapshot().muted).toStrictEqual([]);
      expect(trigger.held()).toStrictEqual([]);
    } finally {
      devices.remove();
    }
  });

  it("stops listening, letting go of the notes the device holds", () => {
    const { handlers, send, stop, trigger } = bound();
    send(on(64));
    stop();
    expect(trigger.held()).toStrictEqual([]);
    expect(handlers.size).toBe(0);
  });
});
