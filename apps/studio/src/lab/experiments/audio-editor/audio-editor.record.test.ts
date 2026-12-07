import { expect, it } from "bun:test";
import { wavOf } from "@/lab/experiments/audio-editor/audio-editor.record";

it("writes a take as a 32-bit float WAV, its channels interleaved", async () => {
  const wav = wavOf(
    [Float32Array.of(0.5, -0.5), Float32Array.of(0.25, 1)],
    8000
  );
  const view = new DataView(await wav.arrayBuffer());
  const text = (at: number) =>
    String.fromCharCode(...new Uint8Array(view.buffer, at, 4));
  expect([text(0), text(8), text(36)]).toEqual(["RIFF", "WAVE", "data"]);
  expect(view.getUint16(20, true)).toBe(3);
  expect(view.getUint16(22, true)).toBe(2);
  expect(view.getUint32(24, true)).toBe(8000);
  expect(
    [0, 1, 2, 3].map((index) => view.getFloat32(44 + index * 4, true))
  ).toEqual([0.5, 0.25, -0.5, 1]);
});
