import { describe, expect, test } from "bun:test";
import type { Sequence } from "@/models/sequence";
import { DEVICE_LIBRARY } from "@/registry/lib/devices/device-library";
import {
  choosePadsStruck,
  createKit,
  KIT,
  KIT_RACK,
  KIT_TRACK,
  type Kit,
  PATTERN,
  stepsRecorded,
  swungStart,
} from "@/registry/lib/drums/drum-machine";

/** The state of the instrument of the row `id`, as its chain holds it. */
const synthOf = (kit: Pick<Kit, "rows">, id: string) =>
  kit.rows().find((row) => row.id === id)?.devices[0]?.state;

/** Where the steps of the pad `lane` start, in beats. */
const startsOf = (pattern: Pick<Sequence, "get">, lane: string) =>
  pattern
    .get()
    .filter((item) => item.lane === lane)
    .map((item) => item.start)
    .sort((a, b) => a - b);

describe("createKit", () => {
  test("makes the pattern two bars and one again, the steps past its end taken away in the same step of undo", () => {
    const { history, length, meter, pattern } = createKit();
    length.set(32);
    expect(meter.length()).toBe(8);
    pattern.edit([
      {
        item: { lane: "kit-kick", length: 0.25, start: 4, velocity: 0.8 },
        type: "add",
      },
    ]);
    expect(startsOf(pattern, "kit-kick")).toStrictEqual([0, 2, 4]);
    length.set(16);
    expect(meter.length()).toBe(4);
    expect(startsOf(pattern, "kit-kick")).toStrictEqual([0, 2]);
    history.undo();
    expect(length.get()).toBe(32);
    expect(startsOf(pattern, "kit-kick")).toStrictEqual([0, 2, 4]);
  });

  test("brings the playhead into the pattern when it shortens under it", () => {
    const { length, transport } = createKit();
    length.set(32);
    transport.seek("2.2");
    length.set(16);
    expect(transport.beat()).toBe(1);
  });

  test("loads a kit as it is chosen, one step of undo with every row's sound", () => {
    const kit = createKit();
    const tune = () => synthOf(kit, "kit-kick")?.tune;
    const studio = tune();
    kit.kitPreset.set("deep");
    expect(tune()).not.toBe(studio);
    kit.history.undo();
    expect(kit.kitPreset.get()).toBe("studio");
    expect(tune()).toBe(studio);
  });

  test("puts the registry's rows back as a kit is chosen: rows taken away come back, rows added go with their steps and lengths, one step of undo", () => {
    const kit = createKit();
    kit.rowsEditor.remove("Rim");
    kit.rowsEditor.duplicate("Clap");
    kit.rowsEditor.rename("Kick", "Boom");
    const added = String(kit.rows().find((row) => row.name === "Clap 2")?.id);
    kit.rowsEditor.length("Clap 2", 5);
    kit.pattern.edit([
      {
        item: { lane: added, length: 0.25, start: 1, velocity: 0.8 },
        type: "add",
      },
    ]);
    const names = kit.rows().map((row) => row.name);
    kit.kitPreset.set("deep");
    expect(kit.rows().map((row) => row.name)).toStrictEqual(
      KIT.chains.map((chain) => chain.name)
    );
    expect(kit.pattern.get().some((item) => item.lane === added)).toBe(false);
    expect(kit.rowLengths.get()[added]).toBeUndefined();
    expect(kit.chosen.get()).toBe("kit-kick");
    kit.history.undo();
    expect(kit.kitPreset.get()).toBe("studio");
    expect(kit.rows().map((row) => row.name)).toStrictEqual(names);
    expect(kit.pattern.get().some((item) => item.lane === added)).toBe(true);
    expect(kit.rowLengths.get()[added]).toBe(5);
  });

  test("loads a beat as it is chosen, its steps and its length, one step of undo", () => {
    const { beatPreset, history, length, pattern } = createKit();
    beatPreset.set("two-bars");
    expect(length.get()).toBe(32);
    expect(startsOf(pattern, "kit-kick")).toStrictEqual([0, 2, 4, 6]);
    history.undo();
    expect(beatPreset.get()).toBe("backbeat");
    expect(length.get()).toBe(16);
    expect(startsOf(pattern, "kit-kick")).toStrictEqual([0, 2]);
  });

  test("starts from the kit and the beat asked for, with nothing to undo", () => {
    const { beatPreset, history, kitPreset, length } = createKit(undefined, {
      beat: "two-bars",
      kit: "tight",
    });
    expect(kitPreset.get()).toBe("tight");
    expect(beatPreset.get()).toBe("two-bars");
    expect(length.get()).toBe(32);
    expect(history.canUndo()).toBe(false);
  });
});

