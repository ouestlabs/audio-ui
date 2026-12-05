import { describe, expect, it } from "bun:test";
import { createModelHistory } from "@/models/history";
import { createMarkers } from "@/models/markers";
import { createMeter, lengthenTo } from "@/models/meter";
import type { ModelChange } from "@/models/model";
import { createSelection } from "@/models/selection";
import { createSequence } from "@/models/sequence";
import { createTransport } from "@/models/transport";
import { createView } from "@/models/view";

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

describe("Meter, lengthened", () => {
  it("lasts until a place past its end, to the bar line at or after it, in the last signature's bars", () => {
    const meter = createMeter({ length: 32 });
    lengthenTo(meter, 30);
    expect(meter.length()).toBe(32);
    lengthenTo(meter, 33.5);
    expect(meter.length()).toBe(36);
    meter.signature("5.1", "3/4");
    lengthenTo(meter, 37);
    expect(meter.length()).toBe(37);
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
      "ramp",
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

describe("Meter, the arrangement's length", () => {
  const clipsOver = (meter: ReturnType<typeof createMeter>) =>
    createSequence(
      {
        id: "arrangement",
        kind: "clips",
        label: "Arrangement",
        lanes: [{ id: "keys", label: "Keys" }],
        length: 32,
        step: 0.25,
      },
      { places: meter }
    );
  const asAgent = { reason: "call", source: "agent" } as const;

  it("is the length every model given it as its places reads", () => {
    const meter = createMeter({ length: 32 });
    const sequence = clipsOver(meter);
    const markers = createMarkers({ length: 32, places: meter });
    const selection = createSelection({ places: meter, sequence });
    const view = createView({
      duration: 32,
      places: meter,
      selection: () => null,
    });
    const keys = [{ at: "9.1", lane: "Keys", length: 4, name: "Keys" }];
    expect(sequence.agent.call("add", keys, asAgent).ok).toBe(false);
    expect(markers.add("Outro", "10.1").ok).toBe(false);
    expect(meter.tempo("10.1", 90).ok).toBe(false);

    expect(meter.set({ ...meter.get(), length: 40 }).ok).toBe(true);
    expect(meter.length()).toBe(40);
    expect(sequence.length()).toBe(40);
    expect(sequence.agent.call("add", keys, asAgent).ok).toBe(true);
    expect(sequence.agent.read()).toMatchObject({ length: "11.1.1" });
    expect(markers.add("Outro", "10.1").ok).toBe(true);
    expect(meter.tempo("10.1", 90).ok).toBe(true);
    expect(selection.select("9.1", "11.1", ["Keys"]).ok).toBe(true);
    expect(view.showAll()).toMatchObject({ shown: "1.1.1 to 11.1.1" });
  });

  it("is put back with the rest of its value, as an undo does", () => {
    const meter = createMeter({ length: 32 });
    const history = createModelHistory();
    history.track(meter);
    meter.set({ ...meter.get(), length: 48 }, { reason: "insert" });
    expect(meter.length()).toBe(48);
    history.undo();
    expect(meter.length()).toBe(32);
    expect(meter.set({ ...meter.get(), length: 0 })).toMatchObject({
      error: "A length is beats above 0. 0 is not.",
      ok: false,
    });
  });

  it("lets an undo put back clips that run past the length it has not put back yet", () => {
    const meter = createMeter({ length: 40 });
    const sequence = clipsOver(meter);
    sequence.edit([
      {
        item: { lane: "keys", length: 8, name: "Keys", start: 32 },
        type: "add",
      },
    ]);
    const longer = sequence.get();
    meter.set({ ...meter.get(), length: 32 });
    sequence.set([]);
    // The history puts the clips back first, then the meter's length.
    expect(sequence.set(longer).ok).toBe(true);
    expect(sequence.get()).toHaveLength(1);
  });

  it("says how long a bar is at a beat", () => {
    const meter = song();
    meter.signature("3", "7/8");
    expect(meter.barLengthAt(0)).toBe(4);
    expect(meter.barLengthAt(9)).toBe(3.5);
  });
});

describe("Meter, a tempo ramp", () => {
  it("moves a change's tempo evenly to the next one's, switched at its place, kept when its tempo changes, which an agent reads", () => {
    const meter = createMeter({ length: 32 });
    meter.tempo("3.1", 60);
    meter.tempo("5.1", 120);
    expect(
      meter.agent.call("ramp", ["3.1"], { reason: "agent", source: "agent" })
    ).toEqual({
      ok: true,
      place: "3.1.1",
      ramp: true,
    });
    expect(meter.tempoAt(12, 100)).toBe(90);
    meter.tempo("3.1", 80);
    expect(meter.agent.read()).toMatchObject({
      tempi: [{ bpm: 80, place: "3.1.1", ramp: true }, { bpm: 120 }],
    });
    expect(meter.ramp("3.1", false)).toMatchObject({ ramp: false });
    expect(meter.tempoAt(12, 100)).toBe(80);
    expect(meter.ramp("4.1").ok).toBe(false);
  });
});

describe("Meter, a bar cut short", () => {
  it("takes a signature inside a bar when asked to cut it, the bar before it short, its bars counted from there", () => {
    const meter = createMeter({ length: 32 });
    expect(meter.signature("2.3", "3/4").ok).toBe(false);
    expect(
      meter.agent.call("signature", ["2.3", "3/4", true], {
        reason: "agent",
        source: "agent",
      })
    ).toMatchObject({ ok: true, place: "2.3.1" });
    expect(meter.nameOf(6)).toBe("3.1.1");
    expect(meter.nameOf(9)).toBe("4.1.1");
    expect(meter.barLengthAt(5)).toBe(4);
  });
});
