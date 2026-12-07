import { describe, expect, it } from "bun:test";
import type { WaveformEdit } from "@/components/audio-ui/waveform/core";
import { createEdits } from "@/lab/experiments/audio-editor/audio-editor.edits";
import { createGuides } from "@/lab/experiments/audio-editor/audio-editor.guides";

const gain: WaveformEdit = {
  db: -6,
  range: [0, 1],
  track: null,
  type: "gain",
};
const audio = {
  channels: [Float32Array.of(0.5, 0.5, 1, 1)],
  cues: [],
  duration: 2,
  pauses: [],
};

describe("the marks over the sound", () => {
  it("are of an agent's edits, unless asked otherwise", () => {
    const guides = createGuides(createEdits());
    guides.mark(gain, "pointer", audio);
    expect(guides.get()).toStrictEqual([]);
    guides.mark(gain, "agent", audio);
    expect(guides.get().map(({ type }) => type)).toStrictEqual([
      "range",
      "level",
    ]);
    guides.by("off");
    guides.mark(gain, "agent", audio);
    expect(guides.get()).toStrictEqual([]);
    guides.by("every");
    guides.mark(gain, "pointer", audio);
    expect(guides.get()).toHaveLength(2);
  });

  it("measure the range in the track edited", () => {
    const guides = createGuides(createEdits());
    const tracks = [{ channels: [Float32Array.of(0.1, 0.1)], name: "bass" }];
    guides.mark({ ...gain, track: "bass" }, "agent", { ...audio, tracks });
    const [, level] = guides.get();
    expect(level?.type === "level" && level.from).toBeCloseTo(-20, 1);
  });

  it("go with the next edit, an undo or a press", () => {
    const edits = createEdits();
    const guides = createGuides(edits);
    for (const leave of [() => edits.add(gain), edits.undo, guides.clear]) {
      guides.mark(gain, "agent", audio);
      leave();
      expect(guides.get()).toStrictEqual([]);
    }
  });
});
