import { describe, expect, it } from "bun:test";
import type { ParameterDescriptor } from "@/lib/engine/device";
import { createClipboard } from "@/models/clipboard";
import { createModelHistory } from "@/models/history";
import { createMarkers } from "@/models/markers";
import { createMeter } from "@/models/meter";
import { createSelection } from "@/models/selection";
import { createSequence, type Item } from "@/models/sequence";
import { createTimeCommands } from "@/models/time-commands";
import { createTransport, loopOf } from "@/models/transport";

const AGENT = { reason: "agent", source: "agent" };
const PAN: ParameterDescriptor = {
  default: 0,
  id: "pan",
  label: "Pan",
  max: 1,
  min: -1,
  step: 0.01,
};

/**
 * Eight bars in 4/4 on two tracks: a beat of four bars, a groove of two from
 * bar 3, a fill in bar 6, a marker on bar 5, the loop over bars 5 and 6.
 */
function song(items?: readonly Item[]) {
  const meter = createMeter({ length: 32 });
  const sequence = createSequence(
    {
      id: "song",
      kind: "clips",
      label: "Song",
      lanes: [
        { id: "drums", label: "Drums" },
        { id: "bass", label: "Bass" },
      ],
      length: 32,
      step: 1,
    },
    {
      items: items ?? [
        {
          fadeIn: 2,
          fadeOut: 2,
          id: "beat",
          lane: "drums",
          length: 16,
          name: "Beat",
          start: 0,
        },
        { id: "groove", lane: "bass", length: 8, name: "Groove", start: 8 },
        { id: "fill", lane: "drums", length: 4, name: "Fill", start: 20 },
      ],
      places: meter,
    }
  );
  const transport = createTransport({ meter });
  transport.loop("5.1", "7.1");
  const markers = createMarkers({
    initial: [{ at: 16, name: "Chorus" }],
    length: 32,
    places: meter,
    transport,
  });
  // The bass's pan from left at bar 3 to right at bar 5.
  const points = createSequence(
    {
      id: "automation",
      kind: "points",
      label: "Automation",
      lanes: [{ id: "bass/pan", label: "Bass, Pan", parameter: PAN }],
      length: 32,
      step: 1,
    },
    {
      items: [
        { id: "left", lane: "bass/pan", length: 0, start: 8, value: -0.5 },
        { id: "right", lane: "bass/pan", length: 0, start: 16, value: 0.5 },
      ],
      places: meter,
    }
  );
  const clipboard = createClipboard({ trackName: sequence.laneName });
  const selection = createSelection({
    clipboard,
    places: meter,
    sequence,
    transport,
  });
  const history = createModelHistory();
  for (const each of [sequence, points, markers, meter, loopOf(transport)]) {
    history.track(each);
  }
  const time = createTimeCommands({
    batch: history.batch,
    clipboard,
    markers,
    meter,
    points,
    selection,
    sequence,
    transport,
  });
  return {
    clipboard,
    history,
    markers,
    meter,
    points,
    selection,
    sequence,
    time,
    transport,
  };
}

/** Each clip of a track as `[start, length, offset]`. */
const shapes = (items: readonly Item[], lane = "drums") =>
  items
    .filter((item) => item.lane === lane)
    .map((item) => [item.start, item.length, item.offset ?? 0]);
/** The automation's points as `[start, value]`, the ids that moved kept. */
const lineOfSong = (points: { get: () => readonly Item[] }) =>
  points
    .get()
    .map((point) => [
      point.id.startsWith("left") || point.id.startsWith("right")
        ? point.id
        : "new",
      point.start,
      Math.round((point.value ?? 0) * 1000) / 1000,
    ]);
const placesOf = (markers: { get: () => readonly { at: number }[] }) =>
  markers.get().map((each) => each.at);
const loopOfSong = (transport: ReturnType<typeof createTransport>) => {
  const { end, start } = transport.state().loop;
  return [start, end];
};

