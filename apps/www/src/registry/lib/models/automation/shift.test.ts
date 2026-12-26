import { describe, expect, it } from "bun:test";
import type { ParameterDescriptor } from "@/engine/device";
import type { Item, Wanted } from "../sequence";
import { positionAt } from "./line";
import {
  closedLine,
  copiedLine,
  lineEdits,
  openedLine,
  pastedLine,
  scaledLine,
  tiltedLine,
} from "./shift";

const VOLUME: ParameterDescriptor = {
  default: 0,
  id: "volume",
  label: "Volume",
  max: 6,
  min: -70,
  step: 0.1,
  unit: "dB",
};
const ROOM: ParameterDescriptor = {
  default: false,
  id: "room",
  kind: "toggle",
  label: "Room",
};
const LANE = "bass/volume";

/** Up from -20 dB at beat 4 to 0 at beat 12, bent, then down to -10 at beat 20. */
const LINE: Item[] = [
  { curve: 0.6, id: "a", lane: LANE, length: 0, start: 4, value: -20 },
  { id: "b", lane: LANE, length: 0, start: 12, value: 0 },
  { id: "c", lane: LANE, length: 0, start: 20, value: -10 },
];

const height = (line: readonly Wanted[], at: number) =>
  positionAt(line as Item[], at, VOLUME);
const places = (line: readonly Wanted[]) =>
  line.map((point) => [point.id ?? "new", point.start, point.value]);

describe("an automation line through the time commands", () => {
  it("holds the value the line had where time is opened, the bend cut in two", () => {
    const opened = openedLine(LINE, 8, 4, VOLUME, LANE);
    expect(places(opened)).toStrictEqual([
      ["a", 4, -20],
      ["new", 8, opened[1]?.value],
      ["new", 12, opened[1]?.value],
      ["b", 16, 0],
      ["c", 24, -10],
    ]);
    for (const at of [4, 5, 7, 8]) {
      expect(height(opened, at)).toBeCloseTo(height(LINE, at), 6);
    }
    for (const at of [8, 9, 11, 12, 16]) {
      expect(height(opened, at + 4)).toBeCloseTo(height(LINE, at), 6);
    }
    expect(height(opened, 10)).toBeCloseTo(height(LINE, 8), 6);
  });

  it("adds nothing where the line is flat, and moves a point at the place opened", () => {
    expect(places(openedLine(LINE, 0, 4, VOLUME, LANE))).toStrictEqual([
      ["a", 8, -20],
      ["b", 16, 0],
      ["c", 24, -10],
    ]);
    expect(places(openedLine(LINE, 24, 4, VOLUME, LANE))).toStrictEqual(
      places(LINE)
    );
    expect(places(openedLine(LINE, 12, 4, VOLUME, LANE))).toStrictEqual([
      ["a", 4, -20],
      ["new", 12, 0],
      ["b", 16, 0],
      ["c", 24, -10],
    ]);
    expect(openedLine([], 8, 4, VOLUME, LANE)).toStrictEqual([]);
  });

  it("leaves a point at each edge of the time taken out, with the value the line had there", () => {
    const closed = closedLine(LINE, 8, 16, VOLUME, LANE);
    expect(places(closed)).toStrictEqual([
      ["a", 4, -20],
      ["new", 8, closed[1]?.value],
      ["new", 8, -5],
      ["c", 12, -10],
    ]);
    for (const at of [4, 6, 8]) {
      expect(height(closed.slice(0, 2), at)).toBeCloseTo(height(LINE, at), 6);
    }
    expect(height(closed, 10)).toBeCloseTo(height(LINE, 18), 6);
  });

  it("copies a stretch of the line from 0, its edges as new points, and pastes it in time opened", () => {
    const copy = copiedLine(LINE, 8, 16, VOLUME, LANE);
    expect(copy.map((point) => [point.id, point.start])).toStrictEqual([
      [undefined, 0],
      [undefined, 4],
      [undefined, 8],
    ]);
    const pasted = pastedLine(LINE, 20, 8, copy, VOLUME, LANE);
    for (const at of [0, 2, 4, 6, 7.9]) {
      expect(height(pasted.slice(3), 20 + at + 1e-9)).toBeCloseTo(
        height(LINE, 8 + at + 1e-9),
        6
      );
    }
    expect(places(pasted).at(-1)).toStrictEqual(["c", 28, -10]);
  });

  it("drops a point that holds what a switch's step holds already", () => {
    const room: Item[] = [
      { id: "off", lane: "drums/room", length: 0, start: 0, value: 0 },
      { id: "on", lane: "drums/room", length: 0, start: 16, value: 1 },
    ];
    expect(places(openedLine(room, 8, 8, ROOM, "drums/room"))).toStrictEqual([
      ["off", 0, 0],
      ["on", 24, 1],
    ]);
  });

  it("scales and tilts a stretch that ends on a point, which keeps its id alone", () => {
    const scaled = scaledLine(LINE, 4, 12, -0.5, VOLUME, LANE);
    expect(places(scaled)).toStrictEqual([
      ["a", 4, -20],
      ["new", 12, scaled[1]?.value],
      ["b", 12, 0],
      ["c", 20, -10],
    ]);
    expect(scaled[1]?.value).toBeLessThan(0);
    const tilted = tiltedLine(LINE, 4, 12, "end", -0.25, VOLUME, LANE);
    expect(places(tilted)).toStrictEqual([
      ["a", 4, -20],
      ["new", 12, tilted[1]?.value],
      ["b", 12, 0],
      ["c", 20, -10],
    ]);
    expect(tilted[1]?.value).toBeLessThan(0);
  });

  it("takes a lane that changes off and puts it back in order, the ids kept", () => {
    const edits = lineEdits(
      LINE,
      [{ id: LANE, parameter: VOLUME }, { id: "keys/pan" }],
      (line, parameter, lane) => openedLine(line, 8, 4, parameter, lane)
    );
    expect(edits.map((edit) => edit.type)).toStrictEqual([
      "remove",
      "remove",
      "remove",
      "add",
      "add",
      "add",
      "add",
      "add",
    ]);
    expect(
      lineEdits(LINE, [{ id: LANE, parameter: VOLUME }], (line) => [...line])
    ).toStrictEqual([]);
  });
});
