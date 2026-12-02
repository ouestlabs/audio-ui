import { expect, it } from "bun:test";
import type { WaveformEdit } from "@/components/audio-ui/waveform/core";
import {
  createEdits,
  edited,
} from "@/lab/experiments/transport/transport.edits";

const louder: WaveformEdit = {
  db: 3,
  range: [1, 2.5],
  track: null,
  type: "gain",
};
const out: WaveformEdit = {
  curve: "cos",
  edge: "out",
  range: [2, 2.1],
  track: null,
  type: "fade",
};
const cut: WaveformEdit = {
  edge: "in",
  range: [0.5, 1],
  track: "Chime",
  type: "crossfade",
};

it("writes the edits of a sound as its script, and leaves another track's out", () => {
  expect(edited("audio('a.wav')", [louder, cut, out], null)).toBe(
    "audio('a.wav').gain(3, { at: 1, d: 1.5 }).fade(-0.1, { at: 2, curve: 'cos' })"
  );
  expect(edited("audio('a.wav')", [louder, cut], "Chime")).toBe(
    "audio('a.wav').crossfade({ at: 0.5, d: 0.5 })"
  );
});

it("takes an edit back and makes it again", () => {
  const edits = createEdits();
  const seen: number[] = [];
  edits.subscribe(() => seen.push(edits.get().length));
  edits.add(louder);
  edits.add(out);
  edits.undo();
  expect(edits.get()).toStrictEqual([louder]);
  expect([edits.canUndo(), edits.canRedo()]).toStrictEqual([true, true]);
  edits.redo();
  edits.undo();
  edits.undo();
  expect(edits.canUndo()).toBe(false);
  edits.undo();
  expect(seen).toStrictEqual([1, 2, 1, 2, 1, 0]);
});