describe("the rows", () => {
  test("are the chains of a drum rack on the kit's track, the pattern's lanes, the pads and the row chosen following them", () => {
    const kit = createKit();
    const done = kit.chains.duplicateChain(KIT_TRACK, KIT_RACK, "kit-snare");
    expect(done).toMatchObject({ name: "Snare 2", ok: true });
    const copy = String((done as { chain?: string }).chain);
    const lanes = kit.pattern.lanes().map((lane) => lane.label);
    expect(lanes.slice(0, 4)).toStrictEqual([
      "Kick",
      "Rim",
      "Snare",
      "Snare 2",
    ]);
    expect(kit.pads.resolve("Snare 2")).toBe(copy);
    expect(kit.chosen.set(copy).ok).toBe(true);
    // A row moved to the top is the pattern's first row, and the pads' first.
    kit.chains.moveChain(KIT_TRACK, KIT_RACK, copy, 0);
    expect(kit.pattern.lanes()[0]?.id).toBe(copy);
    expect(
      kit.pads.spec.kind === "pads" ? kit.pads.spec.pads[0]?.id : undefined
    ).toBe(copy);
  });

  test("take their steps away with them in the same step of undo, which brings both back", () => {
    const kit = createKit();
    const steps = () =>
      kit.pattern.get().filter((item) => item.lane === "kit-kick").length;
    expect(steps()).toBe(2);
    kit.chosen.set("kit-kick");
    kit.chains.removeChain(KIT_TRACK, KIT_RACK, "kit-kick");
    expect(kit.rows().some((row) => row.id === "kit-kick")).toBe(false);
    expect(steps()).toBe(0);
    // The row chosen went: the first row is chosen.
    expect(kit.chosen.get()).toBe(kit.rows()[0]?.id ?? "");
    kit.history.undo();
    expect(kit.rows()[0]?.id).toBe("kit-kick");
    expect(steps()).toBe(2);
  });

  test("keep their controls on their chains: a knob turned is a step of undo there, and an undo turns it back", () => {
    const kit = createKit();
    const controls = kit.controlsOf("kit-snare");
    const tune = controls?.controls.parameter("tune");
    const before = synthOf(kit, "kit-snare")?.tune;
    tune?.begin({ reason: "drag", source: "mouse" });
    tune?.set(3);
    tune?.set(5);
    tune?.end();
    expect(synthOf(kit, "kit-snare")?.tune).toBe(5);
    controls?.pan.set(-0.5);
    expect(kit.rows().find((row) => row.id === "kit-snare")?.mix?.pan).toBe(
      -0.5
    );
    kit.history.undo();
    expect(controls?.pan.get()).toBe(0);
    kit.history.undo();
    expect(synthOf(kit, "kit-snare")?.tune).toBe(before);
    expect(tune?.get()).toBe(before);
  });

  test("load a beat on the rows it names that there are", () => {
    const kit = createKit();
    kit.chains.removeChain(KIT_TRACK, KIT_RACK, "kit-kick");
    kit.beatPreset.set("four-on-the-floor");
    expect(kit.pattern.get().some((item) => item.lane === "kit-kick")).toBe(
      false
    );
    expect(kit.pattern.get().some((item) => item.lane === "kit-clap")).toBe(
      true
    );
  });
});

