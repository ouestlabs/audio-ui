import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { PianoRoll } from "@/registry/primitives/piano-roll/react/index.tsx";

const agent = createAgent();

const notes = [{ id: "a", length: 1, pitch: 60, start: 0 }];

let refuse = false;
const changes: { count: number; source?: string }[] = [];
const record = (
  value: unknown[],
  details: { cancel: () => void; source?: string }
) => {
  changes.push({ count: value.length, source: details.source });
  if (refuse) {
    details.cancel();
  }
};

afterEach(() => {
  cleanup();
  refuse = false;
  changes.length = 0;
});

const melody = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Melody");

const valueOf = () =>
  (melody()?.value ?? []) as { length: number; pitch: number; start: number }[];

function Melody() {
  return (
    <PianoRoll.Root
      aria-label="Melody"
      defaultValue={notes}
      duration={8}
      maxPitch={72}
      minPitch={48}
      onValueChange={record as never}
    >
      <PianoRoll.Grid aria-label="Notes">
        <PianoRoll.Notes>
          {(note) => <PianoRoll.Note note={note} />}
        </PianoRoll.Notes>
      </PianoRoll.Grid>
    </PianoRoll.Root>
  );
}

const setValue = async (value: unknown[]) => {
  let result: Awaited<ReturnType<typeof agent.act>> | undefined;
  await act(async () => {
    result = await agent.act({
      steps: [{ action: "setValue", args: [value], ref: "Melody" }],
    });
  });
  return result;
};

describe("the piano roll, as an agent sees it", () => {
  it("is one named control that reads its notes and its selection", () => {
    render(<Melody />);
    expect(melody()).toMatchObject({
      component: "piano-roll",
      selection: [],
      value: notes,
    });
  });

  it("names every entry it adds to the page", () => {
    render(<Melody />);
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });

  it("replaces the notes, and the app sees it as the agent's", async () => {
    render(<Melody />);
    const result = await setValue([
      ...notes,
      { id: "b", length: 1, pitch: 64, start: 2 },
    ]);
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(changes).toStrictEqual([{ count: 2, source: "agent" }]);
    expect(valueOf()).toHaveLength(2);
  });

  it("keeps the notes it is given on the roll", async () => {
    render(<Melody />);
    await setValue([{ id: "z", length: 99, pitch: 200, start: 50 }]);
    const [note] = valueOf();
    expect(note?.pitch).toBe(72);
    expect(note?.start).toBeGreaterThanOrEqual(0);
    expect((note?.start ?? 0) + (note?.length ?? 0)).toBeLessThanOrEqual(8);
  });

  it("brings the app's refusal back, and keeps the notes", async () => {
    refuse = true;
    render(<Melody />);
    const result = await setValue([]);
    expect(result?.ok).toBe(false);
    expect(melody()?.value).toStrictEqual(notes);
  });
});
