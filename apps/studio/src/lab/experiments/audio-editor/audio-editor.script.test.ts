import { expect, it } from "bun:test";
import {
  createStepsModel,
  stepsOf,
} from "@/lab/experiments/audio-editor/audio-editor.script";
import { createModelAgent } from "@/lib/models/agent";
import { createScriptDocument } from "@/lib/script-document";

function make() {
  const document = createScriptDocument({
    text: "audio('a.wav').gain(3, { at: 1, d: 1.5 }).mark(2, 'Verse').remove({ at: 4, d: 1 })",
  });
  const shown: (number | null)[] = [];
  const sound = {
    document,
    point: (index: number | null) => {
      shown.push(index);
      return index !== null && index < document.steps().length;
    },
  };
  const steps = createStepsModel(sound);
  const agent = createModelAgent({ allow: () => true });
  agent.register(document);
  agent.register(steps.model);
  const act = (ref: string, action: string, ...args: unknown[]) =>
    agent.act({ steps: [{ action, args, ref }] });
  const entry = () =>
    agent.snapshot().find(({ label }) => label === "Steps") as Record<
      string,
      unknown
    >;
  return { act, document, entry, shown, sound, steps };
}

it("shows each step of the script as it is written, with its words, the markers left to their strip", () => {
  const { sound } = make();
  const [first, second, ...others] = stepsOf(sound);
  expect(first).toMatchObject({
    call: ".gain(3, { at: 1, d: 1.5 })",
    heard: true,
    index: 0,
  });
  expect(first?.words).not.toBe("");
  expect(second).toMatchObject({ call: ".remove({ at: 4, d: 1 })", index: 2 });
  expect(others).toEqual([]);
});

it("says which steps are heard: not one turned off, nor those after the step shown", () => {
  const { document, sound } = make();
  const heard = () => stepsOf(sound).map((step) => step.heard);
  document.turnOff(0);
  expect(heard()).toEqual([false, true]);
  document.turnOn(0);
  document.show(0);
  expect(heard()).toEqual([true, false]);
});

it("is read by an agent, which points at a step and marks it over the sound", async () => {
  const { act, document, entry, shown } = make();
  expect(entry()).toMatchObject({ pointed: null });
  expect((entry().steps as unknown[]).length).toBe(2);
  await act("Steps", "point", 2);
  expect(entry().pointed).toBe(2);
  expect(shown.at(-1)).toBe(2);
  await act("Steps", "clearPoint");
  expect(entry().pointed).toBeNull();
  expect(shown.at(-1)).toBeNull();
  expect((await act("Steps", "point", 5)).error?.message).toContain("0 to 2");
  // The script written again takes the step pointed at away, and so does an undo of it.
  await act("Steps", "point", 0);
  await act("Script", "set", 0, 0, 6);
  expect(document.text()).toContain(".gain(6, { at: 1, d: 1.5 })");
  expect(entry().pointed).toBeNull();
});
