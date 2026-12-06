import { describe, expect, it } from "bun:test";
import { createNoteTools } from "@/models/note-editor";

const AGENT = { reason: "agent", source: "agent" } as const;

describe("the tools of a clip view's notes", () => {
  it("starts selecting, unfolded, with no scale and the velocities shown", () => {
    const tools = createNoteTools();
    expect(tools.agent.read()).toStrictEqual({
      fold: false,
      lanes: ["velocity"],
      mode: "select",
      preview: true,
      scale: null,
    });
    expect(tools.roll()).toStrictEqual({
      drawStyle: "paint",
      folded: false,
      mode: "select",
      scale: null,
    });
  });

  it("draws or selects, by name or the other way as B does, telling each change", () => {
    const tools = createNoteTools();
    const told: unknown[] = [];
    tools.subscribe((change) => {
      if (change.type === "commit") {
        told.push(change.value);
      }
    });
    expect(tools.mode()).toMatchObject({ mode: "draw", ok: true });
    expect(tools.roll().mode).toBe("draw");
    expect(tools.mode("select")).toMatchObject({ mode: "select" });
    expect(tools.mode("paint")).toMatchObject({ ok: false });
    expect(told).toHaveLength(2);
  });

  it("lights a scale by its name, as a person writes it, or none, and lights the last one again", () => {
    const tools = createNoteTools();
    expect(tools.scale("Eb harmonic minor")).toMatchObject({
      ok: true,
      scale: "D# harmonic minor",
    });
    expect(tools.roll().scale).toStrictEqual({
      // D#, F, F#, G#, A#, B and D.
      pitchClasses: [2, 3, 5, 6, 8, 10, 11],
      root: 3,
    });
    expect(tools.scale({ name: "dorian", root: 2 })).toMatchObject({
      scale: "D dorian",
    });
    expect(tools.scale("none")).toMatchObject({ scale: null });
    expect(tools.roll().scale).toBeNull();
    expect(tools.lastScale()).toStrictEqual({ name: "dorian", root: 2 });
    expect(tools.scale(true)).toMatchObject({ scale: "D dorian" });
    expect(tools.scale("H major")).toMatchObject({ ok: false });
    expect(tools.scale("C jazz")).toMatchObject({ ok: false });
    expect(tools.agent.call("scale", [], AGENT)).toMatchObject({ ok: false });
  });

  it("folds the rows to the notes, to the scale's too while one is lit", () => {
    const tools = createNoteTools();
    expect(tools.fold()).toMatchObject({ fold: true });
    expect(tools.roll().folded).toBe(true);
    tools.scale("C major");
    expect(tools.roll().folded).toBe("scale");
    expect(tools.fold(false).ok).toBe(true);
    expect(tools.roll().folded).toBe(false);
  });

  it("shows the chance lane under the velocities, and hides either", () => {
    const tools = createNoteTools();
    expect(tools.lane("chance")).toMatchObject({
      lanes: ["velocity", "chance"],
    });
    expect(tools.lane("velocity", false)).toMatchObject({ lanes: ["chance"] });
    expect(tools.lane("velocity")).toMatchObject({
      lanes: ["velocity", "chance"],
    });
    expect(tools.lane("pitch")).toMatchObject({ ok: false });
  });

  it("is the same object for a roll until a tool changes", () => {
    const tools = createNoteTools();
    const before = tools.roll();
    expect(tools.roll()).toBe(before);
    tools.scale("A minor");
    expect(tools.roll()).not.toBe(before);
  });

  it("is switched by an agent, each action read back", () => {
    const tools = createNoteTools();
    expect(tools.agent.call("mode", ["draw"], AGENT)).toMatchObject({
      mode: "draw",
    });
    expect(tools.agent.call("fold", [true], AGENT)).toMatchObject({
      fold: true,
    });
    expect(tools.agent.call("scale", ["G mixolydian"], AGENT)).toMatchObject({
      scale: "G mixolydian",
    });
    expect(tools.agent.call("lane", ["chance", true], AGENT)).toMatchObject({
      lanes: ["velocity", "chance"],
    });
    expect(tools.agent.call("preview", [false], AGENT)).toMatchObject({
      preview: false,
    });
    expect(tools.preview()).toMatchObject({ preview: true });
    expect(tools.agent.call("look", [], AGENT)).toMatchObject({ ok: false });
  });
});
