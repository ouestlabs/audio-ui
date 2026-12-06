import { describe, expect, it } from "bun:test";
import type { MidiInput, MidiMessage } from "@/lib/engine/midi";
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

function bound() {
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
  const { handlers, midi, send } = fakeMidi();
  const stop = bindMidiKeys(midi, { hold, trigger });
  return { events, handlers, hold, send, stop, trigger };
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

  it("leaves silent a note the keys have not, and its note off", () => {
    const { events, send } = bound();
    send(on(100));
    send(off(100));
    expect(events).toStrictEqual([]);
  });

  it("stops listening, letting go of the notes the device holds", () => {
    const { handlers, send, stop, trigger } = bound();
    send(on(64));
    stop();
    expect(trigger.held()).toStrictEqual([]);
    expect(handlers.size).toBe(0);
  });
});
