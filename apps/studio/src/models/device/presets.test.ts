import { describe, expect, it } from "bun:test";
import {
  POLY_SYNTH_PRESETS,
  type PolySynthState,
  polySynthDevice,
  polySynthPreset,
} from "@/components/audio-ui/devices/poly-synth/device";
import { createModelAgent } from "@/models/agent";
import { createDeviceControls } from "@/models/device";
import { createDevicePresets } from "@/models/device/presets";
import { createModelHistory } from "@/models/history";
import type { ModelChange } from "@/models/model";

/** The poly synth's controls, tracked by a history, and its presets. */
function synth(start?: { state: Partial<PolySynthState>; value: string }) {
  const controls = createDeviceControls(polySynthDevice, {
    state: start?.state,
  });
  const history = createModelHistory();
  for (const parameter of controls.parameters) {
    history.track(parameter);
  }
  const presets = createDevicePresets(controls, POLY_SYNTH_PRESETS, {
    history,
    value: start?.value,
  });
  return { controls, history, presets };
}

describe("a device's presets", () => {
  it("loads one in any case, every control to its sound and the defaults where it names none, one step of undo that puts its name back", () => {
    const { controls, history, presets } = synth();
    expect(presets.names).toStrictEqual([
      "Init",
      "Brass",
      "Strings",
      "Soft Pad",
      "Pluck",
      "Fat Bass",
      "Organ",
      "Sweep",
      "Glass Lead",
    ]);
    expect([presets.get(), presets.edited()]).toStrictEqual(["Init", false]);
    controls.parameter("noise").set(5);
    expect(presets.edited()).toBe(true);

    expect(presets.load("brass")).toStrictEqual({
      edited: false,
      ok: true,
      preset: "Brass",
    });
    expect(controls.state()).toStrictEqual(polySynthPreset("Brass"));
    history.undo();
    expect([presets.get(), presets.edited()]).toStrictEqual(["Init", true]);
    expect(controls.state().noise).toBe(5);
    history.redo();
    expect([presets.get(), presets.edited()]).toStrictEqual(["Brass", false]);
    history.undo();
    history.undo();
    expect([presets.get(), presets.edited()]).toStrictEqual(["Init", false]);
    expect(history.canUndo()).toBe(false);
  });

  it("marks it edited as a control moves, a gesture's too, and no more once it is back; loading it again puts its sound back", () => {
    const { controls, history, presets } = synth();
    presets.load("Strings");
    const told: ModelChange[] = [];
    presets.subscribe((change) => told.push(change));
    const cutoff = controls.parameter("cutoff");
    cutoff.begin({ reason: "drag", source: "mouse" });
    cutoff.set(2);
    expect(presets.edited()).toBe(true);
    cutoff.set(6);
    expect(presets.edited()).toBe(false);
    cutoff.set(3);
    cutoff.end();
    expect(told.map((change) => [change.type, change.reason])).toStrictEqual([
      ["change", "edit"],
      ["change", "edit"],
      ["change", "edit"],
    ]);
    expect(presets.load("Strings")).toMatchObject({ edited: false, ok: true });
    expect(controls.state()).toStrictEqual(polySynthPreset("Strings"));
    history.undo();
    expect([presets.get(), presets.edited()]).toStrictEqual(["Strings", true]);
    expect(controls.state().cutoff).toBe(3);
    // Loaded again untouched, nothing moves and no step is made.
    history.redo();
    const steps = history.entries().length;
    expect(presets.load("Strings")).toMatchObject({ ok: true });
    expect(history.entries()).toHaveLength(steps);
  });

  it("refuses a name it has not, with the names it has, and a load a guard refuses leaves nothing behind", () => {
    const { controls, history, presets } = synth();
    expect(presets.load("Bras")).toStrictEqual({
      error:
        'Poly Synth has no preset "Bras": it has Init, Brass, Strings, Soft Pad, Pluck, Fat Bass, Organ, Sweep, Glass Lead.',
      ok: false,
    });
    controls.parameter("cutoff").guard((_, details) => {
      if (details.source === "agent") {
        details.cancel();
      }
    });
    expect(presets.load("Brass", { source: "agent" })).toMatchObject({
      ok: false,
    });
    expect([presets.get(), presets.edited()]).toStrictEqual(["Init", false]);
    expect(controls.state()).toStrictEqual(polySynthDevice.defaults());
    expect(history.canUndo()).toBe(false);
  });

  it("starts at the preset the controls start at, with nothing to undo", () => {
    const [, strings] = POLY_SYNTH_PRESETS;
    const { history, presets } = synth({
      state: strings?.state ?? {},
      value: "Strings",
    });
    expect([presets.get(), presets.edited()]).toStrictEqual(["Strings", false]);
    expect(history.canUndo()).toBe(false);
  });

  it("is the agent's: it lists the presets, loads one by its name and reads which is loaded, edited or not", async () => {
    const { controls, presets } = synth();
    const agent = createModelAgent();
    agent.register(presets);
    const result = await agent.act({
      steps: [{ action: "load", args: ["Pluck"], ref: "Presets" }],
    });
    expect(result.ok).toBe(true);
    expect(controls.state()).toStrictEqual(polySynthPreset("Pluck"));
    controls.parameter("attack").set(4);
    expect(presets.agent.read()).toStrictEqual({
      edited: true,
      presets: presets.names,
      value: "Pluck",
    });
    const refused = await agent.act({
      steps: [{ action: "load", args: ["Choir"], ref: "Presets" }],
    });
    expect(refused.ok).toBe(false);
  });
});
