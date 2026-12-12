import { describe, expect, it } from "bun:test";
import { createModelAgent } from "../agent";
import { createModelHistory } from "../history";
import type { ModelChange } from "../model";
import {
  clipEdits,
  createSequence,
  type RollNote,
  rollChange,
  rollEdits,
  rollNotesOf,
  stepChange,
  stepGridOf,
  tracksOf,
  unfoldSteps,
} from ".";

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

describe("Sequence, as a grid of steps changes it", () => {
  /** The grid as it stands, with the step of `row` at `step` turned on. */
  const withStep = (
    pattern: ReturnType<typeof drums>,
    row: number,
    step: number
  ) =>
    stepGridOf(pattern).pattern.map((cells, index) =>
      cells.map((on, at) => on || (index === row && at === step))
    );

  it("makes a stroke one commit and one step of undo, ended by the grid's commit; a key one at once", () => {
    const pattern = drums();
    const history = createModelHistory();
    history.track(pattern);
    const commits: ModelChange[] = [];
    pattern.subscribe(
      (change) => change.type === "commit" && commits.push(change)
    );
    const pointer = { source: "pointer" as const };
    stepChange(pattern, withStep(pattern, 0, 0), undefined, {
      ...pointer,
      reason: "press",
    });
    stepChange(pattern, withStep(pattern, 0, 1), undefined, {
      ...pointer,
      reason: "paint",
    });
    expect(commits).toStrictEqual([]);
    pattern.end();
    expect(commits).toHaveLength(1);
    stepChange(pattern, withStep(pattern, 1, 4), undefined, {
      reason: "keyboard",
      source: "keyboard",
    });
    expect(commits).toHaveLength(2);
    history.undo();
    expect(pattern.get()).toHaveLength(2);
    history.undo();
    expect(pattern.get()).toStrictEqual([]);
  });

  it("sets a step's velocity as it is dragged, keeping the steps", () => {
    const pattern = drums();
    stepChange(pattern, withStep(pattern, 1, 4), undefined, {
      reason: "keyboard",
      source: "keyboard",
    });
    const { pattern: steps, velocities } = stepGridOf(pattern);
    const softer = velocities.map((row, index) =>
      row.map((velocity, at) => (index === 1 && at === 4 ? 0.4 : velocity))
    );
    stepChange(pattern, steps, softer, { reason: "drag", source: "pointer" });
    pattern.end();
    expect(pattern.get().map((item) => item.velocity)).toStrictEqual([0.4]);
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
    expect(result.steps[0]?.changes).toHaveLength(1);
    expect(agent.snapshot()[0]).toStrictEqual(
      expect.objectContaining({
        actions: ["add", "move", "resize", "split", "remove", "set", "select"],
        component: "sequence",
        count: 2,
        grid: "1/16",
        lanes: ["Kick", "Snare"],
        length: "2.1.1",
      })
    );
  });
});

describe("Sequence, as a piano roll and an envelope take it", () => {
  it("takes a roll's drag as one gesture, one commit when the roll commits it", () => {
    const sequence = melody();
    act(sequence, "add", [{ at: "1.1", lane: "C4", length: "1/4" }]);
    const commits: ModelChange[] = [];
    sequence.subscribe((change) => {
      if (change.type === "commit") {
        commits.push(change);
      }
    });
    const [note] = rollNotesOf(sequence) as [RollNote];
    const origin = { reason: "drag", source: "mouse" };
    rollChange(sequence, [{ ...note, pitch: 61 }], origin);
    rollChange(sequence, [{ ...note, pitch: 62 }], origin);
    expect(commits).toHaveLength(0);
    sequence.end();
    expect(commits).toHaveLength(1);
    expect(rollNotesOf(sequence)[0]?.pitch).toBe(62);
    // A key's change is one at once.
    rollChange(sequence, [{ ...note, pitch: 64 }], {
      reason: "keyboard",
      source: "keyboard",
    });
    expect(commits).toHaveLength(2);
  });

  it("gives a piano roll its notes, and takes its edits as one batch", () => {
    const sequence = melody();
    act(sequence, "add", [
      { at: "1.1", lane: "C4", length: "1/4" },
      { at: "1.2", lane: "E4", length: "1/4" },
    ]);
    const notes = rollNotesOf(sequence);
    expect(notes[0]).toStrictEqual({
      id: "n1",
      length: 1,
      pitch: 60,
      start: 0,
      velocity: 0.8,
    });
    const next = [
      { ...(notes[0] as RollNote), pitch: 62 },
      { id: "fresh", length: 0.5, pitch: 67, start: 2, velocity: 1 },
    ];
    const edits = rollEdits(sequence, next);
    expect(edits.map((edit) => edit.type)).toStrictEqual([
      "set",
      "add",
      "remove",
    ]);
    expect(sequence.edit(edits).ok).toBe(true);
    expect(
      (sequence.agent.read().items as { lane: string }[]).map(
        (item) => item.lane
      )
    ).toStrictEqual(["D4", "G4"]);
  });

  it("keeps a note's chance, its deviation and whether it is active through the roll's edits and an agent, each said only when it is not as a note is unsaid", () => {
    const sequence = melody();
    act(sequence, "add", [
      { at: "1.1", chance: 0.5, lane: "C4", length: "1/4" },
    ]);
    const first = () => rollNotesOf(sequence)[0] as RollNote;
    expect(first().chance).toBe(0.5);
    // The roll strays and deactivates it, then moves it: nothing is lost.
    sequence.edit(
      rollEdits(sequence, [{ ...first(), deviation: -0.25, muted: true }])
    );
    sequence.edit(rollEdits(sequence, [{ ...first(), pitch: 62 }]));
    expect(first()).toMatchObject({
      chance: 0.5,
      deviation: -0.25,
      muted: true,
      pitch: 62,
    });
    expect(sequence.agent.read().items).toMatchObject([
      { active: false, chance: 0.5, deviation: -0.25, lane: "D4" },
    ]);
    // Always played, never straying and active again: said no more.
    const plain = { id: "n1", length: 1, pitch: 62, start: 0, velocity: 0.8 };
    sequence.edit(
      rollEdits(sequence, [
        { ...first(), chance: 1, deviation: 0, muted: false },
      ])
    );
    expect(first()).toStrictEqual(plain);
    // An agent's set, the same.
    act(sequence, "set", "n1", { active: false, chance: 0.25 });
    expect(first()).toMatchObject({ chance: 0.25, muted: true });
    act(sequence, "set", "n1", { active: true, chance: 1 });
    expect(first()).toStrictEqual(plain);
  });

  it("takes a note anywhere in time, as a roll draws one on a triplet or with the snap off: the grid pulls notes, and holds none", () => {
    const sequence = melody();
    const third = 1 / 3;
    expect(
      sequence.edit(
        rollEdits(sequence, [
          { id: "t", length: third, pitch: 60, start: third, velocity: 0.8 },
        ])
      ).ok
    ).toBe(true);
    expect(rollNotesOf(sequence)[0]).toMatchObject({
      length: third,
      start: third,
    });
  });
});

