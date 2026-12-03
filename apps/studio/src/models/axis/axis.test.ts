import { describe, expect, it } from "bun:test";
import { createTimeAxis, marksAt } from "@/models/axis";

const axis = () => {
  const made = createTimeAxis({ duration: 32, header: 160 });
  made.measure(768);
  return made;
};

describe("the time axis, its zoom", () => {
  it("fits beside headers that follow the width", () => {
    const made = createTimeAxis({ duration: 32, header: (width) => width / 4 });
    made.measure(400);
    expect(made.header).toBe(100);
    expect(made.state().fit).toBe(300 / 32);
  });

  it("fits the whole duration beside the headers", () => {
    expect(axis().state()).toStrictEqual(
      expect.objectContaining({ drawn: 19, fit: 19, zoom: null })
    );
  });

  it("fits a duration that changes, and tells its listeners", () => {
    const made = axis();
    let heard = 0;
    made.subscribe(() => {
      heard += 1;
    });
    made.setDuration(38);
    expect(made.state().fit).toBe(16);
    expect(heard).toBe(1);
  });

  it("never zooms out past the fit, nor in past its closest zoom", () => {
    const made = axis();
    made.zoomTo(5);
    expect(made.state().zoom).toBeNull();
    made.zoomTo(10_000);
    expect(made.state().drawn).toBe(384);
    made.zoomTo(19.01);
    expect(made.state().zoom).toBeNull();
  });

  it("follows the room it is given, and tells its listeners once per change", () => {
    const made = axis();
    let told = 0;
    made.subscribe(() => {
      told += 1;
    });
    made.measure(1120);
    made.measure(1120);
    expect([made.state().fit, told]).toStrictEqual([30, 1]);
  });
});

describe("the time axis, its grid and its ruler", () => {
  it("draws a finer grid as it zooms in, and snaps to it, never finer than a step", () => {
    const made = axis();
    expect(made.state().grid).toBe(2);
    made.zoomTo(384);
    expect(made.state().grid).toBe(0.125);
    expect(made.snapStep(0.25)).toBe(0.25);
  });

  it("numbers bars far out, groups narrow ones, and reads beats close in", () => {
    expect(
      marksAt(19, 32, { beatsPerBar: 4, beatUnit: 4 }).map((mark) => mark.label)
    ).toStrictEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
    expect(
      marksAt(6, 32, { beatsPerBar: 4, beatUnit: 4 }).map((mark) => mark.label)
    ).toStrictEqual(["1", "3", "5", "7"]);
    expect(
      marksAt(60, 8, { beatsPerBar: 4, beatUnit: 4 }).map((mark) => mark.label)
    ).toStrictEqual(["1", "1.2", "1.3", "1.4", "2", "2.2", "2.3", "2.4"]);
    expect(
      marksAt(60, 6, { beatsPerBar: 3, beatUnit: 4 }).map((mark) => mark.label)
    ).toStrictEqual(["1", "1.2", "1.3", "2", "2.2", "2.3"]);
  });
});
