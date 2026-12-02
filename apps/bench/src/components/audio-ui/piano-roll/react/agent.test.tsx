import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Timeline } from "@/components/audio-ui/timeline/react";
import {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollStrip,
  PianoRollViewport,
} from ".";

const agent = createAgent();

const notes = [{ id: "a", length: 1, pitch: 60, start: 0 }];

const changes: { source?: string; count: number }[] = [];
const record = (value: unknown[], details: { source?: string }) => {
  changes.push({ count: value.length, source: details.source });
};

afterEach(() => {
  cleanup();
  changes.length = 0;
});

const melody = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Melody");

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

  // The keys beside the roll are a piano with no name of its own.
  it.failing("names every entry it adds to the page", () => {
    render(<Melody />);
    for (const entry of agent
      .snapshot()
      .filter((each) => each.offPage !== true)) {
      expect(entry.label, `${entry.component} ${entry.ref}`).toBeTruthy();
    }
  });

  // The primitive lists `setValue` for the agent, but its api has no such method, so the bridge offers nothing.
  it.failing("replaces the notes, and the app sees it as the agent's", async () => {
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
  });
});