describe("the time commands, opening time", () => {
  it("inserts as much silence as is selected, before it, through every track, in one step", () => {
    const { history, markers, meter, selection, sequence, time, transport } =
      song();
    selection.select(4, 8, ["Drums"]);
    expect(time.insert()).toMatchObject({
      end: "10.1.1",
      inserted: "2.1.1 to 3.1.1",
      ok: true,
    });
    // The beat is cut where the silence opens; the groove on another track moves too.
    expect(shapes(sequence.get())).toEqual([
      [0, 4, 0],
      [8, 12, 4],
      [24, 4, 0],
    ]);
    expect(shapes(sequence.get(), "bass")).toEqual([[12, 8, 0]]);
    expect(placesOf(markers)).toEqual([20]);
    expect(loopOfSong(transport)).toEqual([20, 28]);
    expect(meter.length()).toBe(36);
    expect(selection.get().range).toEqual([4, 8]);

    expect(history.undo()).toBe(true);
    expect(history.canUndo()).toBe(false);
    expect(shapes(sequence.get())).toEqual([
      [0, 16, 0],
      [20, 4, 0],
    ]);
    expect(placesOf(markers)).toEqual([16]);
    expect(loopOfSong(transport)).toEqual([16, 24]);
    expect(meter.length()).toBe(32);
  });

  it("inserts a bar at the insert marker alone, the bar of the signature it opens in", () => {
    const { meter, selection, time } = song();
    meter.signature("3.1", "3/4");
    selection.place(8, "Drums");
    expect(time.insert().ok).toBe(true);
    // The 3/4 at bar 3 moves on: the bar opened is the 4/4 before it.
    expect(meter.get().signatures.map((each) => each.at)).toEqual([0, 12]);
    expect(meter.length()).toBe(36);
    selection.place(13, "Drums");
    time.insert();
    expect(meter.length()).toBe(39);
  });

  it("pastes time where the selection starts, the meter of the copy in it and what was there going on after", () => {
    const { clipboard, markers, meter, selection, sequence, time, transport } =
      song();
    meter.tempo("3.1", 140);
    time.copy("5.1", "7.1");
    expect(clipboard.get()).toMatchObject({ length: 8, time: true });
    selection.place(4, "Bass");
    expect(time.paste()).toMatchObject({ ok: true, pasted: "2.1.1 to 4.1.1" });
    // Every track lands on its own: the fill's copy on the drums.
    expect(shapes(sequence.get())).toEqual([
      [0, 4, 0],
      [8, 4, 0],
      [12, 12, 4],
      [28, 4, 0],
    ]);
    expect(placesOf(markers)).toEqual([4, 24]);
    expect(meter.get().tempi).toEqual([
      { at: 4, bpm: 140 },
      { at: 12, bpm: 120 },
      { at: 16, bpm: 140 },
    ]);
    expect(loopOfSong(transport)).toEqual([24, 32]);
    expect(selection.get().range).toEqual([4, 12]);
  });

  it("duplicates the time selected right after it, and selects the copy", () => {
    const { markers, meter, selection, sequence, time } = song();
    selection.select(16, 24, ["Drums"]);
    expect(time.duplicate().ok).toBe(true);
    expect(shapes(sequence.get())).toEqual([
      [0, 16, 0],
      [20, 4, 0],
      [28, 4, 0],
    ]);
    expect(placesOf(markers)).toEqual([16, 24]);
    expect(meter.length()).toBe(40);
    expect(selection.get().range).toEqual([24, 32]);
  });
});

