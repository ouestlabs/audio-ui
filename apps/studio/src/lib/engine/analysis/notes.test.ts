import { expect, it } from "bun:test";
import { findNotes } from "./notes";

const RATE = 16_000;
/** A tone of `hertz` for `seconds`, after `from` seconds of silence. */
const tone = (hertz: number, from: number, seconds: number) =>
  Float32Array.from({ length: RATE * (from + seconds) }, (_, index) =>
    index < RATE * from
      ? 0
      : 0.5 * Math.sin((2 * Math.PI * hertz * index) / RATE)
  );

it("finds a voice's note with its pitch and its level frame by frame", () => {
  const [note, ...rest] = findNotes([tone(220, 0.2, 0.6)], RATE);
  expect(rest).toEqual([]);
  expect(note?.freq).toBeCloseTo(220, 0);
  expect(note?.time).toBeGreaterThan(0.1);
  expect(note?.time).toBeLessThan(0.35);
  expect(note?.hop).toBe(0.01);
  expect(note?.f0.length).toBe(note?.level.length);
  const voiced = note?.f0.filter(Boolean) ?? [];
  expect(voiced.length).toBeGreaterThan(10);
  expect(Math.max(...(note?.level ?? []))).toBeCloseTo(0.5 / Math.SQRT2, 1);
});

it("finds none in silence or in nothing", () => {
  expect(findNotes([new Float32Array(RATE)], RATE)).toEqual([]);
  expect(findNotes([new Float32Array(0)], RATE)).toEqual([]);
});
