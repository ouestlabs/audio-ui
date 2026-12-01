import { describe, expect, it } from "bun:test";
import { createModelAgent } from "@/models/agent";
import { createModelHistory } from "@/models/history";
import type { ModelChange } from "@/models/model";
import { createSequence } from "@/models/sequence";

const drums = () =>
  createSequence({
    id: "pattern",
    kind: "steps",
    label: "Pattern",
    lanes: [
      { id: "kick", label: "Kick" },
      { id: "snare", label: "Snare" },
    ],
    length: 4,
    step: 0.25,
  });

const melody = () =>
  createSequence({
    id: "melody",
    kind: "notes",
    label: "Melody",
    length: 16,
    range: { max: 84, min: 48 },
    step: 0.25,
  });

const act = (
  sequence: ReturnType<typeof drums>,
  action: string,
  ...args: unknown[]
) => sequence.agent.call(action, args, { reason: action, source: "agent" });

describe("Sequence, its items", () => {
  it("adds steps in bars and by row name, and reads them back that way", () => {
    const pattern = drums();
    const result = act(pattern, "add", [
      { at: "1.1", lane: "Kick" },
      { at: "1.3", lane: "kick" },
      { at: "1.2", lane: "Snare", velocity: 0.6 },
    ]);
    expect(result).toStrictEqual({
      added: ["n1", "n2", "n3"],
      count: 3,
      ok: true,
    });
    expect(pattern.agent.read().items).toStrictEqual([
      { id: "n1", lane: "Kick", length: "1/16", start: "1.1.1", velocity: 0.8 },
      {
        id: "n3",
        lane: "Snare",
        length: "1/16",
        start: "1.2.1",
        velocity: 0.6,
      },
      { id: "n2", lane: "Kick", length: "1/16", start: "1.3.1", velocity: 0.8 },
    ]);
  });

  it("moves, resizes, sets and removes an item by id or by lane and place", () => {
    const pattern = drums();
    act(pattern, "add", { at: "1.1", lane: "Kick" });
    expect(act(pattern, "move", "n1", { at: "1.2", lane: "Snare" }).ok).toBe(
      true
    );
    expect(act(pattern, "resize", { at: "1.2", lane: "Snare" }, "1/8").ok).toBe(
      true
    );
    expect(act(pattern, "set", "n1", { velocity: 0.3 }).ok).toBe(true);
    expect(pattern.get()).toStrictEqual([
      { id: "n1", lane: "snare", length: 0.5, start: 1, velocity: 0.3 },
    ]);
    expect(act(pattern, "remove", "n1").ok).toBe(true);
    expect(pattern.get()).toStrictEqual([]);
  });

  it("says what is wrong, and changes nothing", () => {
    const pattern = drums();
    const outside = act(pattern, "add", { at: "3.1", lane: "Kick" });
    expect(outside.ok ? "" : outside.error).toBe(
      "3.1.1 for 1/16 is outside the sequence, which ends at 2.1.1."
    );
    const lane = act(pattern, "add", { at: "1.1", lane: "Hat" });
    expect(lane.ok ? "" : lane.error).toBe(
      'Pattern takes one of Kick, Snare as its lane. "Hat" is not.'
    );
    const offGrid = act(pattern, "add", { at: 0.1, lane: "Kick" });
    expect(offGrid.ok ? "" : offGrid.error).toBe(
      "1.1.1 is not on the grid of 1/16."
    );
    const missing = act(pattern, "remove", "n9");
    expect(missing.ok ? "" : missing.error).toBe(
      'No item "n9" in Pattern: name one by its id, or by { lane, at }.'
    );
    expect(pattern.get()).toStrictEqual([]);
  });

  it("keeps notes on pitches, by name or MIDI", () => {
    const sequence = melody();
    act(sequence, "add", [
      { at: "1.1", lane: "C4", length: "1/4" },
      { at: "1.2", lane: 64, length: "1/8" },
    ]);
    expect(
      (sequence.agent.read().items as { lane: string; length: string }[]).map(
        (item) => [item.lane, item.length]
      )
    ).toStrictEqual([
      ["C4", "1/4"],
      ["E4", "1/8"],
    ]);
    const low = act(sequence, "add", { at: "1.1", lane: "C1" });
    expect(low.ok ? "" : low.error).toBe(
      'Melody takes a note from C3 to C6, such as "C4" as its lane. "C1" is not.'
    );
  });
});

describe("Sequence, its changes", () => {
  it("makes one commit for a batch of edits, with its source", () => {
    const pattern = drums();
    const commits: ModelChange[] = [];
    pattern.subscribe(
      (change) => change.type === "commit" && commits.push(change)
    );
    act(pattern, "add", [
      { at: "1.1", lane: "Kick" },
      { at: "1.2", lane: "Kick" },
    ]);
    expect(commits.map((change) => change.source)).toStrictEqual(["agent"]);
  });

  it("lets a guard refuse the agent's edits", () => {
    const pattern = drums();
    pattern.guard((_, details) => {
      if (details.source === "agent") {
        details.cancel();
      }
    });
    const result = act(pattern, "add", { at: "1.1", lane: "Kick" });
    expect(result.ok ? "" : result.error).toBe(
      "The change was refused: Pattern stays as it was."
    );
  });

  it("is undone by the models' history, a batch at a time", () => {
    const pattern = drums();
    const history = createModelHistory();
    history.track(pattern);
    act(pattern, "add", [
      { at: "1.1", lane: "Kick" },
      { at: "1.2", lane: "Kick" },
    ]);
    act(pattern, "add", { at: "1.3", lane: "Snare" });
    history.undo();
    expect(pattern.get()).toHaveLength(2);
    history.undoSource("agent");
    expect(pattern.get()).toStrictEqual([]);
  });

  it("selects items, and drops what is removed from the selection", () => {
    const pattern = drums();
    act(pattern, "add", [
      { at: "1.1", lane: "Kick" },
      { at: "1.2", lane: "Kick" },
    ]);
    act(pattern, "select", ["n1", { at: "1.2", lane: "Kick" }]);
    expect(pattern.selection()).toStrictEqual(["n1", "n2"]);
    act(pattern, "remove", "n1");
    expect(pattern.selection()).toStrictEqual(["n2"]);
  });
});

describe("Sequence, as an agent sees it", () => {
  it("reads its grid, length, lanes and items, and takes a turn", async () => {
    const agent = createModelAgent();
    agent.register(drums());
    const result = await agent.act({
      steps: [
        {
          action: "add",
          args: [
            [
              { at: "1.1", lane: "Kick" },
              { at: "1.3", lane: "Kick" },
            ],
          ],
          ref: "Pattern",
        },
      ],
    });
    expect(result.ok).toBe(true);
    expect(agent.snapshot()[0]).toStrictEqual(
      expect.objectContaining({
        actions: ["add", "move", "resize", "remove", "set", "select"],
        component: "sequence",
        count: 2,
        grid: "1/16",
        lanes: ["Kick", "Snare"],
        length: "2.1.1",
      })
    );
  });
});