describe("the time commands, taking time out", () => {
  it("deletes the time selected: what is in it goes, what follows comes earlier, in one step", () => {
    const { history, markers, meter, selection, sequence, time, transport } =
      song();
    selection.select(12, 20, ["Bass"]);
    expect(time.remove()).toMatchObject({
      end: "7.1.1",
      ok: true,
      removed: "4.1.1 to 6.1.1",
    });
    expect(shapes(sequence.get())).toEqual([
      [0, 12, 0],
      [12, 4, 0],
    ]);
    expect(shapes(sequence.get(), "bass")).toEqual([[8, 4, 0]]);
    expect(sequence.get().find((item) => item.id === "beat")?.fadeOut).toBe(0);
    expect(markers.get()).toEqual([]);
    expect(loopOfSong(transport)).toEqual([12, 16]);
    expect(meter.length()).toBe(24);
    expect(selection.get()).toMatchObject({ marker: 12, range: null });

    expect(history.undo()).toBe(true);
    expect(history.canUndo()).toBe(false);
    expect(shapes(sequence.get(), "bass")).toEqual([[8, 8, 0]]);
    expect(placesOf(markers)).toEqual([16]);
    expect(loopOfSong(transport)).toEqual([16, 24]);
    expect(meter.length()).toBe(32);
  });

  it("keeps the signature and the tempo that played after the time taken out", () => {
    const { meter, time } = song();
    meter.tempo("3.1", 140);
    meter.signature("4.1", "3/4");
    expect(time.remove(4, 16).ok).toBe(true);
    expect(meter.get()).toEqual({
      length: 20,
      signatures: [
        { at: 0, beatUnit: 4, beatsPerBar: 4 },
        { at: 4, beatUnit: 4, beatsPerBar: 3 },
      ],
      tempi: [{ at: 4, bpm: 140 }],
    });
  });

  it("cuts time: the copy is held and the time taken out, and an undo leaves the copy", () => {
    const { clipboard, history, meter, selection, time } = song();
    selection.select(16, 24, ["Drums"]);
    expect(time.cut().ok).toBe(true);
    expect(meter.length()).toBe(24);
    expect(clipboard.get()).toMatchObject({
      length: 8,
      markers: [{ at: 0, name: "Chorus" }],
      time: true,
    });
    history.undo();
    expect(meter.length()).toBe(32);
    expect(clipboard.get()?.clips).toHaveLength(1);
  });

  it("opens and takes out time inside a crossfade, the two clips meeting there and nothing left over", () => {
    const { history, sequence, time } = song([
      { fadeOut: 2, id: "a", lane: "drums", length: 10, start: 0 },
      {
        crossfade: 2,
        fadeIn: 2,
        id: "b",
        lane: "drums",
        length: 12,
        start: 8,
      },
    ]);
    expect(time.insert(4, 9).ok).toBe(true);
    expect(shapes(sequence.get())).toEqual([
      [0, 9, 0],
      [13, 11, 1],
    ]);
    expect(sequence.get().every((item) => !item.crossfade)).toBe(true);
    history.undo();
    expect(time.remove(9, 12).ok).toBe(true);
    expect(shapes(sequence.get())).toEqual([
      [0, 9, 0],
      [9, 8, 4],
    ]);
  });
});

describe("the time commands, moving the automation", () => {
  it("opens time in every automation line, holding the value it had there, in the same step", () => {
    const { history, points, time } = song();
    expect(time.insert("1/1", "4.1", AGENT).ok).toBe(true);
    expect(lineOfSong(points)).toEqual([
      ["left", 8, -0.5],
      ["new", 12, 0],
      ["new", 16, 0],
      ["right", 20, 0.5],
    ]);
    expect(history.undo()).toBe(true);
    expect(history.canUndo()).toBe(false);
    expect(lineOfSong(points)).toEqual([
      ["left", 8, -0.5],
      ["right", 16, 0.5],
    ]);
  });

  it("takes time out of the line, leaving a point at each edge with the value it had there", () => {
    const { points, time } = song();
    expect(time.remove("3.3", "4.3", AGENT).ok).toBe(true);
    expect(lineOfSong(points)).toEqual([
      ["left", 8, -0.5],
      ["new", 10, -0.25],
      ["new", 10, 0.25],
      ["right", 12, 0.5],
    ]);
  });

  it("copies the line with the time, and pastes it in the time it opens", () => {
    const { clipboard, points, time } = song();
    expect(time.copy("3.1", "5.1", AGENT).ok).toBe(true);
    expect(
      clipboard.get()?.points?.map((point) => [point.start, point.value])
    ).toEqual([
      [0, -0.5],
      [8, 0.5],
    ]);
    expect(clipboard.agent.read()).toMatchObject({ copied: { points: 2 } });
    expect(time.paste("7.1", AGENT).ok).toBe(true);
    expect(lineOfSong(points)).toEqual([
      ["left", 8, -0.5],
      ["right", 16, 0.5],
      ["new", 24, 0.5],
      ["new", 24, -0.5],
      ["new", 32, 0.5],
    ]);
  });
});