describe("the rows, as menus and the agent edit them", () => {
  const names = (kit: Pick<Kit, "rows">) => kit.rows().map((row) => row.name);

  test("adds a row of a Drum Synth's voice, on the first note no row answers, named apart, one step of undo", () => {
    const kit = createKit();
    const done = kit.rowsEditor.add("clap");
    expect(done).toMatchObject({ name: "Clap 2", note: 40, ok: true });
    const row = kit.rows().at(-1);
    expect(row?.devices[0]?.state.voice).toBe("clap");
    expect(kit.pads.resolve("Clap 2")).toBe(row?.id ?? "");
    kit.history.undo();
    expect(names(kit)).not.toContain("Clap 2");
  });

  test("adds an instrument of the library as a row, in a kit that knows it", () => {
    const kit = createKit(
      undefined,
      {},
      {
        devices: new Map(
          DEVICE_LIBRARY.map((entry) => [entry.device.id, entry.device])
        ),
      }
    );
    expect(kit.rowsEditor.sounds().map((each) => each.label)).toContain(
      "Poly Synth"
    );
    expect(kit.rowsEditor.add("Poly Synth").ok).toBe(true);
    expect(kit.rows().at(-1)?.devices[0]?.device).toBe("audioui.poly-synth");
    expect(createKit().rowsEditor.add("Poly Synth").ok).toBe(false);
  });

  test("renames a row to a name no other has, copies, moves and mixes it", () => {
    const kit = createKit();
    expect(kit.rowsEditor.rename("Rim", "Snare").ok).toBe(false);
    expect(kit.rowsEditor.rename("Rim", "Stick").ok).toBe(true);
    expect(kit.rowsEditor.duplicate("Stick")).toMatchObject({
      name: "Stick 2",
      ok: true,
    });
    kit.rowsEditor.move("Stick 2", 0);
    expect(names(kit).slice(0, 3)).toStrictEqual(["Stick 2", "Kick", "Stick"]);
    kit.rowsEditor.move("Kick", "up");
    expect(names(kit)[0]).toBe("Kick");
    kit.rowsEditor.mix("Kick", { gain: 3, muted: true, pan: -0.25 });
    expect(kit.rows()[0]?.mix).toStrictEqual({
      gain: 2,
      muted: true,
      pan: -0.25,
      soloed: false,
    });
  });

  test("gives a row another voice, its other settings kept, and keeps the last row", () => {
    const kit = createKit();
    const snare = () => kit.rows().find((row) => row.name === "Snare");
    kit
      .controlsOf(snare()?.id ?? "")
      ?.controls.parameter("tune")
      .set(4);
    expect(kit.rowsEditor.sound("Snare", "Clap").ok).toBe(true);
    expect(snare()?.devices[0]?.state).toMatchObject({
      tune: 4,
      voice: "clap",
    });
    for (const name of names(kit).slice(1)) {
      kit.rowsEditor.remove(name);
    }
    expect(names(kit)).toStrictEqual(["Kick"]);
    expect(kit.rowsEditor.remove("Kick").ok).toBe(false);
  });

  test("are read by the agent, each with its note, its sound and its mix", () => {
    const kit = createKit();
    const read = kit.rowsEditor.agent.read() as {
      rows: { name: string; note: number; sound: string }[];
      sounds: string[];
    };
    expect(read.rows[0]).toMatchObject({
      name: "Kick",
      note: 36,
      sound: "Drum Synth, Kick",
    });
    expect(read.sounds).toContain("Closed hat");
    expect(
      kit.rowsEditor.agent.call("add", ["Rim", "Side stick"], {
        reason: "agent",
        source: "agent",
      })
    ).toMatchObject({ name: "Side stick", ok: true });
  });
});

describe("the rows' effects", () => {
  const room = (kit: Pick<Kit, "rows">) =>
    kit
      .rows()
      .find((row) => row.name === "Snare")
      ?.devices.find((device) => !device.instrument)?.state;

  test("are set by the effect's name, one step of undo, and read with the rows", () => {
    const kit = createKit();
    const mix = room(kit)?.mix;
    expect(kit.rowsEditor.effect("Snare", "reverb", { mix: 40 }).ok).toBe(true);
    expect(room(kit)?.mix).toBe(40);
    const read = kit.rowsEditor.agent.read() as {
      rows: {
        effects?: { name: string; settings: { mix?: unknown } }[];
        name: string;
      }[];
    };
    const snare = read.rows.find((row) => row.name === "Snare");
    expect(snare?.effects?.[0]?.name).toBe("Reverb");
    expect(snare?.effects?.[0]?.settings.mix).toBe(40);
    expect(
      read.rows.find((row) => row.name === "Kick")?.effects
    ).toBeUndefined();
    kit.history.undo();
    expect(room(kit)?.mix).toBe(mix);
  });

  test("refuse a row with no such effect, and say which it has", () => {
    const kit = createKit();
    const none = kit.rowsEditor.effect("Kick", "Reverb", { mix: 40 });
    expect(none.ok).toBe(false);
    const other = kit.rowsEditor.effect("Snare", "Delay", { mix: 40 });
    expect(other).toMatchObject({ ok: false });
    expect(String((other as { error?: string }).error)).toContain("Reverb");
  });
});

