import { expect, it } from "bun:test";
import type { WaveformEdit } from "@/components/audio-ui/waveform/core";
import { createEdits } from "@/lab/experiments/audio-editor/audio-editor.edits";
import {
  createScriptModel,
  stepsOf,
} from "@/lab/experiments/audio-editor/audio-editor.script";
import { createModelAgent } from "@/lib/models/agent";

const louder: WaveformEdit = {
  db: 3,
  range: [1, 2.5],
  track: null,
  type: "gain",
};
const cut: WaveformEdit = {
  range: [4, 5],
  ranges: [[4, 5]],
  track: null,
  type: "remove",
};

function make() {
  const edits = createEdits();
  edits.add(louder);
  edits.add(cut);
  const shown: (number | null)[] = [];
  const sound = {
    edits,
    point: (index: number | null) => {
      shown.push(index);
      return index !== null && index < edits.get().length;
    },
  };
  const script = createScriptModel(sound);
  const agent = createModelAgent({ allow: () => true });
  agent.register(script.model);
  const act = (action: string, ...args: unknown[]) =>
    agent.act({ steps: [{ action, args, ref: "Script" }] });
  const entry = () =>
    agent.snapshot().find(({ label }) => label === "Script") as Record<
      string,
      unknown
    >;
  return { act, edits, entry, script, shown, sound };
}

it("shows each edit as its step of the script, with its words", () => {
  const { sound } = make();
  const [first, second] = stepsOf(sound);
  expect(first).toMatchObject({
    call: ".gain(3, { at: 1, d: 1.5 })",
    words: "+3 dB",
  });
  expect(second?.call).toContain(".remove(");
  // The same step keeps its id while it is made.
  expect(stepsOf(sound)[0]?.id).toBe(first?.id as number);
});

it("is read by an agent, which points at a step and marks it over the sound", async () => {
  const { act, edits, entry, shown } = make();
  expect(entry()).toMatchObject({ pointed: null });
  expect((entry().steps as unknown[]).length).toBe(2);
  await act("point", 1);
  expect(entry().pointed).toBe(1);
  expect(shown.at(-1)).toBe(1);
  await act("clearPoint");
  expect(entry().pointed).toBeNull();
  expect(shown.at(-1)).toBeNull();
  expect((await act("point", 5)).error?.message).toContain("0 to 1");
  // An undo takes the step pointed at away.
  await act("point", 1);
  edits.undo();
  expect(entry().pointed).toBeNull();
});
