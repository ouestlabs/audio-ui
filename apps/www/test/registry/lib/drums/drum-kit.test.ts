import { describe, expect, test } from "bun:test";
import { drumSynthDevice } from "@/registry/bases/shared/devices/drum-synth/device";
import {
  DRUM_KIT_PADS,
  DRUM_NOTES,
  drumKit,
} from "@/registry/lib/drums/drum-kit";

describe("drumKit", () => {
  test("a pad per note, each a Drum Synth at the head of its chain", () => {
    const kit = drumKit();
    const notes = kit.chains.map((chain) => chain.pad?.note);
    expect(new Set(notes).size).toBe(DRUM_KIT_PADS.length);
    expect(notes).toContain(DRUM_NOTES.kick);
    for (const chain of kit.chains) {
      expect(chain.devices[0]).toMatchObject({
        device: drumSynthDevice.id,
        instrument: true,
      });
    }
  });

  test("the snare and the clap play in a room, and the hats choke each other", () => {
    const kit = drumKit();
    const pad = (note: number) =>
      kit.chains.find((chain) => chain.pad?.note === note);
    expect(pad(DRUM_NOTES.snare)?.devices[1]?.device).toBe("audioui.reverb");
    expect(pad(DRUM_NOTES.clap)?.devices[1]?.device).toBe("audioui.reverb");
    expect(pad(DRUM_NOTES.kick)?.devices).toHaveLength(1);
    expect(pad(DRUM_NOTES.hat)?.pad?.choke).toBe(1);
    expect(pad(DRUM_NOTES.openHat)?.pad?.choke).toBe(1);
  });
});

test("the kit sits as it is heard from in front: kick, snare and clap in the middle, hats left, crash right", () => {
  const kit = drumKit();
  const pan = (note: number) =>
    kit.chains.find((chain) => chain.pad?.note === note)?.mix?.pan ?? 0;
  expect([
    pan(DRUM_NOTES.kick),
    pan(DRUM_NOTES.snare),
    pan(DRUM_NOTES.clap),
  ]).toEqual([0, 0, 0]);
  expect(pan(DRUM_NOTES.hat)).toBeLessThan(0);
  expect(pan(DRUM_NOTES.openHat)).toBe(pan(DRUM_NOTES.hat));
  expect(pan(DRUM_NOTES.crash)).toBeGreaterThan(0);
});