describe("the rows' recordings", () => {
  const recording = (name: string) => ({
    channels: [new Float32Array(480).fill(0.5)],
    name,
    sampleRate: 48_000,
  });

  test("a row plays a recording in place of its instrument, named after it, one step of undo", () => {
    const kit = createKit();
    kit.recordings.add(recording("Shaker"));
    expect(kit.rowsEditor.sample("Rim", "Shaker").ok).toBe(true);
    const [, row] = kit.rows();
    expect(row?.name).toBe("Shaker");
    expect(row?.devices.some((device) => device.instrument)).toBe(false);
    expect(row?.pad?.sound).toMatchObject({ kind: "sample", tune: 0 });
    expect(kit.rowsEditor.agent.read()).toMatchObject({
      recordings: ["Shaker"],
    });
    kit.history.undo();
    expect(kit.rows()[1]?.name).toBe("Rim");
    expect(kit.rows()[1]?.devices[0]?.device).toBe("audioui.drum-synth");
  });

  test("tunes a row's recording and sets its decay, held to their ranges, and refuses a row that plays none", () => {
    const kit = createKit();
    kit.recordings.add(recording("Shaker"));
    kit.rowsEditor.sample("Rim", "Shaker");
    kit.rowsEditor.setSample("Shaker", { decay: 40, tune: -3 });
    expect(kit.rows()[1]?.pad?.sound).toMatchObject({ decay: 10, tune: -3 });
    expect(kit.rowsEditor.setSample("Kick", { tune: 2 }).ok).toBe(false);
  });

  test("adds a row playing a recording by its name, and turns one back into an instrument", () => {
    const kit = createKit();
    kit.recordings.add(recording("Shaker"));
    const done = kit.rowsEditor.add("Shaker");
    expect(done).toMatchObject({ name: "Shaker", ok: true });
    expect(kit.rowsEditor.sound("Shaker", "Kick").ok).toBe(true);
    expect(kit.rows().at(-1)?.devices[0]?.state.voice).toBe("kick");
    expect(kit.rowsEditor.sample("Kick", "Nothing").ok).toBe(false);
  });
});

describe("the rows' own lengths", () => {
  const startsOn = (kit: Pick<Kit, "pattern">, lane: string) =>
    kit.pattern
      .get()
      .filter((item) => item.lane === lane)
      .map((item) => item.start)
      .sort((a, b) => a - b);

  test("a row plays its own steps, its steps past its end taken away in the same step of undo", () => {
    const kit = createKit();
    expect(startsOn(kit, "kit-closed-hat")).toStrictEqual([
      0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5,
    ]);
    expect(kit.rowsEditor.length("Closed Hat", 6).ok).toBe(true);
    expect(
      kit.pattern.lanes().find((lane) => lane.id === "kit-closed-hat")?.steps
    ).toBe(6);
    expect(startsOn(kit, "kit-closed-hat")).toStrictEqual([0, 0.5, 1]);
    kit.history.undo();
    expect(
      kit.pattern.lanes().find((lane) => lane.id === "kit-closed-hat")?.steps
    ).toBeUndefined();
    expect(startsOn(kit, "kit-closed-hat")).toHaveLength(8);
  });

  test("is the pattern's at most, a copy keeps it, and the pattern's own takes it back", () => {
    const kit = createKit();
    expect(kit.rowsEditor.length("Rim", 20).ok).toBe(false);
    kit.rowsEditor.length("Rim", 5);
    kit.rowsEditor.duplicate("Rim");
    const copy = kit.rows().find((row) => row.name === "Rim 2");
    expect(kit.rowLengths.get()[copy?.id ?? ""]).toBe(5);
    kit.rowsEditor.length("Rim", "pattern");
    expect(kit.rowLengths.get()["kit-rim"]).toBeUndefined();
  });

  test("a hit recorded lands on the step its row plays then", () => {
    const kit = createKit();
    kit.rowsEditor.length("Rim", 3);
    const edits = stepsRecorded(kit)({
      at: 0,
      end: 4,
      // The sixth sixteenth: the rim, three steps long, plays its third.
      notes: [{ end: 1.35, pitch: 37, start: 1.25, velocity: 0.7 }],
    });
    expect(edits).toStrictEqual([
      {
        item: { lane: "kit-rim", length: 0.25, start: 0.5, velocity: 0.7 },
        type: "add",
      },
    ]);
  });
});

