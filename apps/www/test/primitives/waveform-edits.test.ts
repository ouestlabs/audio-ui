import { describe, expect, it } from "bun:test";
import {
  crossedHalf,
  curvePath,
  describeEdit,
  fadedTo,
  fadeHandleAt,
  gainOf,
  landedMove,
  MOVE_WAYS,
  movedTo,
  nextCurve,
  nextWay,
  piecesOf,
  rampsOf,
  selectedAfter,
  timeAfter,
  type WaveformEdit,
} from "@/registry/primitives/waveform/edits.ts";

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

  it("leaves a sound whole and in place when a band of it is edited", () => {
    const box = { band: [1000, 4000], range: held } as const;
    const at = { boxes: [box], range: held, track: null };
    const lower: WaveformEdit = { ...at, db: -6, type: "band" };
    const gone: WaveformEdit = { ...at, db: null, type: "band" };
    const rebuilt: WaveformEdit = { ...at, type: "repair" };
    expect(
      [lower, gone, rebuilt].map((edit) => describeEdit(edit, seconds))
    ).toEqual([
      "-6 dB, 1k to 4k Hz",
      "Removed, 1k to 4k Hz",
      "Rebuilt, 1k to 4k Hz",
    ]);
    expect(describeEdit({ ...lower, boxes: [box, box] }, seconds)).toBe(
      "-6 dB, 2 boxes"
    );
    for (const edit of [lower, gone, rebuilt]) {
      expect(piecesOf(edit, 100)).toEqual([{ from: [0, 100], gain: 1, to: 0 }]);
      expect(rampsOf(edit, 100)).toEqual([]);
    }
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

describe("a stretch moved", () => {
  const [insert, over, copy, copyOver] = MOVE_WAYS as [
    (typeof MOVE_WAYS)[0],
    (typeof MOVE_WAYS)[0],
    (typeof MOVE_WAYS)[0],
    (typeof MOVE_WAYS)[0],
  ];
  const move = (time: number, way = insert) =>
    movedTo(held, time, 100, way, null) as WaveformEdit;
  /** What is drawn, as `from start to end at`. */
  const drawn = (edit: WaveformEdit) =>
    piecesOf(edit, 100).map(
      ({ from, gain, to: at }) =>
        `${from[0]}-${from[1]} at ${at}${gain === 0 ? " silent" : ""}`
    );

  it("put in, closes up where it was and makes room where it goes", () => {
    expect(drawn(move(5))).toEqual([
      "0-5 at 0",
      "20-40 at 5",
      "5-20 at 25",
      "40-100 at 40",
    ]);
    expect(drawn(move(50))).toEqual([
      "0-20 at 0",
      "40-70 at 20",
      "20-40 at 50",
      "70-100 at 70",
    ]);
  });

  it("over what is there, leaves silence where it was, and shows what it does not cover", () => {
    expect(drawn(move(50, over))).toEqual([
      "0-20 at 0",
      "40-50 at 40",
      "70-100 at 70",
      "20-40 at 20 silent",
      "20-40 at 50",
    ]);
    expect(drawn(move(30, over))).toEqual([
      "0-20 at 0",
      "50-100 at 50",
      "20-30 at 20 silent",
      "20-40 at 30",
    ]);
  });

  it("as a copy, stays where it was", () => {
    expect(drawn(move(50, copy))).toEqual([
      "0-50 at 0",
      "20-40 at 50",
      "50-100 at 70",
    ]);
    expect(drawn(move(90, copyOver))).toEqual(["0-90 at 0", "20-40 at 90"]);
  });

  it("goes no further than the sound has room for", () => {
    expect(move(95)).toMatchObject({ to: 80 });
    expect(move(95, copy)).toMatchObject({ to: 95 });
    expect(move(-5)).toMatchObject({ to: 0 });
    expect(movedTo(held, 20, 100, copy, null)).toBeNull();
  });

  it("takes the selection with it, and a time with its sound", () => {
    expect(selectedAfter(held, move(50))).toEqual([50, 70]);
    const times = [10, 20, 50, 90];
    const went = (edit: WaveformEdit) =>
      times.map((time) => timeAfter(time, edit));
    expect(went(move(50))).toEqual([10, 50, 30, 90]);
    expect(went(move(5))).toEqual([30, 5, 50, 90]);
    expect(went(move(50, copy))).toEqual([10, 50, 70, 110]);
    expect(went(move(50, over))).toEqual([10, 50, 50, 90]);
  });

  it("lands where it was, on a cue by what it is put in at, and by its end over what is there", () => {
    const land = (raw: number, way = insert) =>
      landedMove(held, raw, way, {
        cues: [10, 30, 60],
        duration: 100,
        within: 2,
      });
    expect(land(21)).toEqual({ cue: null, to: 20 });
    expect(land(11)).toEqual({ cue: 10, to: 10 });
    // At the cue of 60, which comes 20 sooner.
    expect(land(41)).toEqual({ cue: 60, to: 40 });
    expect(land(61)).toEqual({ cue: null, to: 61 });
    expect(land(61, over)).toEqual({ cue: 60, to: 60 });
    expect(land(41, over)).toEqual({ cue: 60, to: 40 });
    // A cue inside it goes with it, and stays for a copy.
    expect(land(31, over)).toEqual({ cue: null, to: 31 });
    expect(land(31, copy)).toEqual({ cue: 30, to: 30 });
    expect(land(79)).toEqual({ cue: 100, to: 80 });
  });

  it("goes through every way, and is said in words", () => {
    expect([insert, over, copy, copyOver].map(nextWay)).toEqual([
      over,
      copy,
      copyOver,
      insert,
    ]);
    expect(MOVE_WAYS.map((way) => describeEdit(move(50, way), String))).toEqual(
      [
        "Insert at 50",
        "Overwrite at 50",
        "Insert a copy at 50",
        "Overwrite with a copy at 50",
      ]
    );
    expect(rampsOf(move(50), 100)).toEqual([]);
  });
});
