import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { TimelinePrimitive as Timeline } from "@/components/audio-ui/timeline/react";
import {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollStrip,
  PianoRollViewport,
} from ".";

const agent = createAgent();

const notes = [{ id: "a", length: 1, pitch: 60, start: 0 }];

let refuse = false;
const changes: { source?: string; count: number }[] = [];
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
    <Timeline.Root aria-label="Arrangement" duration={8}>
      <PianoRoll
        aria-label="Melody"
        defaultValue={notes}
        onValueChange={record as never}
      >
        <PianoRollViewport>
          <PianoRollStrip lead={<PianoRollKeys />}>
            <PianoRollGrid aria-label="Notes" />
          </PianoRollStrip>
        </PianoRollViewport>
      </PianoRoll>
    </Timeline.Root>
  );
}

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
    let result: Awaited<ReturnType<typeof agent.act>> | undefined;
    await act(async () => {
      result = await agent.act({
        steps: [
          {
            action: "setValue",
            args: [[...notes, { id: "b", length: 1, pitch: 64, start: 2 }]],
            ref: "Melody",
          },
        ],
      });
    });
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(changes).toStrictEqual([{ count: 2, source: "agent" }]);
    expect(valueOf()).toHaveLength(2);
  });

  it("keeps the notes it is given on the roll", async () => {
    render(<Melody />);
    await act(async () => {
      await agent.act({
        steps: [
          {
            action: "setValue",
            args: [[{ id: "z", length: 99, pitch: 200, start: 50 }]],
            ref: "Melody",
          },
        ],
      });
    });
    const [note] = valueOf();
    expect(note?.pitch).toBe(72);
    expect(note?.start).toBeGreaterThanOrEqual(0);
    expect((note?.start ?? 0) + (note?.length ?? 0)).toBeLessThanOrEqual(8);
  });

  it("brings the app's refusal back, and keeps the notes", async () => {
    refuse = true;
    render(<Melody />);
    let result: Awaited<ReturnType<typeof agent.act>> | undefined;
    await act(async () => {
      result = await agent.act({
        steps: [{ action: "setValue", args: [[]], ref: "Melody" }],
      });
    });
    expect(result?.ok).toBe(false);
    expect(melody()?.value).toStrictEqual(notes);
  });
});