describe("the patterns", () => {
  const names = (kit: Pick<Kit, "patterns">) =>
    kit.patterns.get().map((each) => each.name);
  const shownName = (kit: Pick<Kit, "patterns">) =>
    kit.patterns.get().find((each) => each.id === kit.patterns.shown())?.name;
  const kick = (start: number) => ({
    item: { lane: "kit-kick", length: 0.25, start, velocity: 0.8 },
    type: "add" as const,
  });
  /** The steps by their ids: a sequence keeps them in its own order. */
  const byId = (items: readonly { id: string }[]) =>
    items.toSorted((a, b) => a.id.localeCompare(b.id));

  test("start with one, A, holding the beat; one added is empty, as long as the one shown, and shown", () => {
    const kit = createKit();
    expect(names(kit)).toStrictEqual(["A"]);
    expect(kit.patterns.get()[0]?.items).toBe(kit.pattern.get());
    kit.length.set(32);
    expect(kit.patterns.add().ok).toBe(true);
    expect(names(kit)).toStrictEqual(["A", "B"]);
    expect(shownName(kit)).toBe("B");
    expect(kit.pattern.get()).toHaveLength(0);
    expect(kit.length.get()).toBe(32);
    kit.history.undo();
    expect(names(kit)).toStrictEqual(["A"]);
    expect(shownName(kit)).toBe("A");
    expect(kit.pattern.get().length).toBeGreaterThan(0);
  });

  test("showing one is no step of undo; an undo shows the pattern whose steps it takes back", () => {
    const kit = createKit();
    const beat = kit.pattern.get();
    kit.patterns.add();
    kit.pattern.edit([kick(1)]);
    const steps = kit.history.canUndo();
    expect(kit.patterns.show("A").ok).toBe(true);
    expect(kit.history.canUndo()).toBe(steps);
    expect(byId(kit.pattern.get())).toStrictEqual(byId(beat));
    kit.history.undo();
    expect(shownName(kit)).toBe("B");
    expect(kit.pattern.get()).toHaveLength(0);
    kit.history.redo();
    expect(shownName(kit)).toBe("B");
    expect(startsOf(kit.pattern, "kit-kick")).toStrictEqual([1]);
  });

  test("each keeps its own length and its rows' lengths, which the meter and the loop follow as it is shown", () => {
    const kit = createKit();
    kit.rowsEditor.length("Closed Hat", 6);
    kit.patterns.add();
    kit.length.set(32);
    expect(kit.meter.length()).toBe(8);
    expect(kit.transport.state().loop.end).toBe(8);
    expect(kit.rowLengths.get()["kit-closed-hat"]).toBeUndefined();
    kit.transport.seek(6);
    kit.patterns.show("A");
    expect(kit.length.get()).toBe(16);
    expect(kit.meter.length()).toBe(4);
    expect(kit.transport.state().loop.end).toBe(4);
    // On from the step it is on, inside the pattern's bar.
    expect(kit.transport.beat()).toBe(2);
    expect(kit.rowLengths.get()["kit-closed-hat"]).toBe(6);
    expect(
      kit.pattern.lanes().find((lane) => lane.id === "kit-closed-hat")?.steps
    ).toBe(6);
  });

  test("copied with its steps and lengths after it, cleared, renamed apart and taken away, the last one staying", () => {
    const kit = createKit();
    kit.length.set(32);
    const beat = kit.pattern.get();
    expect(kit.patterns.duplicate().ok).toBe(true);
    expect(names(kit)).toStrictEqual(["A", "A 2"]);
    expect(shownName(kit)).toBe("A 2");
    expect(byId(kit.pattern.get())).toStrictEqual(byId(beat));
    expect(kit.length.get()).toBe(32);
    expect(kit.patterns.clear().ok).toBe(true);
    expect(kit.pattern.get()).toHaveLength(0);
    expect(kit.length.get()).toBe(32);
    expect(kit.patterns.rename("A 2", "a").ok).toBe(false);
    expect(kit.patterns.rename("A 2", "Fill").ok).toBe(true);
    expect(names(kit)).toStrictEqual(["A", "Fill"]);
    expect(kit.patterns.remove("Fill").ok).toBe(true);
    expect(shownName(kit)).toBe("A");
    expect(kit.patterns.remove("A").ok).toBe(false);
    kit.history.undo();
    expect(names(kit)).toStrictEqual(["A", "Fill"]);
    expect(shownName(kit)).toBe("Fill");
  });

  test("a row taken away takes its steps from every pattern, in the same step", () => {
    const kit = createKit();
    kit.patterns.duplicate();
    kit.patterns.show("A");
    kit.rowsEditor.remove("Kick");
    const lanes = (items: readonly { lane: string }[]) =>
      items.filter((item) => item.lane === "kit-kick").length;
    expect(kit.patterns.get().map((each) => lanes(each.items))).toStrictEqual([
      0, 0,
    ]);
    kit.history.undo();
    expect(kit.patterns.get().every((each) => lanes(each.items) > 0)).toBe(
      true
    );
  });

  test("the agent adds, copies, clears, names, shows and takes away patterns by name, and reads which one is shown", () => {
    const kit = createKit();
    const call = (action: string, ...args: unknown[]) =>
      kit.patterns.agent.call(action, args, {
        reason: "agent",
        source: "agent",
      });
    expect(call("add", "Verse").ok).toBe(true);
    expect(call("duplicate", "A").ok).toBe(true);
    expect(call("show", "verse").ok).toBe(true);
    expect(call("show", "Chorus").ok).toBe(false);
    expect(kit.patterns.agent.read()).toStrictEqual({
      patterns: [
        { name: "A", steps: 16, struck: kit.patterns.get()[0]?.items.length },
        { name: "A 2", steps: 16, struck: kit.patterns.get()[1]?.items.length },
        { name: "Verse", shown: true, steps: 16, struck: 0 },
      ],
    });
  });
});