describe("Sequence of clips, as an arrangement holds them", () => {
  const song = () =>
    createSequence(
      {
        id: "song",
        kind: "clips",
        label: "Song",
        lanes: [
          { id: "bass", label: "Bass" },
          { id: "keys", label: "Keys" },
        ],
        length: 32,
        step: 1,
      },
      {
        items: [
          { id: "groove", lane: "bass", length: 16, name: "Groove", start: 8 },
          { id: "chords", lane: "keys", length: 8, name: "Chords", start: 16 },
        ],
      }
    );
  const call = (
    sequence: ReturnType<typeof song>,
    action: string,
    ...args: unknown[]
  ) => sequence.agent.call(action, args, { reason: action, source: "agent" });
  const placed = (sequence: ReturnType<typeof song>) =>
    sequence
      .get()
      .map((item) => [
        item.id,
        item.lane,
        item.start,
        item.length,
        item.offset ?? 0,
      ]);

  it("splits a clip, the second half playing on from where it was in the source", () => {
    const sequence = song();
    expect(call(sequence, "split", "groove", "4.1").ok).toBe(true);
    expect(placed(sequence)).toStrictEqual([
      ["groove", "bass", 8, 4, 0],
      ["n3", "bass", 12, 12, 4],
      ["chords", "keys", 16, 8, 0],
    ]);
  });

  it("plays one clip at a time on a track: a clip placed over another splits it around itself", () => {
    const sequence = song();
    call(sequence, "move", "chords", { at: "4.1", lane: "Bass" });
    expect(placed(sequence)).toStrictEqual([
      ["groove", "bass", 8, 4, 0],
      ["chords", "bass", 12, 8, 0],
      ["n3", "bass", 20, 4, 12],
    ]);
  });

  it("resolves a drag only when it ends, in one commit", () => {
    const sequence = song();
    const commits: ModelChange[] = [];
    sequence.subscribe(
      (change) => change.type === "commit" && commits.push(change)
    );
    sequence.begin({ source: "mouse" });
    sequence.edit(clipEdits(sequence, "chords", { lane: "bass", start: 4 }));
    sequence.edit(clipEdits(sequence, "chords", { start: 6 }));
    expect(sequence.get()).toHaveLength(2);
    sequence.end();
    expect(commits).toHaveLength(1);
    expect(placed(sequence)).toStrictEqual([
      ["chords", "bass", 6, 8, 0],
      ["groove", "bass", 14, 10, 6],
    ]);
  });

  it("lays the clips out by track, as a timeline draws them", () => {
    expect(
      tracksOf(song()).map((track) => [
        track.label,
        track.clips.map((clip) => clip.name),
      ])
    ).toStrictEqual([
      ["Bass", ["Groove"]],
      ["Keys", ["Chords"]],
    ]);
  });
});

describe("rows of their own lengths", () => {
  const rows = () =>
    createSequence(
      {
        id: "beat",
        kind: "steps",
        label: "Beat",
        lanes: [
          { id: "kick", label: "Kick" },
          { id: "hat", label: "Hat", steps: 3 },
        ],
        length: 2,
        step: 0.25,
      },
      {
        items: [
          { id: "k", lane: "kick", length: 0.25, start: 0 },
          { id: "h", lane: "hat", length: 0.25, start: 0.25 },
        ],
      }
    );

  it("draws a row as long as it plays", () => {
    const grid = stepGridOf(rows());
    expect(grid.pattern.map((row) => row.length)).toStrictEqual([8, 3]);
    expect(grid.pattern[1]).toStrictEqual([false, true, false]);
  });

  it("refuses a step past a row's end", () => {
    const beat = rows();
    const done = beat.edit([
      { item: { lane: "hat", length: 0.25, start: 0.75 }, type: "add" },
    ]);
    expect(done.ok).toBe(false);
    expect(
      beat.edit([
        { item: { lane: "hat", length: 0.25, start: 0.5 }, type: "add" },
      ]).ok
    ).toBe(true);
  });

  it("plays a short row again from its own end, starting again with the sequence", () => {
    const played = unfoldSteps(rows())
      .filter((item) => item.lane === "hat")
      .map((item) => [item.id, item.start]);
    // Every three sixteenths across two beats: the second sixteenth of each turn.
    expect(played).toStrictEqual([
      ["h", 0.25],
      ["h@1", 1],
      ["h@2", 1.75],
    ]);
  });
});
