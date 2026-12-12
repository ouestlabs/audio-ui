import { describe, expect, it } from "bun:test";
import { createModelAgent } from "../agent";
import { createTrigger, type TriggerEvent } from ".";

const keys = () =>
  createTrigger({ id: "keys", kind: "notes", label: "Keys", max: 72, min: 60 });
const pads = () =>
  createTrigger({
    id: "drums",
    kind: "pads",
    label: "Drums",
    pads: [
      { id: "kick", label: "Kick" },
      { id: "snare", label: "Snare" },
    ],
  });

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("Trigger, its keys", () => {
  it("takes a note by name or by MIDI pitch, and names it", () => {
    const trigger = keys();
    expect(trigger.resolve("C4")).toBe(60);
    expect(trigger.resolve("c#4")).toBe(61);
    expect(trigger.resolve("Eb4")).toBe(63);
    expect(trigger.resolve(64)).toBe(64);
    expect(trigger.resolve("67")).toBe(67);
    expect(trigger.resolve("C6")).toBeUndefined();
    expect(trigger.resolve("H2")).toBeUndefined();
    expect(trigger.nameOf(61)).toBe("C#4");
  });

  it("holds what is pressed until it is released, and tells an engine", () => {
    const trigger = keys();
    const heard: TriggerEvent[] = [];
    trigger.onNote((event) => heard.push(event));
    trigger.press("C4", 0.9, { source: "mouse" });
    trigger.press("E4");
    expect(trigger.held()).toStrictEqual([
      { target: 60, velocity: 0.9 },
      { target: 64, velocity: 0.8 },
    ]);
    trigger.release("C4");
    expect(trigger.held()).toStrictEqual([{ target: 64, velocity: 0.8 }]);
    expect(heard.map((event) => [event.type, event.target])).toStrictEqual([
      ["on", 60],
      ["on", 64],
      ["off", 60],
    ]);
    expect(heard[0]?.source).toBe("mouse");
  });

  it("keeps the same held array until something changes, for a view", () => {
    const trigger = keys();
    const before = trigger.held();
    expect(trigger.held()).toBe(before);
    trigger.press(60);
    expect(trigger.held()).not.toBe(before);
  });

  it("refuses a note it has no key for, or a velocity out of range, and says what it takes", () => {
    const trigger = keys();
    const missing = trigger.press("C2");
    expect(missing.ok ? "" : missing.error).toBe(
      'Keys has the notes C4 to C5, by name ("C4") or MIDI pitch (60). "C2" is none of them.'
    );
    const hard = trigger.press("C4", 3);
    expect(hard.ok ? "" : hard.error).toContain("Velocity is how hard");
    expect(trigger.held()).toStrictEqual([]);
  });

  it("lets a guard keep a strike silent", () => {
    const trigger = keys();
    trigger.guard((_, details) => {
      if (details.source === "agent") {
        details.cancel();
      }
    });
    const result = trigger.press("C4", 0.8, { source: "agent" });
    expect(result.ok ? "" : result.error).toBe(
      "The strike was refused: C4 stays silent."
    );
    expect(trigger.press("C4", 0.8, { source: "keyboard" }).ok).toBe(true);
  });

  it("plays a note for a duration, then lets it go", async () => {
    const trigger = keys();
    expect(trigger.playNote("G4", 0.7, 0.01).ok).toBe(true);
    expect(trigger.held()).toStrictEqual([{ target: 67, velocity: 0.7 }]);
    await wait(30);
    expect(trigger.held()).toStrictEqual([]);
  });
});

describe("Trigger, its pads", () => {
  it("takes a pad by id or by name", () => {
    const trigger = pads();
    expect(trigger.press("Snare").ok).toBe(true);
    expect(trigger.held()).toStrictEqual([{ target: "snare", velocity: 0.8 }]);
    expect(trigger.nameOf("kick")).toBe("Kick");
  });

  it("takes a pad by the MIDI note that strikes it, and says so when it refuses", () => {
    const trigger = createTrigger({
      id: "kit",
      kind: "pads",
      label: "Kit",
      pads: [
        { id: "kick", label: "Kick", note: 36 },
        { id: "snare", label: "Snare", note: 38 },
      ],
    });
    expect(trigger.resolve(38)).toBe("snare");
    expect(trigger.resolve("36")).toBe("kick");
    expect(trigger.resolve(37)).toBeUndefined();
    expect(pads().resolve(36)).toBeUndefined();
    expect(trigger.press("Cowbell")).toStrictEqual({
      error:
        'Kit has the pads Kick, Snare, by name ("Kick") or MIDI note (36). "Cowbell" is none of them.',
      ok: false,
    });
  });
});

describe("Trigger, its pads changing", () => {
  it("takes the pads it is given, and lets go of a pad held that goes", () => {
    const trigger = createTrigger({
      id: "kit",
      kind: "pads",
      label: "Kit",
      pads: [
        { id: "kick", label: "Kick", note: 36 },
        { id: "snare", label: "Snare", note: 38 },
      ],
    });
    const heard: string[] = [];
    trigger.onNote((event) => heard.push(`${event.type} ${event.target}`));
    let told = 0;
    trigger.subscribe(() => {
      told += 1;
    });
    trigger.press("Snare");
    trigger.setPads([
      { id: "kick", label: "Kick", note: 36 },
      { id: "clap", label: "Clap", note: 39 },
    ]);
    expect(heard).toStrictEqual(["on snare", "off snare"]);
    expect(trigger.held()).toStrictEqual([]);
    expect(trigger.resolve("Clap")).toBe("clap");
    expect(trigger.resolve(39)).toBe("clap");
    expect(trigger.resolve("Snare")).toBeUndefined();
    expect(trigger.spec.kind === "pads" && trigger.spec.pads).toHaveLength(2);
    expect(told).toBeGreaterThan(2);
  });
});

describe("Trigger, as an agent sees it", () => {
  it("lists its range, what is held, and plays a note", async () => {
    const agent = createModelAgent();
    const trigger = keys();
    agent.register(trigger);
    expect(agent.snapshot()).toStrictEqual([
      {
        actions: ["playNote", "press", "release"],
        component: "keys",
        held: [],
        kind: "notes",
        label: "Keys",
        range: "C4 to C5",
        ref: "keys",
        velocity: 0.8,
      },
    ]);
    const result = await agent.act({
      steps: [{ action: "playNote", args: ["E4", 0.6, 0.01], ref: "Keys" }],
    });
    expect(result.ok).toBe(true);
    expect(trigger.held()).toStrictEqual([{ target: 64, velocity: 0.6 }]);
    await wait(30);
    expect(trigger.held()).toStrictEqual([]);
  });

  it("lists the pads as items", () => {
    const agent = createModelAgent();
    agent.register(pads());
    expect(agent.snapshot()[0]?.items).toStrictEqual([
      { label: "Kick", value: "kick" },
      { label: "Snare", value: "snare" },
    ]);
  });
});
