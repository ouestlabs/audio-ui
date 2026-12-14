import { describe, expect, it } from "bun:test";
import { createMeter } from "../meter";
import { createSequence } from "../sequence";
import { createTracks, lanesFor } from "../tracks";
import { createAutomation } from ".";
import { createPlayed } from "./played";

/** A track with a line on its volume, from -20 to 0 dB over 8 beats, and where the transport is. */
function song() {
  const meter = createMeter({ length: 32 });
  const initial = [{ id: "keys", name: "Keys" }];
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: lanesFor(initial),
      length: 32,
      step: 1,
    },
    { places: meter }
  );
  const points = createSequence(
    { id: "a", kind: "points", label: "A", length: 32, step: 1 },
    { places: meter }
  );
  const tracks = createTracks({
    automation: points,
    initial,
    parameters: [
      { default: 0, id: "volume", label: "Volume", max: 6, min: -70 },
      { default: 0, id: "pan", label: "Pan", max: 50, min: -50 },
    ],
    sequence,
  });
  const automation = createAutomation({
    places: meter,
    sequence: points,
    tracks,
  });
  points.edit(
    [
      { start: 0, value: -20 },
      { start: 8, value: 0 },
    ].map((point) => ({
      item: { lane: "keys/volume", length: 0, ...point },
      type: "add" as const,
    }))
  );
  let at = 0;
  const heard = new Set<() => void>();
  const position = {
    getSnapshot: () => at,
    subscribe: (listener: () => void) => {
      heard.add(listener);
      return () => heard.delete(listener);
    },
  };
  return {
    automation,
    followed: () => heard.size,
    go: (beat: number) => {
      at = beat;
      for (const listener of heard) {
        listener();
      }
    },
    played: createPlayed({ automation, position, tracks }),
    tracks,
  };
}

describe("what the automation plays (AUT-006)", () => {
  it("is where each line stands, and nothing for what nothing moves", () => {
    const { go, played } = song();
    go(4);
    expect(played.get("keys", "volume")).toBe(-10);
    expect(played.get("keys", "pan")).toBeUndefined();
    expect(played.get("nobody", "volume")).toBeUndefined();
  });

  it("tells each change as the position moves, and nothing while it stays", () => {
    const { go, played } = song();
    let told = 0;
    const stop = played.subscribe(() => {
      told += 1;
    });
    go(4);
    expect(told).toBe(1);
    expect(played.get("keys", "volume")).toBe(-10);
    go(4);
    expect(told).toBe(1);
    // Past the last point, the line is flat.
    go(8);
    go(12);
    expect(told).toBe(2);
    stop();
  });

  it("gives what is played by hand, until the line is back", () => {
    const { automation, go, played, tracks } = song();
    const stops = [automation.follow(), played.subscribe(() => undefined)];
    go(4);
    tracks.setValue("keys", "volume", -3, { source: "mouse" });
    expect(played.get("keys", "volume")).toBe(-3);
    go(6);
    expect(played.get("keys", "volume")).toBe(-3);
    automation.reenable("keys/volume");
    expect(played.get("keys", "volume")).toBe(-5);
    for (const stop of stops) {
      stop();
    }
  });

  it("reads the position only while something listens", () => {
    const { followed, played } = song();
    const stops = [1, 2].map(() => played.subscribe(() => undefined));
    expect(followed()).toBe(1);
    for (const stop of stops) {
      stop();
    }
    expect(followed()).toBe(0);
  });
});