describe("choosePadsStruck", () => {
  test("chooses the pad a person presses, not one the agent strikes", () => {
    const { chosen, pads } = createKit();
    const stop = choosePadsStruck({ chosen, pads });
    pads.press("kit-snare", 1, { reason: "play", source: "agent" });
    pads.release("kit-snare");
    expect(chosen.get()).toBe("kit-kick");
    pads.press("kit-snare", 1, { reason: "press", source: "user" });
    pads.release("kit-snare");
    expect(chosen.get()).toBe("kit-snare");
    stop();
  });
});

describe("stepsRecorded", () => {
  test("writes a pass recorded on the pads to the steps nearest its hits, at their velocities", () => {
    const { pads, pattern } = createKit();
    const hit = (pitch: number, start: number, velocity: number) => ({
      end: start + 0.1,
      pitch,
      start,
      velocity,
    });
    const edits = stepsRecorded({ pads, pattern })({
      at: 0,
      end: PATTERN.length,
      notes: [
        // The clap a hair early on the second sixteenth, then again later and softer: the last.
        hit(39, 0.2, 0.9),
        hit(39, 0.3, 0.4),
        // The kick a little late on three, where a kick is: its velocity.
        hit(36, 2.05, 0.6),
        // The rim just before the end: round to the start.
        hit(37, 3.95, 0.7),
        // A note no pad answers: none.
        hit(60, 1, 1),
      ],
    });
    expect(edits).toStrictEqual([
      {
        item: { lane: "kit-clap", length: 0.25, start: 0.25, velocity: 0.4 },
        type: "add",
      },
      { fields: { velocity: 0.6 }, id: "beat-kit-kick-8", type: "set" },
      {
        item: { lane: "kit-rim", length: 0.25, start: 0, velocity: 0.7 },
        type: "add",
      },
    ]);
  });
});

describe("swungStart", () => {
  test("swings the off-beat sixteenths: late by up to a third of a step, the others where they are", () => {
    const at = (start: number, swing: number) =>
      swungStart({ id: "step", lane: "kit-kick", length: 0.25, start }, swing);
    expect(at(0.25, 0)).toBe(0.25);
    expect(at(0.25, 100)).toBeCloseTo(0.25 + 0.25 / 3);
    expect(at(0.75, 50)).toBeCloseTo(0.75 + 0.25 / 6);
    expect(at(0.5, 100)).toBe(0.5);
  });
});
