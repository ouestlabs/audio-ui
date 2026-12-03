import { describe, expect, it } from "bun:test";
import { createMarkers } from "@/models/markers";
import { createMeter } from "@/models/meter";
import type { ModelChange } from "@/models/model";
import { createSequence } from "@/models/sequence";
import { createTransport } from "@/models/transport";

/** A song of 16 bars of 4/4. */
const song = () => createMeter({ length: 64 });

describe("Meter, its signatures", () => {
  it("names the bars through a change, and finds them again", () => {
    const meter = song();
    expect(meter.signature("3", "7/8")).toStrictEqual({
      ok: true,
      place: "3.1.1",
      signature: "7/8",
    });
    // Bar 3 is seven eighth notes, three and a half beats.
    expect(meter.nameOf(11.5)).toBe("4.1.1");
    expect(meter.parse("4.2")).toBe(12);
    expect(meter.parse("3.8")).toBeUndefined();
    expect(meter.signatureAt(9)).toBe("7/8");
    expect(meter.signatureAt(4)).toBe("4/4");
  });

  it("changes the song's own signature at the start, and keeps it", () => {
    const meter = song();
    meter.signature("1.1.1", "3/4");
    expect(meter.nameOf(3)).toBe("2.1.1");
    expect(meter.remove("signature", "1.1.1")).toMatchObject({
      error: "The song's own signature stays: set another at 1.1.1.",
      ok: false,
    });
  });

  it("refuses a signature inside a bar, and one that is not", () => {
    const meter = song();
    expect(meter.signature("3.2", "7/8")).toMatchObject({
      error:
        'A signature changes on a bar line, such as "4.1.1". 3.2.1 is inside bar 3.',
      ok: false,
    });
    expect(meter.signature("3", "7/7")).toMatchObject({ ok: false });
  });

  it("moves a change and takes it off, saying where the others are", () => {
    const meter = song();
    meter.signature("3", "7/8");
    expect(meter.move("signature", "3", "5")).toMatchObject({
      ok: true,
      place: "5.1.1",
    });
    expect(meter.signatureAt(9)).toBe("4/4");
    expect(meter.remove("signature", "3")).toMatchObject({
      error: 'No signature change is at "3". There are 5.1.1.',
      ok: false,
    });
    expect(meter.remove("signature", "5").ok).toBe(true);
    expect(meter.get().signatures).toHaveLength(1);
  });
});

describe("Meter, a signature moved", () => {
  it("lands on the bar lines of the song without it, never inside a bar", () => {
    const meter = song();
    meter.signature("3", "6/8");
    // With the 6/8 at bar 3, bar 4 is at 11; without it, bar 4 is at 12.
    expect(meter.barLineNear(11, 8)).toBe(12);
    expect(meter.move("signature", "3", 11)).toMatchObject({
      error:
        'A signature changes on a bar line, such as "4.1.1". 3.4.1 is inside bar 3.',
      ok: false,
    });
    expect(meter.move("signature", "3", 12)).toMatchObject({
      ok: true,
      place: "4.1.1",
    });
    expect(meter.nameOf(15)).toBe("5.1.1");
  });

  it("goes to the bar line after or before, among the same bars", () => {
    const meter = song();
    meter.signature("3", "6/8");
    expect(meter.barLineFrom(8, 1, 8)).toBe(12);
    expect(meter.barLineFrom(8, -1, 8)).toBe(4);
    expect(meter.barLineFrom(0, -1)).toBeUndefined();
  });
});

describe("Meter, its tempi", () => {
  it("sets a tempo after the start, the start's being the transport's", () => {
    const meter = song();
    expect(meter.tempo("5", "90 BPM")).toStrictEqual({
      bpm: 90,
      ok: true,
      place: "5.1.1",
    });
    expect(meter.tempo("1", 90)).toMatchObject({ ok: false });
    expect(meter.tempo("6", 5)).toMatchObject({ ok: false });
    // 16 beats at 120 then 4 at 90.
    expect(meter.secondsAt(20, 120)).toBeCloseTo(8 + 4 * (60 / 90));
  });

  it("says each change once, as one commit, and puts a value back", () => {
    const meter = song();
    const commits: ModelChange[] = [];
    meter.subscribe(
      (change) => change.type === "commit" && commits.push(change)
    );
    meter.tempo("5", 90, { source: "agent" });
    const held = meter.get();
    meter.signature("3", "6/8");
    meter.set(held, { reason: "undo", source: "keyboard" });
    expect(commits.map((each) => [each.reason, each.source])).toStrictEqual([
      ["tempo", "agent"],
      ["signature", "programmatic"],
      ["undo", "keyboard"],
    ]);
    expect(meter.signatureAt(9)).toBe("4/4");
  });

  it("is read and changed by an agent, in bars", () => {
    const meter = song();
    const origin = { reason: "call", source: "agent" as const };
    meter.agent.call("signature", ["9", "3/4"], origin);
    meter.agent.call("tempo", ["9", 140], origin);
    expect(meter.agent.read()).toStrictEqual({
      signatures: [
        { place: "1.1.1", signature: "4/4" },
        { place: "9.1.1", signature: "3/4" },
      ],
      tempi: [{ bpm: 140, place: "9.1.1" }],
    });
    expect(meter.agent.actions).toStrictEqual([
      "signature",
      "tempo",
      "move",
      "remove",
    ]);
  });
});

describe("Meter, under the other models", () => {
  it("runs the transport through its tempi, and names its place in its bars", () => {
    let now = 0;
    const meter = song();
    meter.signature("2", "3/4");
    meter.tempo("2", 60);
    const transport = createTransport({ clock: () => now, meter });
    transport.play();
    // 4 beats at 120 take 2 s, then a beat a second.
    now = 3;
    expect(transport.beat()).toBeCloseTo(5);
    expect(transport.nameOf(transport.beat())).toBe("2.2.1");
    expect(transport.seek("3.1").ok).toBe(true);
    expect(transport.beat()).toBe(7);
    expect(transport.agent.read()).toMatchObject({ signature: "3/4" });
  });

  it("keeps the playing position where it is when a tempo changes", () => {
    let now = 0;
    const meter = song();
    const transport = createTransport({ clock: () => now, meter });
    transport.play();
    now = 1;
    meter.tempo("1.3", 60);
    expect(transport.beat()).toBeCloseTo(2);
    now = 2;
    expect(transport.beat()).toBeCloseTo(3);
  });

  it("puts markers and clips in its bars", () => {
    const meter = song();
    meter.signature("2", "3/4");
    const markers = createMarkers({ length: 64, places: meter });
    expect(markers.add("Bridge", "3.1")).toMatchObject({ place: "3.1.1" });
    expect(markers.get()[0]?.at).toBe(7);
    const sequence = createSequence(
      {
        id: "song",
        kind: "clips",
        label: "Song",
        lanes: [{ id: "keys", label: "Keys" }],
        length: 64,
        step: 0.25,
      },
      { places: meter }
    );
    const added = sequence.agent.call(
      "add",
      [{ at: "3.1", lane: "Keys", length: 1, name: "Keys" }],
      { reason: "call", source: "agent" }
    );
    expect(added.ok).toBe(true);
    expect(sequence.get()[0]?.start).toBe(7);
  });
});