describe("the time commands, refused and read", () => {
  it("changes nothing, and leaves no step, when a guard refuses the clips' change", () => {
    const {
      history,
      markers,
      meter,
      points,
      selection,
      sequence,
      time,
      transport,
    } = song();
    sequence.guard((_, details) => details.cancel());
    selection.select(4, 8, ["Drums"]);
    expect(time.insert().ok).toBe(false);
    expect(time.remove().ok).toBe(false);
    expect(meter.length()).toBe(32);
    expect(placesOf(markers)).toEqual([16]);
    expect(loopOfSong(transport)).toEqual([16, 24]);
    expect(lineOfSong(points)).toEqual([
      ["left", 8, -0.5],
      ["right", 16, 0.5],
    ]);
    expect(history.canUndo()).toBe(false);
  });

  it("refuses to take out the whole arrangement", () => {
    const { time } = song();
    expect(time.remove(0, 32)).toMatchObject({ ok: false });
  });

  it("says what it can do, where the arrangement ends and what is selected", () => {
    const { selection, time } = song();
    expect(time.agent.read()).toEqual({
      available: ["insert"],
      end: "9.1.1",
      selected: null,
    });
    selection.select(4, 8, ["Drums"]);
    time.copy();
    expect(time.agent.read()).toEqual({
      available: ["insert", "copy", "duplicate", "cut", "remove", "paste"],
      end: "9.1.1",
      selected: "2.1.1 to 3.1.1",
    });
  });

  it("takes an agent's places and lengths in bars and note values", () => {
    const { meter, sequence, time } = song();
    expect(time.agent.call("remove", ["5.1", "6.1"], AGENT).ok).toBe(true);
    expect(shapes(sequence.get())).toEqual([
      [0, 16, 0],
      [16, 4, 0],
    ]);
    expect(time.agent.call("insert", ["1/1", "2.1"], AGENT).ok).toBe(true);
    expect(meter.length()).toBe(32);
    expect(time.agent.call("insert", ["1/1", "12.1"], AGENT)).toMatchObject({
      ok: false,
    });
    expect(time.agent.call("paste", [], AGENT)).toMatchObject({ ok: false });
  });
});

describe("the time commands over several stretches", () => {
  it("copies every stretch selected as one copy, each where it was, and pastes it whole", () => {
    const { clipboard, selection, sequence, time } = song();
    // Bar 2 and bar 6, through every track: the beat's second bar, then the fill.
    selection.select("2.1", "3.1", ["Drums"]);
    // Alt with a drag: the stretch kept beside the one it makes.
    selection.begin();
    selection.keep();
    selection.select("6.1", "7.1", ["Drums"]);
    selection.end();
    selection.acrossStretches(() => time.copy());
    const copied = clipboard.get();
    expect(copied?.length).toBe(20);
    expect(
      copied?.clips
        .filter((each) => each.lane === "drums")
        .map((each) => [each.start, each.length])
    ).toEqual([
      [0, 4],
      [16, 4],
    ]);
    // Pasted at bar 9, past the end: both pieces, the stretch between them empty.
    selection.place("9.1", "Drums");
    time.paste();
    expect(
      sequence
        .get()
        .filter((each) => each.lane === "drums" && each.start >= 32)
        .map((each) => [each.start, each.length])
    ).toEqual([
      [32, 4],
      [48, 4],
    ]);
  });
});
