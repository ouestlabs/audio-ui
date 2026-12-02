import { describe, expect, it } from "bun:test";
import {
  crossedHalf,
  curvePath,
  describeEdit,
  fadedTo,
  fadeHandleAt,
  gainOf,
  nextCurve,
  piecesOf,
  rampsOf,
  selectedAfter,
  timeAfter,
  type WaveformEdit,
} from "./edits";

const held = [20, 40] as const;
const to = (edge: "in" | "out", time: number) =>
  fadedTo(held, edge, time, "linear", null);

describe("a fade's handle", () => {
  it("inward fades from its edge, no further than the other", () => {
    expect(to("in", 25)).toMatchObject({ range: [20, 25], type: "fade" });
    expect(to("in", 60)).toMatchObject({ range: [20, 40], type: "fade" });
    expect(to("out", 30)).toMatchObject({ range: [30, 40], type: "fade" });
    expect(to("out", 0)).toMatchObject({ range: [20, 40], type: "fade" });
  });

  it("outward crossfades over what it goes through, and does nothing on its edge", () => {
    expect(to("in", 14)).toMatchObject({ range: [14, 20], type: "crossfade" });
    expect(to("out", 46)).toMatchObject({ range: [40, 46], type: "crossfade" });
    expect(to("in", 20)).toBeNull();
    expect(to("out", 40)).toBeNull();
  });

  it("is where the drag left it", () => {
    expect([14, 25].map((time) => fadeHandleAt(to("in", time), "in"))).toEqual([
      14, 25,
    ]);
    expect(
      [30, 46].map((time) => fadeHandleAt(to("out", time), "out"))
    ).toEqual([30, 46]);
    expect(fadeHandleAt(to("in", 25), "out")).toBeNull();
    expect(fadeHandleAt(null, "in")).toBeNull();
  });

  it("goes through every curve, and back to the first", () => {
    const first = nextCurve("linear");
    const second = nextCurve(first);
    const third = nextCurve(second);
    expect([first, second, third, nextCurve(third)]).toStrictEqual([
      "exp",
      "log",
      "cos",
      "linear",
    ]);
    expect(curvePath("linear", "in", 10).startsWith("M0.00 10.00")).toBe(true);
    expect(curvePath("linear", "out", 10).endsWith("L0.00 0.00")).toBe(true);
  });
});

describe("the sound with an edit made", () => {
  const gain: WaveformEdit = { db: 6, range: held, track: null, type: "gain" };

  it("keeps every time where it is under a gain or a fade", () => {
    const pieces = piecesOf(gain, 100);
    expect(pieces.map(({ from }) => from)).toStrictEqual([
      [0, 20],
      [20, 40],
      [40, 100],
    ]);
    expect(pieces.map(({ gain: each }) => each.toFixed(2))).toStrictEqual([
      "1.00",
      "2.00",
      "1.00",
    ]);
    const faded = piecesOf(to("out", 30) as WaveformEdit, 100);
    expect(faded.every((piece) => piece.from[0] === piece.to)).toBe(true);
    const gains = faded.slice(1, -1).map((piece) => piece.gain);
    expect(gains.toSorted((a, b) => b - a)).toStrictEqual(gains);
  });

  it("is shorter by what a crossfade takes, with both sides over each other at its seam", () => {
    const edit = to("in", 14) as WaveformEdit;
    const pieces = piecesOf(edit, 100);
    const last = pieces.at(-1);
    expect(last?.from).toStrictEqual([23, 100]);
    expect(last?.to).toBe(17);
    const over = pieces.filter(
      (piece) =>
        piece.to <= 14 && piece.to + (piece.from[1] - piece.from[0]) > 14
    );
    expect(over).toHaveLength(2);
    const power = over.reduce((sum, piece) => sum + piece.gain ** 2, 0);
    expect(power).toBeCloseTo(1, 1);
    expect(selectedAfter(held, edit)).toStrictEqual([14, 34]);
    expect([10, 16, 20, 50].map((time) => timeAfter(time, edit))).toStrictEqual(
      [10, 14, 14, 44]
    );
    expect(selectedAfter(held, to("out", 46))).toStrictEqual([20, 40]);
  });

  it("crossfades over less at the sound's ends", () => {
    expect(crossedHalf([14, 20], 100)).toBe(3);
    expect(crossedHalf([1, 20], 100)).toBe(1);
    expect(crossedHalf([0, 20], 100)).toBe(0);
    expect(rampsOf(to("in", 0) as WaveformEdit, 100)).toStrictEqual([]);
    expect(rampsOf(to("in", 14) as WaveformEdit, 100)).toHaveLength(2);
  });
});

describe("an edit in words", () => {
  const seconds = (length: number) => `${length}s`;

  it("says what it does, and for how long", () => {
    const say = (edit: WaveformEdit | null) =>
      edit && describeEdit(edit, seconds);
    expect(say(to("in", 25))).toBe("Fade in 5s, linear");
    expect(say(to("out", 46))).toBe("Crossfade 6s");
    expect(say({ db: 3, range: held, track: null, type: "gain" })).toBe(
      "+3 dB"
    );
    expect(say({ db: -3, range: held, track: null, type: "gain" })).toBe(
      "-3 dB"
    );
  });

  it("holds a gain between its ends, to a tenth", () => {
    expect([
      gainOf(40),
      gainOf(-40),
      gainOf(1.26),
      gainOf(-0.01),
    ]).toStrictEqual([12, -24, 1.3, 0]);
  });
});
